"""
Management command: rewrap_shards

Migrates Session 9 legacy shard blobs (SECRET_KEY-derived AES key, ``nonce|ct``)
to Session 25 KMS envelope blobs. Reads each ``*.enc`` file in SHARD_STORAGE_DIR,
detects the legacy format (no envelope magic), decrypts it with the legacy key,
verifies the plaintext still hashes to the filename (integrity), and rewrites it
via the active custody backend (OVHcloud KMS when OKMS_* is set).

Run this once after enabling OKMS_* in the environment.

Usage:
  python manage.py rewrap_shards
  python manage.py rewrap_shards --dry-run
"""

import hashlib
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand

from core.services import shard_custody


class Command(BaseCommand):
    help = "Re-wrap legacy shard blobs into KMS envelope blobs."

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Report what would change without writing any files.",
        )

    def handle(self, *args, **options):
        dry_run = options["dry_run"]
        if dry_run:
            self.stdout.write(self.style.WARNING("Dry-run mode — no files will be written."))

        storage = Path(settings.SHARD_STORAGE_DIR)
        if not storage.exists():
            self.stdout.write(self.style.SUCCESS(f"{storage} does not exist — nothing to do."))
            return

        rewrapped = skipped = failed = 0

        for path in sorted(storage.glob("*.enc")):
            blob = path.read_bytes()

            if not shard_custody.is_legacy_blob(blob):
                skipped += 1
                continue

            try:
                plaintext = shard_custody.decrypt_legacy_blob(blob)
            except Exception as exc:  # noqa: BLE001
                failed += 1
                self.stderr.write(self.style.ERROR(f"{path.name}: legacy decrypt failed — {exc}"))
                continue

            # Integrity: the filename stem is the SHA-256 of the plaintext shard.
            expected_hash = path.stem
            actual_hash = hashlib.sha256(plaintext).hexdigest()
            if actual_hash != expected_hash:
                failed += 1
                self.stderr.write(
                    self.style.ERROR(f"{path.name}: hash mismatch after decrypt — refusing to rewrap")
                )
                continue

            if dry_run:
                rewrapped += 1
                self.stdout.write(f"Would re-wrap {path.name}")
                continue

            try:
                new_blob = shard_custody.encrypt_shard(plaintext)
                path.write_bytes(new_blob)
                rewrapped += 1
                self.stdout.write(f"Re-wrapped {path.name}")
            except Exception as exc:  # noqa: BLE001
                failed += 1
                self.stderr.write(self.style.ERROR(f"{path.name}: re-wrap failed — {exc}"))

        verb = "Would re-wrap" if dry_run else "Re-wrapped"
        summary = f"{verb} {rewrapped}, skipped {skipped} (already envelope), failed {failed}."
        style = self.style.ERROR if failed else self.style.SUCCESS
        self.stdout.write(style(summary))
