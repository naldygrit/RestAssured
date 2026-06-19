"""
Management command: ingest_insee_deaths

Downloads the monthly INSEE fichier des personnes décédées from data.gouv.fr
and flags any vault owners that appear in the file.

IMPORTANT SAFETY CONTRACT — enforced unconditionally:
  - This command raises an AUDIT FLAG ONLY.
  - It NEVER auto-triggers transmission.
  - It NEVER transitions Vault.trigger_state.
  - It NEVER creates a DeathDeclaration.
  - INSEE explicitly disclaims the fichier as unsuitable for certification use.
  A notaire DeathDeclaration remains the sole authoritative trigger.

FILE FORMAT — fixed-width (NOT CSV), verified against deces-2026-m05.txt:

  Positions (0-indexed):
    0-79   : nom_prenom (80 chars) — "NOM*PRENOM1 PRENOM2/" padded with spaces
    80     : sexe (1 char) — "1"=M, "2"=F
    81-88  : date_naissance (8 chars) — YYYYMMDD (may have 00 for unknown)
    89-93  : code_lieu_naissance (5 chars) — INSEE commune code
    94-153 : commune_naissance (60 chars) — padded with spaces
    154-161: date_deces (8 chars) — YYYYMMDD
    162-166: code_lieu_deces (5 chars) — INSEE commune code
    167+   : numéro acte de décès + trailing spaces

  Example row (partial):
    MARTIN*JEAN/                                                                    119700101750561PARIS 1ER ARRONDISSEMENT                                   20250101750561234

  Note: the URL changes monthly — data.gouv.fr publishes a new file each month.
  Update INSEE_FILE_URL in .env when a new monthly file is available.
  File listing: https://www.data.gouv.fr/api/1/datasets/5de8f397634f4164071119c5/

Matching logic:
  - Parse nom and prenoms by splitting on "*" and stripping trailing "/".
  - Normalise nom (uppercase, strip diacritics).
  - Match against UserProfile last_name if normalised names match AND
    first 3 chars of first_name match first 3 chars of prenoms (case-insensitive).
  - Only flag if date_deces is more than 90 days ago (avoids data-lag noise).
  - If vault owner matched and no existing DeathDeclaration: create
    INSEEDeathRecord + AuditLog(INSEE_MATCH_FLAGGED).

Usage:
  python manage.py ingest_insee_deaths
  python manage.py ingest_insee_deaths --dry-run
  python manage.py ingest_insee_deaths --url https://...

Env var:
  INSEE_FILE_URL — URL of the monthly .txt file on data.gouv.fr.
                   Fails at invocation if not set (never fails at server start).
"""

import os
import unicodedata
from datetime import date, timedelta

import requests
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from core.models import AuditLog, DeathDeclaration, INSEEDeathRecord, Vault, VaultOwnership
from core.utils.jurisdiction import is_jurisdiction_active

User = get_user_model()

_STALE_THRESHOLD_DAYS = 90

# Fixed-width field positions (0-indexed, slice notation)
_POS_NOM_PRENOM = slice(0, 80)
_POS_SEXE = slice(80, 81)
_POS_DATE_NAISSANCE = slice(81, 89)
_POS_CODE_LIEU_NAISSANCE = slice(89, 94)
_POS_COMMUNE_NAISSANCE = slice(94, 154)   # 60 chars, NOT 30
_POS_DATE_DECES = slice(154, 162)
_POS_CODE_LIEU_DECES = slice(162, 167)
_MIN_LINE_LEN = 162  # must have at least up to date_deces


def _normalise(text: str) -> str:
    """Uppercase + strip combining diacritics (NFD decomposition)."""
    nfd = unicodedata.normalize("NFD", text.upper())
    return "".join(c for c in nfd if unicodedata.category(c) != "Mn")


def _parse_row(line: str) -> dict | None:
    """
    Parse one fixed-width line. Returns dict or None if line is too short.

    Name field format: "NOM*PRENOM1 PRENOM2/" padded with spaces to 80 chars.
    """
    line = line.rstrip("\n\r")
    if len(line) < _MIN_LINE_LEN:
        return None

    nom_prenom_raw = line[_POS_NOM_PRENOM].strip()
    if "*" not in nom_prenom_raw:
        return None

    parts = nom_prenom_raw.split("*", 1)
    nom = parts[0].strip()
    prenoms = parts[1].rstrip("/").strip() if len(parts) > 1 else ""

    return {
        "nom": nom,
        "prenoms": prenoms,
        "sexe": line[_POS_SEXE].strip(),
        "date_naissance": line[_POS_DATE_NAISSANCE].strip(),
        "code_lieu_naissance": line[_POS_CODE_LIEU_NAISSANCE].strip(),
        "date_deces": line[_POS_DATE_DECES].strip(),
        "code_lieu_deces": line[_POS_CODE_LIEU_DECES].strip(),
    }


def _is_stale(date_deces_str: str) -> bool:
    """Return True if date_deces is more than 90 days ago."""
    if len(date_deces_str) < 8:
        return False
    try:
        year = int(date_deces_str[0:4])
        month = int(date_deces_str[4:6]) or 1
        day = int(date_deces_str[6:8]) or 1
        d = date(year, month, day)
        return (date.today() - d).days > _STALE_THRESHOLD_DAYS
    except (ValueError, IndexError):
        return False


