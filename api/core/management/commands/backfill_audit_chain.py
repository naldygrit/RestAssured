"""
Management command: backfill_audit_chain

Computes and assigns chain_hash to AuditLog entries that currently have an
empty chain_hash, vault by vault.

Usage:
  python manage.py backfill_audit_chain
  python manage.py backfill_audit_chain --dry-run
  python manage.py backfill_audit_chain --vault-id <uuid>
  python manage.py backfill_audit_chain --verify-after
"""

from django.core.management.base import BaseCommand

from core.models import AuditLog, Vault
from core.services.audit_chain import backfill_chain_hashes, verify_audit_chain


class Command(BaseCommand):
    help = "Backfill chain_hash on AuditLog entries that are missing it."

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Compute chain hashes but do not persist them.",
        )
        parser.add_argument(
            "--vault-id",
            type=str,
            default=None,
            help="Process only this vault UUID.",
        )
        parser.add_argument(
            "--verify-after",
            action="store_true",
            help="Run verify_audit_chain() on each vault after backfill and report.",
        )

    def handle(self, *args, **options):
        dry_run = options["dry_run"]
        vault_id = options["vault_id"]
        verify_after = options["verify_after"]

        if dry_run:
            self.stdout.write(self.style.WARNING("Dry-run mode — no changes will be saved."))

        if vault_id:
            try:
                vaults = [Vault.objects.get(id=vault_id)]
            except Vault.DoesNotExist:
                self.stderr.write(self.style.ERROR(f"Vault {vault_id} not found."))
                return
        else:
            # Find all vaults with at least one AuditLog entry missing chain_hash
            vault_ids_with_gaps = (
                AuditLog.objects.filter(chain_hash="")
                .exclude(vault__isnull=True)
                .values_list("vault_id", flat=True)
                .distinct()
            )
            vaults = list(Vault.objects.filter(id__in=vault_ids_with_gaps))

        if not vaults:
            self.stdout.write(self.style.SUCCESS("No vaults with missing chain_hash entries. Nothing to do."))
            return

        total_updated = 0
        total_skipped = 0

        for vault in vaults:
            result = backfill_chain_hashes(vault, dry_run=dry_run)
            total_updated += result["updated"]
            total_skipped += result["skipped"]

            action = "Would update" if dry_run else "Updated"
            self.stdout.write(
                f"Vault {vault.id}: {action} {result['updated']}, "
                f"skipped {result['skipped']} (already had chain_hash)"
            )

            if verify_after and not dry_run:
                verify_result = verify_audit_chain(vault)
                if verify_result["valid"]:
                    self.stdout.write(
                        self.style.SUCCESS(
                            f"  ✓ Chain valid — "
                            f"{verify_result['entries_checked']} checked, "
                            f"{verify_result['entries_skipped']} skipped"
                        )
                    )
                else:
                    self.stdout.write(
                        self.style.ERROR(
                            f"  ✗ Chain invalid — first bad entry: "
                            f"{verify_result['first_invalid_id']} "
                            f"({verify_result['error']})"
                        )
                    )

        summary = f"Total: {total_updated} updated, {total_skipped} already had chain_hash."
        if dry_run:
            summary = f"[DRY RUN] {summary}"
        self.stdout.write(self.style.SUCCESS(summary))
