"""
Audit-log anchoring service.

Anchors batches of AuditLog entries onto public ledgers so the audit trail is
independently verifiable, outside RestAssured's own infrastructure.

  Session 20: Solana memo anchoring via the chain sidecar (POST /anchor).
  Session 21: L2 / EVM (Base) anchoring via the chain sidecar (POST /anchor-l2),
              plus dual-chain anchoring (anchor_batch_both).

Architecture mirrors core/services/arweave.py:
  - When CHAIN_SIDECAR_URL is set: POST {sidecar}/anchor with {entries:[...]},
    receive {tx_signature, merkle_root, batch_size, slot, chain, anchored_at}.
  - When CHAIN_SIDECAR_URL is absent: mock mode — Django computes the Merkle
    root itself and records a MOCK-SOLANA-{uuid} signature. No HTTP call.

Merkle root determinism (CRITICAL):
  The root produced here MUST equal the root produced by the sidecar for the
  same input. The leaf encoding and tree construction below are mirrored exactly
  in services/chain/src/merkle.ts. Any change must be made in both places.

  leaf  = SHA-256( 0x00 || utf8( canonical_leaf_string(entry) ) )
          canonical_leaf_string =
            id | action | timestamp | user_id | vault_id | stable_json(metadata)
          (missing user_id / vault_id render as the empty string)
  parent = SHA-256( 0x01 || bytes(left) || bytes(right) )   # 32-byte binary concat
  odd level: the last node is duplicated (paired with itself)
  root   = the single remaining node, lowercase hex

  Merkle v2: leaf 0x00 prefix, node 0x01 prefix
  Roots computed before this change are v1 and
  will not verify against v2. All new anchors
  use v2.
"""

import hashlib
import json
import logging
import os
import uuid as _uuid
from datetime import datetime, timezone as _dt_timezone

import requests
from django.conf import settings
from django.utils import timezone

from core.models import AuditAnchor, AuditLog

logger = logging.getLogger(__name__)

_SIDECAR_TIMEOUT = 30


class AnchorError(Exception):
    """Raised when the chain sidecar returns an error or is unreachable."""


# Merkle construction version. Bumped to v2 for leaf/node domain separation.
MERKLE_VERSION = "v2"


# ---------------------------------------------------------------------------
# Merkle root (mirrored in services/chain/src/merkle.ts)
# ---------------------------------------------------------------------------


def _stable_json(value: object) -> str:
    """Deterministic JSON: sorted keys, no whitespace. Mirrors JS stableStringify."""
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def _canonical_leaf_string(entry: dict) -> str:
    return "|".join(
        [
            str(entry.get("id") or ""),
            str(entry.get("action") or ""),
            str(entry.get("timestamp") or ""),
            str(entry.get("user_id") or ""),
            str(entry.get("vault_id") or ""),
            _stable_json(entry.get("metadata") or {}),
        ]
    )


def _hash_leaf(leaf_bytes: bytes) -> bytes:
    """Leaf hash with 0x00 domain-separation prefix (v2)."""
    return hashlib.sha256(b"\x00" + leaf_bytes).digest()


def _hash_node(left: bytes, right: bytes) -> bytes:
    """Internal-node hash with 0x01 domain-separation prefix (v2)."""
    return hashlib.sha256(b"\x01" + left + right).digest()


def compute_merkle_root(entries: list[dict]) -> str:
    """SHA-256 binary Merkle root over serialized entries. Lowercase hex.

    Merkle v2: leaves are prefixed with 0x00 and internal nodes with 0x01 before
    hashing (domain separation, CVE-2012-2459 hardening). Duplicate-last on odd
    levels is retained — safe once leaves and nodes can no longer collide.
    """
    if not entries:
        raise AnchorError("Cannot compute a Merkle root over zero entries.")

    level = [
        _hash_leaf(_canonical_leaf_string(e).encode("utf-8")) for e in entries
    ]
    while len(level) > 1:
        if len(level) % 2 == 1:
            level.append(level[-1])  # duplicate-last on odd level
        level = [
            _hash_node(level[i], level[i + 1])
            for i in range(0, len(level), 2)
        ]
    return level[0].hex()


