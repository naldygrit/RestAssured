"""
Shard-at-rest custody (Session 25 — KMS envelope encryption; Session 26 — v3
provenance-stamped envelope).

Replaces the Session 9 placeholder that derived a single AES key from
``SECRET_KEY`` and encrypted every Shard B with it. That scheme failed open on a
single host compromise: ``SECRET_KEY`` + the ``.enc`` files = every shard in
cleartext. This module introduces **envelope encryption** with a swappable
Key-Encryption-Key (KEK) backend.

Envelope encryption:
  - A fresh 256-bit Data Encryption Key (DEK) encrypts each shard (AES-256-GCM,
    via the audited ``cryptography`` SDK — we never author crypto).
  - The DEK is *wrapped* (encrypted) by a KEK that never leaves the backend.
  - The stored blob carries the wrapped DEK + nonce + ciphertext. The wrapped
    DEK is useless without the KEK, so filesystem/DB exposure alone reveals
    nothing.

Backends (selected by environment):
  - **OVHcloud KMS** (``OKMS_*`` env set): KEK lives in OVH's HSM-backed KMS,
    a French-sovereign service. Uses OKMS GenerateDataKey + Decrypt over mTLS.
  - **dev fallback** (env unset): KEK derived from ``SECRET_KEY`` via PBKDF2.
    Local/test only — emits a warning on every use, and (Session 26) is
    **refused outright** when ``DEBUG=False`` outside the test runner, so a
    mis-provisioned production host can never silently write shards under the
    weak KEK.

Blob formats (dispatched by magic prefix ``RAKMS`` + version byte):
  - **v1 (Session 9, legacy)** — ``nonce(12) | ct``, NO magic. Read-only, via the
    ``SECRET_KEY`` legacy key; migrated by ``rewrap_shards``.
  - **v2 (Session 25)** — ``RAKMS\\x02 | wrapped_dek_len(2) | wrapped_dek |
    nonce(12) | ct``. Records the wrapped DEK but **no provenance** — a v2 blob
    cannot say whether the dev KEK or OKMS wrapped it. This ambiguity is the
    Session-26 bug: after an OKMS cutover a dev-wrapped v2 blob was routed to
    OKMS Decrypt and failed permanently, and ``rewrap_shards`` skipped it as
    "already envelope". Read path now tries the dev KEK first, then OKMS, and
    migrates on read via ``rewrap_shards``.
  - **v3 (Session 26)** — ``RAKMS\\x03 | backend(1) | kek_id_len(2) | kek_id |
    wrapped_dek_len(2) | wrapped_dek | nonce(12) | ct``. Stamps which backend +
    key wrapped the DEK, so decrypt always routes correctly and ``rewrap_shards``
    can find and migrate dev-wrapped blobs. The entire header (magic .. wrapped
    DEK) is bound as AES-GCM associated data, so the backend/kek_id markers
    cannot be relabelled by an attacker with file-write to redirect the decrypt
    path — any header tamper fails the auth tag.

Memory hygiene: we do not attempt to zero DEK/shard buffers. CPython cannot
reliably wipe immutable ``bytes`` (rebinding the name leaves the original object
in memory until GC), so any such code would give false assurance. Plaintext key
material is short-lived and confidentiality relies on process isolation, not
in-process scrubbing.
"""

import base64
import functools
import hashlib
import logging
import os
import struct
import sys

import requests
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from django.conf import settings

logger = logging.getLogger(__name__)

# Envelope magic: 5-byte family prefix + 1 version byte.
_MAGIC_PREFIX = b"RAKMS"
_MAGIC_V2 = b"RAKMS\x02"
MAGIC = b"RAKMS\x03"  # current writer version (v3)
_NONCE_LEN = 12
_DEK_LEN = 32  # AES-256

# Backend identifiers stamped into the v3 header.
_BACKEND_DEV = 1
_BACKEND_OKMS = 2