class Command(BaseCommand):
    help = (
        "Ingest INSEE fichier des personnes décédées and flag matching vault owners "
        "(audit only — zero auto-trigger path)."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--url",
            default=None,
            help="Override INSEE_FILE_URL env var for this run.",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Parse and match without writing any records.",
        )

    def handle(self, *args, **options):
        # France-only integration gate — no-op for France (always active),
        # but makes the jurisdiction specificity explicit for future readers.
        if not is_jurisdiction_active("fr"):
            self.stdout.write(
                "INSEE ingestion is France-only. Jurisdiction fr is not active."
            )
            return

        url = options["url"] or os.environ.get("INSEE_FILE_URL")
        if not url:
            raise CommandError(
                "INSEE_FILE_URL environment variable is not set. "
                "Set it to the data.gouv.fr monthly file URL before running this command.\n"
                "Latest file listing: "
                "https://www.data.gouv.fr/api/1/datasets/5de8f397634f4164071119c5/"
            )

        dry_run: bool = options["dry_run"]
        if dry_run:
            self.stdout.write(self.style.WARNING("DRY RUN — no records will be written."))

        self.stdout.write(f"Downloading INSEE file from: {url}")
        try:
            resp = requests.get(url, timeout=120, stream=True)
            resp.raise_for_status()
        except Exception as exc:
            raise CommandError(f"Failed to download INSEE file: {exc}")

        lines = resp.content.decode("utf-8", errors="replace").splitlines()
        self.stdout.write(f"Downloaded {len(lines)} lines.")

        # Build lookup: normalised_nom → list of (User, Vault) tuples
        owner_map: dict[str, list[tuple]] = {}
        for ownership in VaultOwnership.objects.select_related("user", "vault").all():
            user = ownership.user
            last_name_norm = _normalise(user.last_name or "")
            if last_name_norm:
                owner_map.setdefault(last_name_norm, []).append((user, ownership.vault))

        processed = 0
        skipped_short = 0
        matched = 0
        flagged = 0
        errors = 0

        for raw_line in lines:
            processed += 1
            try:
                row = _parse_row(raw_line)
                if row is None:
                    skipped_short += 1
                    continue

                nom_norm = _normalise(row["nom"])
                date_deces = row["date_deces"]

                if not date_deces or not _is_stale(date_deces):
                    continue

                candidates = owner_map.get(nom_norm, [])
                for user, vault in candidates:
                    # First-name prefix match (first 3 chars) as secondary filter
                    user_first = _normalise(user.first_name or "")
                    prenoms_norm = _normalise(row["prenoms"])
                    if user_first and not prenoms_norm.startswith(user_first[:3]):
                        continue

                    matched += 1

                    # Skip if a DeathDeclaration already exists — notaire has confirmed it
                    if DeathDeclaration.objects.filter(vault=vault).exists():
                        continue

                    # Skip if already flagged for this vault + death date
                    if INSEEDeathRecord.objects.filter(
                        matched_vault=vault, date_deces=date_deces
                    ).exists():
                        continue

                    if dry_run:
                        self.stdout.write(
                            f"  [DRY RUN] Match: {row['nom']} {row['prenoms']} "
                            f"† {date_deces} → vault {vault.id}"
                        )
                        flagged += 1
                        continue

                    record = INSEEDeathRecord.objects.create(
                        nom=row["nom"],
                        prenoms=row["prenoms"],
                        date_naissance=row["date_naissance"],
                        date_deces=date_deces,
                        code_lieu_naissance=row["code_lieu_naissance"],
                        matched_vault=vault,
                        flagged=True,
                    )
                    AuditLog.objects.create(
                        vault=vault,
                        actor=None,
                        action=AuditLog.Action.INSEE_MATCH_FLAGGED,
                        metadata={
                            "insee_record_id": str(record.id),
                            "nom": row["nom"],
                            "prenoms": row["prenoms"],
                            "date_deces": date_deces,
                            "note": (
                                "Audit flag only. No auto-trigger. "
                                "Notaire DeathDeclaration required before any action."
                            ),
                        },
                    )
                    flagged += 1
                    self.stdout.write(
                        f"  Flagged: {row['nom']} {row['prenoms']} "
                        f"† {date_deces} → vault {vault.id}"
                    )

            except Exception as exc:
                errors += 1
                self.stderr.write(f"  Error on row {processed}: {exc}")
                if errors > 100:
                    raise CommandError("Too many row errors — aborting.")

        self.stdout.write(
            self.style.SUCCESS(
                f"\nDone. Processed: {processed} rows | "
                f"Skipped (too short/malformed): {skipped_short} | "
                f"Owner matches found: {matched} | "
                f"Flagged: {flagged} new records | "
                f"Errors: {errors}"
            )
        )
        if flagged > 0 and not dry_run:
            self.stdout.write(
                self.style.WARNING(
                    f"\n{flagged} vault(s) have an INSEE match.\n"
                    "These are AUDIT FLAGS ONLY — no transmission has been triggered.\n"
                    "Notaire DeathDeclaration is required before any action."
                )
            )
