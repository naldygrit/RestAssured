"""
Per-event Solana emission service (Session 24).

Called from AuditLog post_save signal. Emits a Solana memo transaction for
every AuditLog entry via the chain sidecar POST /anchor-event.

Failures are logged and never re-raised — the vault operation succeeds
regardless of Solana availability.
"""

import hashlib
import logging
import os
import uuid as _uuid

import requests
from django.conf import settings
from django.utils import timezone

logger = logging.getLogger(__name__)

_SIDECAR_TIMEOUT = 10  # shorter than batch anchor — per-event must be fast


def _sidecar_url() -> str | None:
    return (
        os.environ.get("CHAIN_SIDECAR_URL")
        or getattr(settings, "CHAIN_SIDECAR_URL", None)
    )


def _vault_id_hash(vault_id) -> str:
    """SHA-256(str(vault_id)) hex. One-way hash."""
    return hashlib.sha256(str(vault_id).encode("utf-8")).hexdigest()


def _sequence_number(audit_log_entry) -> int:
    """
    Count of AuditLog entries for this vault including the current entry
    (1-indexed). Returns 1 if vault_id is None.
    """
    from core.models import AuditLog

    if not audit_log_entry.vault_id:
        return 1
    return AuditLog.objects.filter(vault_id=audit_log_entry.vault_id).count()


def emit_solana_event(audit_log_entry) -> None:
    """
    Emit a per-event Solana memo for an AuditLog entry. Creates a SolanaEvent
    row on success. Logs and swallows all exceptions.

    Called from the AuditLog post_save signal (created=True only).
    """
    from core.models import SolanaEvent

    try:
        vault_id_hash = _vault_id_hash(audit_log_entry.vault_id)
        chain_hash = audit_log_entry.chain_hash or ""
        seq = _sequence_number(audit_log_entry)
        ts = int(
            audit_log_entry.created_at.timestamp()
            if audit_log_entry.created_at
            else timezone.now().timestamp()
        )

        sidecar = _sidecar_url()

        if not sidecar:
            # Mock mode — no sidecar configured
            SolanaEvent.objects.create(
                audit_log=audit_log_entry,
                tx_signature=f"MOCK-EVENT-{_uuid.uuid4()}",
                vault_id_hash=vault_id_hash,
                action=audit_log_entry.action,
                chain_hash=chain_hash,
                sequence_number=seq,
                slot=None,
                cluster="mock",
                mock=True,
            )
            return

        payload = {
            "vault_id_hash": vault_id_hash,
            "action": audit_log_entry.action,
            "chain_hash": chain_hash,
            "sequence_number": seq,
            "timestamp": ts,
        }

        resp = requests.post(
            f"{sidecar.rstrip('/')}/anchor-event",
            json=payload,
            timeout=_SIDECAR_TIMEOUT,
            headers={
                "X-Internal-Auth": os.environ.get("CHAIN_SIDECAR_AUTH_TOKEN", ""),
            },
        )
        resp.raise_for_status()
        data = resp.json()

        if "tx_signature" not in data:
            raise ValueError(
                f"Sidecar /anchor-event response missing tx_signature: {data!r}"
            )

        SolanaEvent.objects.create(
            audit_log=audit_log_entry,
            tx_signature=data["tx_signature"],
            vault_id_hash=vault_id_hash,
            action=audit_log_entry.action,
            chain_hash=chain_hash,
            sequence_number=seq,
            slot=data.get("slot"),
            cluster=data.get("cluster", "unknown"),
            mock=data.get("mock", False),
        )

        logger.info(
            "Solana event emitted — action=%s seq=%d sig=%s",
            audit_log_entry.action,
            seq,
            data["tx_signature"][:16],
        )

    except Exception as exc:
        logger.error(
            "Solana event emission failed — audit_log=%s action=%s: %s",
            audit_log_entry.id,
            audit_log_entry.action,
            exc,
        )
        # Never re-raise — vault operation must succeed regardless of
        # Solana availability.