# True under Django's test runner / pytest. Mirrors core.services.audit_chain so
# the production fail-closed guard does not break the test suite (which runs with
# DEBUG=False but must be allowed to use the dev KEK).
_in_test: bool = "test" in sys.argv or "pytest" in sys.modules


class ShardCustodyError(Exception):
    """Raised when a shard cannot be wrapped/unwrapped (KMS error, bad blob)."""


class ShardUnrecoverableError(ShardCustodyError):
    """The blob is intact but its KEK is gone (e.g. a dev-KEK blob after a
    SECRET_KEY rotation). Callers MUST report and preserve it — never delete."""


# ---------------------------------------------------------------------------
# Legacy (Session 9, v1) key — kept ONLY so old blobs remain readable.
# ---------------------------------------------------------------------------


@functools.lru_cache(maxsize=4)
def _pbkdf2(secret: str, info: bytes, iterations: int) -> bytes:
    """Cached PBKDF2 derivation. SECRET_KEY is fixed per process, so deriving the
    KEK once and reusing it avoids re-running 100k–200k iterations per shard op."""
    return hashlib.pbkdf2_hmac("sha256", secret.encode("utf-8"), info, iterations, dklen=_DEK_LEN)


def _legacy_key() -> bytes:
    return _pbkdf2(settings.SECRET_KEY, b"restassured-shard-encryption-v1", 100_000)


def decrypt_legacy_blob(blob: bytes) -> bytes:
    """Decrypt a Session 9 ``nonce(12)|ct`` blob. Used only by rewrap_shards."""
    key = _legacy_key()
    return AESGCM(key).decrypt(blob[:_NONCE_LEN], blob[_NONCE_LEN:], None)


def is_legacy_blob(blob: bytes) -> bool:
    """True only for a pre-envelope Session 9 blob (no ``RAKMS`` magic at all).
    v2 and v3 envelopes both carry the magic and are NOT legacy."""
    return not blob.startswith(_MAGIC_PREFIX)


# ---------------------------------------------------------------------------
# v2 blob (de)serialization — no provenance, no AAD. Read + migrate only.
# ---------------------------------------------------------------------------


def _pack_envelope(wrapped_dek: bytes, nonce: bytes, ciphertext: bytes) -> bytes:
    """Pack a v2 (Session 25) envelope. Retained for reading/migrating existing
    v2 blobs and for constructing them in tests; new writes use v3."""
    if len(nonce) != _NONCE_LEN:
        raise ShardCustodyError("nonce must be 12 bytes")
    return _MAGIC_V2 + struct.pack(">H", len(wrapped_dek)) + wrapped_dek + nonce + ciphertext


def _unpack_envelope(blob: bytes) -> tuple[bytes, bytes, bytes]:
    """Unpack a v2 envelope → (wrapped_dek, nonce, ciphertext)."""
    if not blob.startswith(_MAGIC_V2):
        raise ShardCustodyError("not a v2 envelope blob")
    off = len(_MAGIC_V2)
    if len(blob) < off + 2:
        raise ShardCustodyError("truncated v2 envelope blob (no length field)")
    (wrapped_len,) = struct.unpack(">H", blob[off : off + 2])
    off += 2
    wrapped_dek = blob[off : off + wrapped_len]
    off += wrapped_len
    nonce = blob[off : off + _NONCE_LEN]
    off += _NONCE_LEN
    ciphertext = blob[off:]
    if len(wrapped_dek) != wrapped_len or len(nonce) != _NONCE_LEN or not ciphertext:
        raise ShardCustodyError("malformed v2 envelope blob")
    return wrapped_dek, nonce, ciphertext


# ---------------------------------------------------------------------------
# v3 blob (de)serialization — provenance-stamped, header bound as GCM AAD.
# ---------------------------------------------------------------------------


