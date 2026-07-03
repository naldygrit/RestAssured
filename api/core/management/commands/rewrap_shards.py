"""
Management command: rewrap_shards

Migrates shard blobs to the current provenance-stamped v3 envelope under the
active custody backend (OVHcloud KMS when OKMS_* is set). Handles every prior
format:

  - v1 legacy (Session 9, no magic)     → decrypt with the SECRET_KEY legacy key,
                                           re-wrap as v3.
  - v2 (Session 25, no provenance)       → try the dev KEK then OKMS, re-wrap v3.
  - v3-dev while OKMS is active          → RESCUE: the exact Session-26 bug class
                                           (a dev-wrapped blob written in a
                                           mis-provisioned window). Decrypt via
                                           the stamped dev backend, re-wrap under
                                           OKMS.
  - v3 already under the active backend  → skip (nothing to do).
  - dev blob under a rotated SECRET_KEY  → UNRECOVERABLE: reported loudly, file
                                           left intact. Never deleted.

Each rewrite verifies the decrypted plaintext still hashes to the filename stem
(integrity) and swaps atomically (os.replace) so a crash can never truncate the
only copy of an irreplaceable Shard B.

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


def _durable_replace(tmp: Path, path: Path, data: bytes) -> None:
    """Write ``data`` to ``tmp``, fsync it, atomically rename over ``path``, then
    fsync the directory. os.replace is atomic for the *name* but not *durable*:
    without these fsyncs a crash/power-loss after the rename can leave the only
    copy of an irreplaceable shard zero-length or the rename un-persisted."""
    with open(tmp, "wb") as fh:
        fh.write(data)
        fh.flush()
        os.fsync(fh.fileno())
    os.replace(tmp, path)
    dir_fd = os.open(str(path.parent), os.O_RDONLY)
    try:
        os.fsync(dir_fd)
    finally:
        os.close(dir_fd)


class Command(BaseCommand):
    help = "Re-wrap shard blobs into the current v3 KMS envelope."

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
        allow_dev = options["allow_dev_kek"]
        if dry_run:
            self.stdout.write(self.style.WARNING("Dry-run mode — no files will be written."))

        if not dry_run and not shard_custody.okms_configured() and not allow_dev:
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

        # Active write backend for provenance checks + re-encrypt. allow_dev_fallback
        # is safe here: the policy gate above already refused a non-dry-run dev-KEK run
        # without --allow-dev-kek, and dry-run writes nothing.
        try:
            backend = shard_custody.get_backend(allow_dev_fallback=True)
        except shard_custody.ShardCustodyError as exc:
            self.stderr.write(self.style.ERROR(f"Cannot select a custody backend: {exc}"))
            return

        rewrapped = skipped = unrecoverable = failed = 0

        for path in sorted(storage.glob("*.enc")):
            blob = path.read_bytes()

            # Already under the active backend + current kek → nothing to do.
            if shard_custody.is_current_provenance(blob, backend):
                skipped += 1
                continue

            try:
                plaintext = shard_custody.decrypt_shard(blob)
            except shard_custody.ShardUnrecoverableError as exc:
                unrecoverable += 1
                self.stderr.write(
                    self.style.ERROR(f"{path.name}: UNRECOVERABLE — {exc} (file left intact)")
                )
                continue
            except Exception as exc:  # noqa: BLE001
                failed += 1
                self.stderr.write(self.style.ERROR(f"{path.name}: decrypt failed — {exc}"))
                continue

            # Integrity: the filename stem is the SHA-256 of the plaintext shard.
            if hashlib.sha256(plaintext).hexdigest() != path.stem:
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
                new_blob = backend.wrap(plaintext)
                tmp = path.with_suffix(".enc.tmp")
                _durable_replace(tmp, path, new_blob)
                rewrapped += 1
                self.stdout.write(f"Re-wrapped {path.name}")
            except Exception as exc:  # noqa: BLE001
                failed += 1
                self.stderr.write(self.style.ERROR(f"{path.name}: re-wrap failed — {exc}"))

        verb = "Would re-wrap" if dry_run else "Re-wrapped"
        summary = (
            f"{verb} {rewrapped}, skipped {skipped} (current provenance), "
            f"unrecoverable {unrecoverable}, failed {failed}."
        )
        style = self.style.ERROR if (failed or unrecoverable) else self.style.SUCCESS
        self.stdout.write(style(summary))
