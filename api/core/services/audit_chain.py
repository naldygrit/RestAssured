"""
HMAC-SHA256 chain for AuditLog entries.

Each vault has its own chain. Every AuditLog entry stores a chain_hash that is
HMAC-SHA256 of:
  key  = AUDIT_CHAIN_HMAC_KEY (from settings/env)
  msg  = prev_chain_hash + canonical_entry_string

canonical_entry_string:
  id|vault_id|action|actor_id|timestamp|stable_json(metadata)

Genesis (first entry for a vault):
  prev_chain_hash = "0" * 64

Verification: recompute each chain_hash from scratch and compare. Any mismatch
indicates tampering.

Session 24 will use chain_hash as the event_hash payload for per-event Solana
emission.
"""

import hashlib
import hmac
import json
import logging
import os
import sys
from datetime import datetime

from django.conf import settings
from django.db import transaction

logger = logging.getLogger(__name__)

GENESIS_HASH = "0" * 64

# True when running under Django's test runner or pytest — allows the dev
# fallback key so the test suite works without env setup.
_in_test: bool = "test" in sys.argv or "pytest" in sys.modules


# ---------------------------------------------------------------------------
# HMAC key
# ---------------------------------------------------------------------------


def _hmac_key() -> bytes:
    """
    Returns the HMAC key as bytes.

    Production (not _in_test): raises ImproperlyConfigured when
    AUDIT_CHAIN_HMAC_KEY is unset — fail-closed, never silently uses a
    publicly-known key.

    Dev/test (_in_test=True): falls back to a dev constant and logs a warning.
    """
    key = os.environ.get("AUDIT_CHAIN_HMAC_KEY") or getattr(
        settings, "AUDIT_CHAIN_HMAC_KEY", None
    )
    if not key:
        if _in_test:
            logger.warning(
                "AUDIT_CHAIN_HMAC_KEY not set — using dev "
                "fallback. Never use in production."
            )
            key = "restassured-dev-hmac-key-not-for-production"
        else:
            from django.core.exceptions import ImproperlyConfigured
            raise ImproperlyConfigured(
                "AUDIT_CHAIN_HMAC_KEY must be set in production. "
                'Generate with: python -c "import secrets; '
                'print(secrets.token_hex(32))"'
            )
    return key.encode("utf-8")


# ---------------------------------------------------------------------------
# Canonical string (mirrors anchor.py leaf encoding,
# extended with vault_id and actor_id)
# ---------------------------------------------------------------------------


def _stable_json(value: object) -> str:
    """Deterministic JSON. Mirrors anchor.py._stable_json."""
    return json.dumps(
        value,
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )


def canonical_entry_string(entry) -> str:
    """
    Canonical string for an AuditLog entry.
    Works with both AuditLog model instances and plain dicts (for testing / backfill).

    Format:
      id|vault_id|action|actor_id|timestamp|stable_json(metadata)

    None fields render as empty string.
    Timestamp is ISO format if datetime, string as-is otherwise.
    """
    if hasattr(entry, "id"):
        # Model instance
        entry_id = str(entry.id)
        vault_id = str(entry.vault_id) if entry.vault_id else ""
        action = str(entry.action or "")
        actor_id = str(entry.actor_id) if entry.actor_id else ""
        ts = entry.created_at
        if isinstance(ts, datetime):
            timestamp = ts.isoformat()
        else:
            timestamp = str(ts or "")
        metadata = entry.metadata or {}
    else:
        # Dict (backfill / test)
        entry_id = str(entry.get("id") or "")
        vault_id = str(entry.get("vault_id") or "")
        action = str(entry.get("action") or "")
        actor_id = str(entry.get("actor_id") or "")
        timestamp = str(entry.get("timestamp") or "")
        metadata = entry.get("metadata") or {}

    return "|".join(
        [
            entry_id,
            vault_id,
            action,
            actor_id,
            timestamp,
            _stable_json(metadata),
        ]
    )


# ---------------------------------------------------------------------------
# Core HMAC computation
# ---------------------------------------------------------------------------