def _build_v3_header(backend_id: int, kek_id: bytes, wrapped_dek: bytes) -> bytes:
    # kek_id_len is uint16: a 1-byte length would cap key-ids at 255 chars, but
    # fully-qualified cloud-KMS identifiers (long ARNs / GCP resource URIs) can
    # exceed that — and re-widening it later would force a v4 migration of
    # irreplaceable-key blobs, the exact pain this format exists to avoid.
    if len(kek_id) > 0xFFFF:
        raise ShardCustodyError("kek_id too long (max 65535 bytes)")
    return (
        MAGIC
        + bytes([backend_id])
        + struct.pack(">H", len(kek_id))
        + kek_id
        + struct.pack(">H", len(wrapped_dek))
        + wrapped_dek
    )


def _unpack_v3(blob: bytes) -> tuple[int, bytes, bytes, bytes, bytes, bytes]:
    """Unpack a v3 envelope.

    Returns ``(backend_id, kek_id, wrapped_dek, nonce, ciphertext, header_aad)``
    where ``header_aad`` is the exact byte range (magic .. wrapped_dek) that was
    bound as AES-GCM associated data at encrypt time.
    """
    if not blob.startswith(MAGIC):
        raise ShardCustodyError("not a v3 envelope blob")
    off = len(MAGIC)
    if len(blob) < off + 3:  # backend(1) + kek_id_len(2)
        raise ShardCustodyError("truncated v3 header")
    backend_id = blob[off]
    off += 1
    (kek_id_len,) = struct.unpack(">H", blob[off : off + 2])
    off += 2
    if len(blob) < off + kek_id_len + 2:
        raise ShardCustodyError("truncated v3 kek_id / length field")
    kek_id = blob[off : off + kek_id_len]
    off += kek_id_len
    (wrapped_len,) = struct.unpack(">H", blob[off : off + 2])
    off += 2
    if len(blob) < off + wrapped_len + _NONCE_LEN + 1:
        raise ShardCustodyError("truncated v3 body")
    wrapped_dek = blob[off : off + wrapped_len]
    off += wrapped_len
    header_aad = blob[:off]  # magic .. wrapped_dek inclusive
    nonce = blob[off : off + _NONCE_LEN]
    off += _NONCE_LEN
    ciphertext = blob[off:]
    if len(wrapped_dek) != wrapped_len or len(nonce) != _NONCE_LEN or not ciphertext:
        raise ShardCustodyError("malformed v3 envelope blob")
    return backend_id, kek_id, wrapped_dek, nonce, ciphertext, header_aad


# ---------------------------------------------------------------------------
# Backends
# ---------------------------------------------------------------------------


class _DevFallbackBackend:
    """KEK = PBKDF2(SECRET_KEY). Dev/test only — NOT production-grade."""

    backend_id = _BACKEND_DEV

    def _kek(self) -> bytes:
        return _pbkdf2(settings.SECRET_KEY, b"restassured-shard-kek-v2", 200_000)

    def kek_id(self) -> bytes:
        """16-byte one-way fingerprint of the derived KEK. Hashed + truncated: it
        leaks nothing about the KEK, but lets rewrap_shards distinguish a dev blob
        under the *current* SECRET_KEY (recoverable) from one under a *rotated*
        SECRET_KEY (unrecoverable — report, never delete). 128 bits keeps the
        collision bound cryptographically irrelevant at any real shard count."""
        return hashlib.sha256(b"ra-dev-kek-fpr\x00" + self._kek()).digest()[:16]

    def wrap(self, plaintext: bytes) -> bytes:
        logger.warning(
            "Shard custody DEV FALLBACK in use — KEK derived from SECRET_KEY. "
            "Set OKMS_* env to enable OVHcloud KMS. Never use in production."
        )
        kek = self._kek()
        dek = os.urandom(_DEK_LEN)
        nonce_k = os.urandom(_NONCE_LEN)
        wrapped_dek = nonce_k + AESGCM(kek).encrypt(nonce_k, dek, None)
        header = _build_v3_header(self.backend_id, self.kek_id(), wrapped_dek)
        nonce_d = os.urandom(_NONCE_LEN)
        ciphertext = AESGCM(dek).encrypt(nonce_d, plaintext, header)  # AAD = header
        return header + nonce_d + ciphertext

    def unwrap_v3(self, blob: bytes) -> bytes:
        backend_id, kek_id, wrapped_dek, nonce_d, ciphertext, header_aad = _unpack_v3(blob)
        if kek_id != self.kek_id():
            raise ShardUnrecoverableError(
                "dev-KEK shard was wrapped under a different SECRET_KEY — the KEK is "
                "gone and this shard cannot be recovered. (SECRET_KEY rotation loses "
                "dev-fallback shards; this is exactly why OKMS custody exists.)"
            )
        kek = self._kek()
        nonce_k, wrapped_ct = wrapped_dek[:_NONCE_LEN], wrapped_dek[_NONCE_LEN:]
        dek = AESGCM(kek).decrypt(nonce_k, wrapped_ct, None)
        return AESGCM(dek).decrypt(nonce_d, ciphertext, header_aad)  # AAD = header

    def unwrap_v2(self, blob: bytes) -> bytes:
        """Read a legacy v2 dev-wrapped blob (no provenance, no AAD)."""
        wrapped_dek, nonce_d, ciphertext = _unpack_envelope(blob)
        kek = self._kek()
        nonce_k, wrapped_ct = wrapped_dek[:_NONCE_LEN], wrapped_dek[_NONCE_LEN:]
        dek = AESGCM(kek).decrypt(nonce_k, wrapped_ct, None)
        return AESGCM(dek).decrypt(nonce_d, ciphertext, None)


