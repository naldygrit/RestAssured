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
import os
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
        parser.add_argument(
            "--allow-dev-kek",
            action="store_true",
            help="Permit re-wrapping under the SECRET_KEY dev KEK (local/test only). "
            "Without OKMS_* configured, the command refuses to run by default so it "
            "cannot silently re-wrap production shards under the weak dev key.",
        )

    def handle(self, *args, **options):
        dry_run = options["dry_run"]
        if dry_run:
            self.stdout.write(self.style.WARNING("Dry-run mode — no files will be written."))

        if not dry_run and not shard_custody.okms_configured() and not options["allow_dev_kek"]:
            self.stderr.write(
                self.style.ERROR(
                    "OKMS is not configured — refusing to re-wrap under the dev KEK. "
                    "Set OKMS_* env, or pass --allow-dev-kek for local/test use."
                )
            )
            return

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
                # Atomic swap: write to a temp file in the same dir, then os.replace.
                # A crash/disk-full mid-write can never truncate the only copy of an
                # irreplaceable Shard B.
                tmp = path.with_suffix(".enc.tmp")
                tmp.write_bytes(new_blob)
                os.replace(tmp, path)
                rewrapped += 1
                self.stdout.write(f"Re-wrapped {path.name}")
            except Exception as exc:  # noqa: BLE001
                failed += 1
                self.stderr.write(self.style.ERROR(f"{path.name}: re-wrap failed — {exc}"))

        verb = "Would re-wrap" if dry_run else "Re-wrapped"
        summary = f"{verb} {rewrapped}, skipped {skipped} (already envelope), failed {failed}."
        style = self.style.ERROR if failed else self.style.SUCCESS
        self.stdout.write(style(summary))