def compute_chain_hash(prev_hash: str, entry) -> str:
    """
    Compute chain_hash for a single entry.

    prev_hash: hex string of previous entry's chain_hash, or GENESIS_HASH for
               the first entry in a vault.
    entry: AuditLog instance or dict.

    Returns: lowercase hex HMAC-SHA256 string (64 chars).
    """
    msg = prev_hash + canonical_entry_string(entry)
    return hmac.new(
        _hmac_key(),
        msg.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


# ---------------------------------------------------------------------------
# Pre-save hook — called before AuditLog.save()
# ---------------------------------------------------------------------------


def assign_chain_hash(audit_log_entry) -> None:
    """
    Compute and assign chain_hash to an AuditLog entry before it is saved.

    Finds the most recent chain_hash for the same vault (or GENESIS_HASH if
    none exists) and computes the new chain_hash.

    Must be called inside the same transaction as AuditLog.save() to prevent
    race conditions. Uses select_for_update() on the previous entry.

    Safe to call on entries with no vault (vault_id=None): uses GENESIS_HASH.
    """
    from core.models import AuditLog

    prev_hash = GENESIS_HASH

    if audit_log_entry.vault_id:
        prev_entry = (
            AuditLog.objects.filter(
                vault_id=audit_log_entry.vault_id,
                chain_hash__gt="",  # non-empty only
            )
            .select_for_update()
            .order_by("created_at", "id")  # same ordering as verify — stable on microsecond collisions
            .last()
        )
        if prev_entry and prev_entry.chain_hash:
            prev_hash = prev_entry.chain_hash

    audit_log_entry.chain_hash = compute_chain_hash(prev_hash, audit_log_entry)


# ---------------------------------------------------------------------------
# Verification
# ---------------------------------------------------------------------------


def verify_audit_chain(vault) -> dict:
    """
    Verify the HMAC chain for all AuditLog entries of a vault, in order.

    Returns:
      {
        "valid": bool,
        "entries_checked": int,
        "entries_skipped": int,  # no chain_hash yet
        "first_invalid_id": str | None,
        "error": str | None,
      }

    Skips entries with empty chain_hash (legacy entries before backfill).
    Reports how many were skipped.

    Never raises — returns error key on exception.
    """
    from core.models import AuditLog

    try:
        entries = list(
            AuditLog.objects.filter(vault=vault).order_by("created_at", "id")
        )

        prev_hash = GENESIS_HASH
        checked = 0
        skipped = 0

        for entry in entries:
            if not entry.chain_hash:
                if prev_hash != GENESIS_HASH:
                    # Empty chain_hash after a non-genesis prev — mid-chain gap.
                    # A deleted or blanked entry is invisible without this check.
                    return {
                        "valid": False,
                        "entries_checked": checked,
                        "entries_skipped": skipped,
                        "first_invalid_id": str(entry.id),
                        "error": "chain_hash absent on mid-chain entry — "
                                 "possible deletion or incomplete backfill",
                    }
                skipped += 1
                continue

            expected = compute_chain_hash(prev_hash, entry)
            if not hmac.compare_digest(entry.chain_hash, expected):  # constant-time compare (HMAC oracle defence)
                return {
                    "valid": False,
                    "entries_checked": checked,
                    "entries_skipped": skipped,
                    "first_invalid_id": str(entry.id),
                    "error": f"chain_hash mismatch at entry {entry.id}",
                }
            prev_hash = entry.chain_hash
            checked += 1

        return {
            "valid": True,
            "entries_checked": checked,
            "entries_skipped": skipped,
            "first_invalid_id": None,
            "error": None,
        }

    except Exception as exc:
        return {
            "valid": False,
            "entries_checked": 0,
            "entries_skipped": 0,
            "first_invalid_id": None,
            "error": str(exc),
        }


# ---------------------------------------------------------------------------
# Backfill
# ---------------------------------------------------------------------------


def backfill_chain_hashes(vault, dry_run=False) -> dict:
    """
    Compute and assign chain_hash to all AuditLog entries for a vault that
    currently have an empty chain_hash, in chronological order.

    Processes all entries in order so the chain is contiguous. Entries with
    existing chain_hash are used as the prev_hash anchor but not recomputed.

    Returns:
      {
        "updated": int,
        "skipped": int,  # already had chain_hash
        "dry_run": bool,
      }

    dry_run=True: computes but does not save.
    """
    from core.models import AuditLog

    entries = list(
        AuditLog.objects.filter(vault=vault).order_by("created_at", "id")
    )

    prev_hash = GENESIS_HASH
    updated = 0
    skipped = 0

    with transaction.atomic():
        for entry in entries:
            if entry.chain_hash:
                prev_hash = entry.chain_hash
                skipped += 1
                continue

            new_hash = compute_chain_hash(prev_hash, entry)
            prev_hash = new_hash
            updated += 1

            if not dry_run:
                # Use queryset update to bypass append-only save() guard
                AuditLog.objects.filter(id=entry.id).update(chain_hash=new_hash)

    return {
        "updated": updated,
        "skipped": skipped,
        "dry_run": dry_run,
    }