# ── OVHcloud KMS (OKMS) ──────────────────────────────────────────────────────
#
# Wire format confirmed against okms-sdk-go (June 2026):
#   - mTLS client-cert auth: OKMS_CLIENT_CERT_FILE / OKMS_CLIENT_KEY_FILE
#   - regional base URL:     OKMS_BASE_URL   e.g. https://eu-west-rbx.okms.ovh.net
#   - KMS instance UUID:     OKMS_ID
#   - AES KEK key id:        OKMS_KEY_ID     (created once in the OVH control panel)
#
#   GenerateDataKey → POST /okms/resource/{okmsId}/servicekey/{keyId}/datakey
#                     returns { "plaintext": b64(DEK), "ciphertext": b64(wrapped DEK) }
#   DecryptDataKey  → POST /okms/resource/{okmsId}/servicekey/{keyId}/datakey/decrypt
#                     body { "ciphertext": b64(wrapped DEK) } → { "plaintext": b64(DEK) }
_OKMS_DATAKEY_PATH = "/okms/resource/{okms_id}/servicekey/{key_id}/datakey"
_OKMS_DECRYPT_PATH = "/okms/resource/{okms_id}/servicekey/{key_id}/datakey/decrypt"
_OKMS_DEK_BITS = 256


class _OvhKmsBackend:
    """KEK lives in OVHcloud KMS (HSM-backed). Envelope via GenerateDataKey/Decrypt."""

    backend_id = _BACKEND_OKMS

    def __init__(self) -> None:
        # Read at construction (call time), never at module import — fail at use.
        self.base_url = os.environ["OKMS_BASE_URL"].rstrip("/")
        self.okms_id = os.environ["OKMS_ID"]
        self.key_id = os.environ["OKMS_KEY_ID"]
        self.cert = os.environ["OKMS_CLIENT_CERT_FILE"]
        self.key = os.environ["OKMS_CLIENT_KEY_FILE"]
        try:
            self._timeout = int(os.environ.get("OKMS_TIMEOUT", "10"))
        except ValueError as exc:
            raise ShardCustodyError(f"OKMS_TIMEOUT must be an integer: {exc}") from exc

    def kek_id(self) -> bytes:
        """The OKMS key id — non-secret config (a key identifier, not key material,
        same category as a KMS ARN). Stored plaintext so a rotation incident reads
        as a human-legible id rather than an opaque hash."""
        return self.key_id.encode("utf-8")

    def _post(self, path: str, payload: dict) -> dict:
        url = self.base_url + path.format(okms_id=self.okms_id, key_id=self.key_id)
        try:
            resp = requests.post(
                url, json=payload, cert=(self.cert, self.key), timeout=self._timeout
            )
            resp.raise_for_status()
            return resp.json()
        except Exception as exc:  # noqa: BLE001 — normalize to one error type
            raise ShardCustodyError(f"OKMS request failed: {exc}") from exc

    def _generate_dek(self) -> tuple[bytes, bytes]:
        data = self._post(_OKMS_DATAKEY_PATH, {"name": "ra-shard-dek", "size": _OKMS_DEK_BITS})
        try:
            return base64.b64decode(data["plaintext"]), base64.b64decode(data["ciphertext"])
        except (KeyError, ValueError) as exc:
            raise ShardCustodyError(f"OKMS GenerateDataKey bad response: {exc}") from exc

    def _decrypt_dek(self, wrapped_dek: bytes) -> bytes:
        data = self._post(
            _OKMS_DECRYPT_PATH,
            {"ciphertext": base64.b64encode(wrapped_dek).decode("ascii")},
        )
        try:
            return base64.b64decode(data["plaintext"])
        except (KeyError, ValueError) as exc:
            raise ShardCustodyError(f"OKMS Decrypt bad response: {exc}") from exc

    def wrap(self, plaintext: bytes) -> bytes:
        dek, wrapped_dek = self._generate_dek()
        header = _build_v3_header(self.backend_id, self.kek_id(), wrapped_dek)
        nonce_d = os.urandom(_NONCE_LEN)
        ciphertext = AESGCM(dek).encrypt(nonce_d, plaintext, header)  # AAD = header
        return header + nonce_d + ciphertext

    def unwrap_v3(self, blob: bytes) -> bytes:
        _backend_id, _kek_id, wrapped_dek, nonce_d, ciphertext, header_aad = _unpack_v3(blob)
        dek = self._decrypt_dek(wrapped_dek)
        return AESGCM(dek).decrypt(nonce_d, ciphertext, header_aad)  # AAD = header

    def unwrap_v2(self, blob: bytes) -> bytes:
        """Read a legacy v2 OKMS-wrapped blob (no provenance, no AAD)."""
        wrapped_dek, nonce_d, ciphertext = _unpack_envelope(blob)
        dek = self._decrypt_dek(wrapped_dek)
        return AESGCM(dek).decrypt(nonce_d, ciphertext, None)