# ---------------------------------------------------------------------------
# Serialization + linkage
# ---------------------------------------------------------------------------


def serialize_entries(entries: list[AuditLog]) -> list[dict]:
    """AuditLog → the entry dict shape the sidecar and Merkle algorithm expect."""
    return [
        {
            "id": str(e.id),
            "action": e.action,
            "timestamp": e.created_at.isoformat(),
            "user_id": str(e.actor_id) if e.actor_id else None,
            "vault_id": str(e.vault_id) if e.vault_id else None,
            "metadata": e.metadata or {},
        }
        for e in entries
    ]


def _link_entries(anchor: AuditAnchor, entries: list[AuditLog]) -> None:
    """
    Attach entries to the anchor via queryset .update().

    This bypasses AuditLog's append-only save() guard on purpose: anchoring
    records provenance (which batch covered this entry), it does not mutate the
    event. Direct .save() on an AuditLog would raise.
    """
    ids = [e.id for e in entries]
    AuditLog.objects.filter(id__in=ids).update(anchor=anchor)


def _sidecar_url() -> str | None:
    return os.environ.get("CHAIN_SIDECAR_URL") or getattr(
        settings, "CHAIN_SIDECAR_URL", None
    )


def _verify_root(local: str, returned: dict, chain: str) -> None:
    """
    Verify a sidecar-returned Merkle root matches the locally computed root.

    The local root IS what was submitted to the chain (the sidecar computes from
    the same entries), so any divergence means a bug or version skew on that leg.
    A divergent leg must be treated as failed, never stored — otherwise the
    persisted root would match neither the chain nor the local computation.
    """
    sidecar_root = returned.get("merkle_root", "")
    if sidecar_root != local:
        raise AnchorError(
            f"{chain} root mismatch: local={local!r} sidecar={sidecar_root!r}"
        )


def _ts_to_dt(unix_ts: object) -> datetime | None:
    if unix_ts is None:
        return None
    try:
        return datetime.fromtimestamp(float(unix_ts), tz=_dt_timezone.utc)
    except (TypeError, ValueError):
        return None


# ---------------------------------------------------------------------------
# Per-chain result helpers (mock or sidecar). Each raises AnchorError on a real
# failure; each returns a normalized dict. No DB writes happen here.
# ---------------------------------------------------------------------------


def _solana_result(serialized: list[dict]) -> dict:
    """Solana anchor via sidecar POST /anchor, or mock. Raises AnchorError."""
    sidecar = _sidecar_url()
    if not sidecar:
        root = compute_merkle_root(serialized)
        return {
            "merkle_root": root,
            "tx_signature": f"MOCK-SOLANA-{_uuid.uuid4()}",
            "cluster": "mock",
            "slot": None,
            "anchored_at": timezone.now(),
        }
    _auth = os.environ.get("CHAIN_SIDECAR_AUTH_TOKEN", "")
    _headers = {"X-Internal-Auth": _auth} if _auth else {}
    try:
        resp = requests.post(
            f"{sidecar.rstrip('/')}/anchor",
            json={"entries": serialized},
            timeout=_SIDECAR_TIMEOUT,
            headers=_headers,
        )
        resp.raise_for_status()
        data = resp.json()
        if "merkle_root" not in data:
            raise AnchorError(
                f"Sidecar /anchor response missing 'merkle_root' key: {data!r}"
            )
    except AnchorError:
        raise
    except Exception as exc:
        logger.error("Solana anchor failed — sidecar=%s: %s", sidecar, exc)
        raise AnchorError(f"Solana anchor failed: {exc}") from exc
    return {
        "merkle_root": data["merkle_root"],
        "tx_signature": data.get("tx_signature", ""),
        "cluster": data.get("chain", ""),
        "slot": data.get("slot"),
        "anchored_at": _ts_to_dt(data.get("anchored_at")) or timezone.now(),
    }


