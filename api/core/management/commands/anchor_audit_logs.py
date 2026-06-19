"""
Management command: anchor_audit_logs

Batches un-anchored AuditLog entries and anchors their Merkle root onto a public
ledger (Solana in Session 20; L2 / both added in Session 21).

  python manage.py anchor_audit_logs                 # Solana (default)
  python manage.py anchor_audit_logs --limit 500     # cap the batch size
  python manage.py anchor_audit_logs --dry-run       # compute root, no writes

Un-anchored = AuditLog.anchor IS NULL. Mock mode (no CHAIN_SIDECAR_URL) computes
the root in-process and records a MOCK-SOLANA-{uuid} signature; no network call.
"""

from django.core.management.base import BaseCommand

from core.models import AuditLog
from core.services import anchor as anchor_service


class Command(BaseCommand):
    help = "Anchor un-anchored AuditLog entries onto a public ledger."

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "--chain",
            choices=["solana", "l2", "both"],
            default="solana",
            help="Which ledger(s) to anchor on (default: solana).",
        )
        parser.add_argument(
            "--limit",
            type=int,
            default=None,
            help="Maximum number of entries to anchor in this batch.",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Compute the Merkle root and report, without writing or anchoring.",
        )

    def handle(self, *args, **options) -> None:
        chain = options["chain"]
        limit = options["limit"]
        dry_run = options["dry_run"]

        qs = AuditLog.objects.filter(anchor__isnull=True).order_by("created_at")
        if limit is not None:
            qs = qs[:limit]
        entries = list(qs)

        if not entries:
            self.stdout.write("No un-anchored audit log entries to anchor.")
            return

        if dry_run:
            root = anchor_service.compute_merkle_root(
                anchor_service.serialize_entries(entries)
            )
            self.stdout.write(
                f"[dry-run] {len(entries)} entries, chain={chain}, "
                f"merkle_root={root} — no writes performed."
            )
            return

        if chain == "solana":
            anchor = anchor_service.anchor_batch(entries)
            self.stdout.write(
                self.style.SUCCESS(
                    f"Anchored {anchor.batch_size} entries on Solana — "
                    f"anchor={anchor.id} root={anchor.merkle_root} "
                    f"sig={anchor.solana_tx_signature}"
                )
            )
        elif chain == "l2":
            anchor = anchor_service.anchor_batch_l2_record(entries)
            self.stdout.write(
                self.style.SUCCESS(
                    f"Anchored {anchor.batch_size} entries on L2 ({anchor.l2_chain}) — "
                    f"anchor={anchor.id} root={anchor.merkle_root} "
                    f"tx={anchor.l2_tx_hash}"
                )
            )
        else:  # both
            anchor = anchor_service.anchor_batch_both(entries)
            self.stdout.write(
                self.style.SUCCESS(
                    f"Anchored {anchor.batch_size} entries on chain(s)="
                    f"{anchor.anchor_chain} — anchor={anchor.id} "
                    f"root={anchor.merkle_root} solana_sig={anchor.solana_tx_signature} "
                    f"l2_tx={anchor.l2_tx_hash}"
                )
            )