# ---------------------------------------------------------------------------
# Backend selection + public API
# ---------------------------------------------------------------------------


_OKMS_ENV_VARS = (
    "OKMS_BASE_URL",
    "OKMS_ID",
    "OKMS_KEY_ID",
    "OKMS_CLIENT_CERT_FILE",
    "OKMS_CLIENT_KEY_FILE",
)


def okms_configured() -> bool:
    """True only when EVERY OKMS var is set."""
    return all(os.environ.get(k) for k in _OKMS_ENV_VARS)


def get_backend(allow_dev_fallback: bool = False):
    """Select the WRITE backend, failing closed on partial config and on the dev
    KEK in production.

    - any-but-not-all OKMS vars → raise (never silently downgrade to the dev KEK).
    - all OKMS vars → OVHcloud KMS.
    - no OKMS vars:
        * dev / test runner → dev fallback (with warning).
        * DEBUG=False outside tests → **raise**, unless ``allow_dev_fallback`` is
          explicitly passed (rewrap_shards --allow-dev-kek). This is the
          Session-26 guard: a mis-provisioned prod host must not write shards
          under the SECRET_KEY-derived KEK.
    """
    any_set = any(os.environ.get(k) for k in _OKMS_ENV_VARS)
    if any_set and not okms_configured():
        missing = [k for k in _OKMS_ENV_VARS if not os.environ.get(k)]
        raise ShardCustodyError(
            f"OKMS partially configured — refusing to fall back to the dev KEK. Missing: {missing}"
        )
    if okms_configured():
        return _OvhKmsBackend()
    if not allow_dev_fallback and not settings.DEBUG and not _in_test:
        raise ShardCustodyError(
            "No OKMS_* configured and DEBUG=False — refusing to write shards under the "
            "SECRET_KEY-derived dev KEK in production. Configure OVHcloud KMS (OKMS_*)."
        )
    return _DevFallbackBackend()