def _l2_response(serialized: list[dict]) -> dict:
    """
    L2 anchor via sidecar POST /anchor-l2, or mock. Raises AnchorError.

    Returns the sidecar response shape verbatim (anchored_at is a unix timestamp):
      { tx_hash, chain, contract_address, merkle_root, batch_size,
        sequence_number, anchored_at }
    """
    sidecar = _sidecar_url()
    if not sidecar:
        root = compute_merkle_root(serialized)
        return {
            "tx_hash": f"MOCK-L2-{_uuid.uuid4()}",
            "chain": "mock",
            "contract_address": "0x0000000000000000000000000000000000000000",
            "merkle_root": root,
            "batch_size": len(serialized),
            "sequence_number": 0,
            "anchored_at": int(timezone.now().timestamp()),
        }
    _auth = os.environ.get("CHAIN_SIDECAR_AUTH_TOKEN", "")
    _headers = {"X-Internal-Auth": _auth} if _auth else {}
    try:
        resp = requests.post(
            f"{sidecar.rstrip('/')}/anchor-l2",
            json={"entries": serialized},
            timeout=_SIDECAR_TIMEOUT,
            headers=_headers,
        )
        resp.raise_for_status()
        data = resp.json()
        if "merkle_root" not in data:
            raise AnchorError(
                f"Sidecar /anchor-l2 response missing 'merkle_root' key: {data!r}"
            )
        return data
    except AnchorError:
        raise
    except Exception as exc:
        logger.error("L2 anchor failed — sidecar=%s: %s", sidecar, exc)
        raise AnchorError(f"L2 anchor failed: {exc}") from exc


# ---------------------------------------------------------------------------
# Session 20 — Solana anchoring
# ---------------------------------------------------------------------------


def anchor_batch(entries: list[AuditLog]) -> AuditAnchor:
    """
    Anchor a batch of AuditLog entries on Solana via the chain sidecar.

    Creates a single AuditAnchor (anchor_chain="solana") and links all entries.
    Mock mode (no CHAIN_SIDECAR_URL): computes the root locally, records a
    MOCK-SOLANA-{uuid} signature, no HTTP call.

    Raises AnchorError if the sidecar is unreachable or returns an error.
    """
    if not entries:
        raise AnchorError("Cannot anchor an empty batch.")

    serialized = serialize_entries(entries)
    root = compute_merkle_root(serialized)
    res = _solana_result(serialized)
    _verify_root(root, res, "Solana")

    anchor = AuditAnchor.objects.create(
        merkle_root=root,
        batch_size=len(serialized),
        solana_tx_signature=res["tx_signature"],
        solana_slot=res["slot"],
        solana_cluster=res["cluster"],
        solana_anchored_at=res["anchored_at"],
        anchor_chain=AuditAnchor.Chain.SOLANA,
    )
    _link_entries(anchor, entries)
    logger.info(
        "Solana anchor — batch_size=%d root=%s sig=%s",
        anchor.batch_size,
        anchor.merkle_root,
        anchor.solana_tx_signature,
    )
    return anchor


# ---------------------------------------------------------------------------
# Session 21 — L2 anchoring + dual-chain
# ---------------------------------------------------------------------------


def anchor_batch_l2(entries: list[AuditLog]) -> dict:
    """
    Anchor a batch on L2 via the chain sidecar (POST /anchor-l2).

    Returns the sidecar response dict (does NOT create an AuditAnchor — use
    anchor_batch_l2_record for that). Raises AnchorError on sidecar failure.
    """
    if not entries:
        raise AnchorError("Cannot anchor an empty batch.")
    return _l2_response(serialize_entries(entries))


