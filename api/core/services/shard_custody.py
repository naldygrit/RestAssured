"""
Shard-at-rest custody (Session 25 — KMS envelope encryption).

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

Backends (selected by environment, mirroring the arweave/anchor mock-vs-real
pattern):
  - **OVHcloud KMS** (``OKMS_*`` env set): KEK lives in OVH's HSM-backed KMS,
    a French-sovereign service colocated with the OVH/Coolify workload. Uses the
    OKMS GenerateDataKey + Decrypt operations over mTLS. No CLOUD-Act exposure.
  - **dev fallback** (env unset): KEK derived from ``SECRET_KEY`` via PBKDF2.
    Local/test only — emits a startup-style warning on every use. Produces the
    SAME blob format as the real backend, so round-trip/rewrap logic is
    identical in dev and prod.

Blob format (new, versioned via magic prefix):
    MAGIC(6) | wrapped_dek_len(2, big-endian) | wrapped_dek | nonce(12) | ct

Legacy blobs (Session 9: ``nonce(12) | ct``, no magic) are detected by the
absence of MAGIC and re-wrapped by the ``rewrap_shards`` management command.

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

import requests
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from django.conf import settings

logger = logging.getLogger(__name__)

# Envelope magic prefix. Version byte 0x02 (v1 = the Session 9 unversioned
# nonce+ct legacy format, which carries no magic).
MAGIC = b"RAKMS\x02"
_NONCE_LEN = 12
_DEK_LEN = 32  # AES-256


class ShardCustodyError(Exception):
    """Raised when a shard cannot be wrapped/unwrapped (KMS error, bad blob)."""


# ---------------------------------------------------------------------------
# Blob (de)serialization — shared by every backend
# ---------------------------------------------------------------------------


def _pack_envelope(wrapped_dek: bytes, nonce: bytes, ciphertext: bytes) -> bytes:
    if len(nonce) != _NONCE_LEN:
        raise ShardCustodyError("nonce must be 12 bytes")
    return MAGIC + struct.pack(">H", len(wrapped_dek)) + wrapped_dek + nonce + ciphertext


def _unpack_envelope(blob: bytes) -> tuple[bytes, bytes, bytes]:
    if not blob.startswith(MAGIC):
        raise ShardCustodyError("not an envelope blob (missing magic)")
    off = len(MAGIC)
    # The length field needs 2 bytes beyond the magic; a blob that starts with
    # MAGIC but is shorter is corrupt, not an IndexError/struct.error to leak.
    if len(blob) < off + 2:
        raise ShardCustodyError("truncated envelope blob (no length field)")
    (wrapped_len,) = struct.unpack(">H", blob[off : off + 2])
    off += 2
    wrapped_dek = blob[off : off + wrapped_len]
    off += wrapped_len
    nonce = blob[off : off + _NONCE_LEN]
    off += _NONCE_LEN
    ciphertext = blob[off:]
    if len(wrapped_dek) != wrapped_len or len(nonce) != _NONCE_LEN or not ciphertext:
        raise ShardCustodyError("malformed envelope blob")
    return wrapped_dek, nonce, ciphertext


def is_legacy_blob(blob: bytes) -> bool:
    """True if blob is a pre-KMS Session 9 blob (no envelope magic)."""
    return not blob.startswith(MAGIC)


# ---------------------------------------------------------------------------
# Legacy (Session 9) key — kept ONLY so rewrap_shards can read old blobs.
# Never used to write new data.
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


# ---------------------------------------------------------------------------
# Backends
# ---------------------------------------------------------------------------


class _DevFallbackBackend:
    """KEK = PBKDF2(SECRET_KEY). Dev/test only — NOT production-grade."""

    def _kek(self) -> bytes:
        return _pbkdf2(settings.SECRET_KEY, b"restassured-shard-kek-v2", 200_000)

    def wrap(self, plaintext: bytes) -> bytes:
        logger.warning(
            "Shard custody DEV FALLBACK in use — KEK derived from SECRET_KEY. "
            "Set OKMS_* env to enable OVHcloud KMS. Never use in production."
        )
        kek = self._kek()
        dek = os.urandom(_DEK_LEN)
        nonce_d = os.urandom(_NONCE_LEN)
        ciphertext = AESGCM(dek).encrypt(nonce_d, plaintext, None)
        nonce_k = os.urandom(_NONCE_LEN)
        wrapped_dek = nonce_k + AESGCM(kek).encrypt(nonce_k, dek, None)
        return _pack_envelope(wrapped_dek, nonce_d, ciphertext)

    def unwrap(self, blob: bytes) -> bytes:
        kek = self._kek()
        wrapped_dek, nonce_d, ciphertext = _unpack_envelope(blob)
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
#
# The dev fallback uses none of this, so all logic stays testable without OKMS.
_OKMS_DATAKEY_PATH = "/okms/resource/{okms_id}/servicekey/{key_id}/datakey"
_OKMS_DECRYPT_PATH = "/okms/resource/{okms_id}/servicekey/{key_id}/datakey/decrypt"
# DEK size in bits requested from GenerateDataKey (AES-256).
_OKMS_DEK_BITS = 256


class _OvhKmsBackend:
    """KEK lives in OVHcloud KMS (HSM-backed). Envelope via GenerateDataKey/Decrypt."""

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

    def wrap(self, plaintext: bytes) -> bytes:
        data = self._post(_OKMS_DATAKEY_PATH, {"name": "ra-shard-dek", "size": _OKMS_DEK_BITS})
        try:
            dek = base64.b64decode(data["plaintext"])
            wrapped_dek = base64.b64decode(data["ciphertext"])
        except (KeyError, ValueError) as exc:
            raise ShardCustodyError(f"OKMS GenerateDataKey bad response: {exc}") from exc
        nonce_d = os.urandom(_NONCE_LEN)
        ciphertext = AESGCM(dek).encrypt(nonce_d, plaintext, None)
        return _pack_envelope(wrapped_dek, nonce_d, ciphertext)

    def unwrap(self, blob: bytes) -> bytes:
        wrapped_dek, nonce_d, ciphertext = _unpack_envelope(blob)
        data = self._post(
            _OKMS_DECRYPT_PATH,
            {"ciphertext": base64.b64encode(wrapped_dek).decode("ascii")},
        )
        try:
            dek = base64.b64decode(data["plaintext"])
        except (KeyError, ValueError) as exc:
            raise ShardCustodyError(f"OKMS Decrypt bad response: {exc}") from exc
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
    """True only when EVERY OKMS var is set. Public so callers (e.g. rewrap_shards)
    can refuse to run under the dev KEK in production."""
    return all(os.environ.get(k) for k in _OKMS_ENV_VARS)


def get_backend():
    """Select the custody backend, fail-CLOSED on partial OKMS config.

    If any OKMS_* var is set, all five must be — otherwise we raise rather than
    silently downgrade to the SECRET_KEY dev KEK (which would re-introduce the
    single-host-compromise risk this module exists to remove).
    """
    any_set = any(os.environ.get(k) for k in _OKMS_ENV_VARS)
    if any_set and not okms_configured():
        missing = [k for k in _OKMS_ENV_VARS if not os.environ.get(k)]
        raise ShardCustodyError(
            f"OKMS partially configured — refusing to fall back to the dev KEK. Missing: {missing}"
        )
    return _OvhKmsBackend() if okms_configured() else _DevFallbackBackend()


def encrypt_shard(plaintext: bytes) -> bytes:
    """Envelope-encrypt a shard. Returns the storable blob."""
    return get_backend().wrap(plaintext)


def decrypt_shard(blob: bytes) -> bytes:
    """Decrypt a shard blob produced by :func:`encrypt_shard`.

    Pre-Session-25 blobs (Session 9 ``nonce|ct``, no magic) are still readable
    via the legacy key, so existing escrowed Shard B/C survive the migration
    even before ``rewrap_shards`` runs.
    """
    if is_legacy_blob(blob):
        return decrypt_legacy_blob(blob)
    return get_backend().unwrap(blob)