def is_current_provenance(blob: bytes, backend) -> bool:
    """True if ``blob`` is a v3 envelope already wrapped by ``backend`` under its
    current kek_id — i.e. rewrap_shards can skip it. Legacy, v2, dev-under-OKMS,
    and foreign-kek blobs all return False (they need migration)."""
    if not blob.startswith(MAGIC):
        return False
    try:
        backend_id, kek_id, *_ = _unpack_v3(blob)
    except ShardCustodyError:
        return False
    return backend_id == backend.backend_id and kek_id == backend.kek_id()


def _warn_downgrade(context: str) -> None:
    """Loud, greppable ERROR when a shard is served under the dev KEK while OKMS
    is configured — an active custody downgrade. NOTE: this must be wired to real
    alerting before launch (there is no error-reporting sink yet); a log line
    alone is not 'loud' enough for a production custody downgrade."""
    if okms_configured() and not _in_test:
        logger.error(
            "CUSTODY_DOWNGRADE: %s served under the SECRET_KEY dev KEK while OKMS is "
            "configured. This is a mis-provisioned-window artifact — run `manage.py "
            "rewrap_shards` to migrate it to OKMS. (Wire this to alerting before ship.)",
            context,
        )


def encrypt_shard(plaintext: bytes) -> bytes:
    """Envelope-encrypt a shard via the active WRITE backend. Always v3."""
    return get_backend().wrap(plaintext)


def decrypt_shard(blob: bytes) -> bytes:
    """Decrypt a shard blob of any format, routing by magic/version.

    v1 legacy and v2 blobs stay readable so existing escrowed Shard B/C survive
    the migration. A v3-dev or v2-dev blob served while OKMS is configured raises
    a loud CUSTODY_DOWNGRADE — it is still served (refusing mid-ceremony is a
    worse failure for an heir) but must be migrated by rewrap_shards.
    """
    if is_legacy_blob(blob):
        return decrypt_legacy_blob(blob)
    if blob.startswith(_MAGIC_V2):
        return _decrypt_v2_ambiguous(blob)
    if blob.startswith(MAGIC):
        return _decrypt_v3(blob)
    raise ShardCustodyError("unknown envelope magic/version")


def _decrypt_v3(blob: bytes) -> bytes:
    if len(blob) <= len(MAGIC):
        raise ShardCustodyError("truncated v3 envelope")
    backend_id = blob[len(MAGIC)]
    if backend_id == _BACKEND_DEV:
        plaintext = _DevFallbackBackend().unwrap_v3(blob)
        _warn_downgrade("v3 shard")
        return plaintext
    if backend_id == _BACKEND_OKMS:
        return _OvhKmsBackend().unwrap_v3(blob)
    raise ShardCustodyError(f"unknown backend id {backend_id} in v3 envelope")


def _decrypt_v2_ambiguous(blob: bytes) -> bytes:
    """A v2 blob carries no provenance. Try the dev KEK first (cheap, local); a
    wrong key fails the GCM auth tag with overwhelming probability, so success is
    authoritative and there is no oracle. Fall through to OKMS."""
    try:
        plaintext = _DevFallbackBackend().unwrap_v2(blob)
    except Exception:  # noqa: BLE001 — wrong-key/malformed → try OKMS next
        plaintext = None
    if plaintext is not None:
        _warn_downgrade("v2 shard")
        return plaintext
    if okms_configured():
        return _OvhKmsBackend().unwrap_v2(blob)
    raise ShardCustodyError(
        "v2 shard did not open under the dev KEK and OKMS is not configured — "
        "cannot decrypt (wrong SECRET_KEY, or an OKMS blob on a non-OKMS host)."
    )