def anchor_batch_l2_record(entries: list[AuditLog]) -> AuditAnchor:
    """L2-only anchor that creates an AuditAnchor (anchor_chain="l2") and links entries."""
    if not entries:
        raise AnchorError("Cannot anchor an empty batch.")
    serialized = serialize_entries(entries)
    root = compute_merkle_root(serialized)
    data = _l2_response(serialized)
    _verify_root(root, data, "L2")

    anchor = AuditAnchor.objects.create(
        merkle_root=root,
        batch_size=len(serialized),
        l2_tx_hash=data.get("tx_hash", ""),
        l2_contract_address=data.get("contract_address", ""),
        l2_chain=data.get("chain", ""),
        l2_sequence_number=data.get("sequence_number"),
        l2_anchored_at=_ts_to_dt(data.get("anchored_at")) or timezone.now(),
        anchor_chain=AuditAnchor.Chain.L2,
    )
    _link_entries(anchor, entries)
    logger.info(
        "L2 anchor — batch_size=%d root=%s tx=%s",
        anchor.batch_size,
        anchor.merkle_root,
        anchor.l2_tx_hash,
    )
    return anchor


def anchor_batch_both(entries: list[AuditLog]) -> AuditAnchor:
    """
    Anchor the same batch on BOTH Solana and L2 in a single AuditAnchor record.

    Partial failure is tolerated: if one chain fails, the record is still created
    with whichever chain(s) succeeded and anchor_chain is downgraded accordingly
    ("both" → "solana" or "l2"). Does NOT raise on a single-chain failure.

    Raises AnchorError only if BOTH chains fail (nothing was anchored).
    """
    if not entries:
        raise AnchorError("Cannot anchor an empty batch.")

    serialized = serialize_entries(entries)
    root = compute_merkle_root(serialized)

    solana_res: dict | None = None
    l2_res: dict | None = None

    try:
        solana_res = _solana_result(serialized)
        _verify_root(root, solana_res, "Solana")
    except AnchorError as exc:
        solana_res = None  # divergent or failed leg — never store its result
        logger.warning("anchor_batch_both — Solana leg failed, continuing: %s", exc)
    try:
        l2_res = _l2_response(serialized)
        _verify_root(root, l2_res, "L2")
    except AnchorError as exc:
        l2_res = None  # divergent or failed leg — never store its result
        logger.warning("anchor_batch_both — L2 leg failed, continuing: %s", exc)

    if not solana_res and not l2_res:
        raise AnchorError("anchor_batch_both — both chains failed; nothing anchored.")

    if solana_res and l2_res:
        chain = AuditAnchor.Chain.BOTH
    elif solana_res:
        chain = AuditAnchor.Chain.SOLANA
    else:
        chain = AuditAnchor.Chain.L2

    # Store the locally computed root. Each surviving leg's sidecar root has been
    # verified equal to it (_verify_root), so DB, both chains, and local agree.
    anchor = AuditAnchor.objects.create(
        merkle_root=root,
        batch_size=len(serialized),
        solana_tx_signature=solana_res["tx_signature"] if solana_res else "",
        solana_slot=solana_res["slot"] if solana_res else None,
        solana_cluster=solana_res["cluster"] if solana_res else "",
        solana_anchored_at=solana_res["anchored_at"] if solana_res else None,
        l2_tx_hash=l2_res.get("tx_hash", "") if l2_res else "",
        l2_contract_address=l2_res.get("contract_address", "") if l2_res else "",
        l2_chain=l2_res.get("chain", "") if l2_res else "",
        l2_sequence_number=l2_res.get("sequence_number") if l2_res else None,
        l2_anchored_at=(_ts_to_dt(l2_res.get("anchored_at")) or timezone.now()) if l2_res else None,
        anchor_chain=chain,
    )
    _link_entries(anchor, entries)
    logger.info(
        "Dual-chain anchor — batch_size=%d chain=%s root=%s solana_sig=%s l2_tx=%s",
        anchor.batch_size,
        anchor.anchor_chain,
        anchor.merkle_root,
        anchor.solana_tx_signature,
        anchor.l2_tx_hash,
    )
    return anchor
