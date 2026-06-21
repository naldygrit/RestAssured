"""
La Poste LReL (Lettre Recommandée en Ligne) service layer.

LReL = digital submission, physical delivery via La Poste.
Recipients do not need eIDAS infrastructure — correct for banks, insurers,
telecoms, utilities. Not to be confused with LRE (fully electronic, eIDAS
required on both sides).

Auth: X-Okapi-Key header on developer.laposte.fr (Okapi platform).
Sandbox: LA_POSTE_SANDBOX=true routes to the sandbox endpoint.
Mock:   When LA_POSTE_API_KEY is not set, returns a MOCK- tracking ID and
        logs the intent without making any HTTP call.

Source: La Poste Okapi developer portal — docs updated 28/02/2026.
        https://developer.laposte.fr
"""

import logging
import uuid as _uuid

import requests
from django.conf import settings
from django.utils import timezone

from core.models import AuditLog, ClosureLetter
from core.utils.jurisdiction import is_jurisdiction_active

logger = logging.getLogger(__name__)

_LREL_PROD_URL = "https://api.laposte.fr/lrel/v1/courriers"
_LREL_SANDBOX_URL = "https://api.laposte.fr/lrel/v1/courriers"  # Okapi sandbox uses the same path; the key determines routing

_LREL_SANDBOX_FLAG = getattr(settings, "LA_POSTE_SANDBOX", False)
_LREL_URL = _LREL_SANDBOX_URL if _LREL_SANDBOX_FLAG else _LREL_PROD_URL


def dispatch_lrel(letter: ClosureLetter, actor=None) -> str | None:
    """
    Dispatch a ClosureLetter via La Poste LReL.

    Returns the lrel_tracking_id string on success, None on failure.

    On success: updates letter.lrel_tracking_id, sets status DISPATCHED,
                sets dispatched_at, saves, creates AuditLog entry.
    On failure: sets status FAILED, logs error, does NOT raise — caller
                decides retry logic.

    actor: the authenticated user who authorized this dispatch (fix #13). Recorded
           on the CLOSURE_LETTER_DISPATCHED AuditLog so there is an immutable record
           of WHO sent legally-binding registered mail. None for system-initiated
           dispatch (e.g. management commands).

    Mock mode: when LA_POSTE_API_KEY is absent, returns a MOCK-{uuid}
               tracking ID without making any HTTP call.

    France-only: La Poste LReL is a France-specific integration.
    """
    # La Poste LReL is France-only — guard makes the jurisdiction specificity explicit.
    if not is_jurisdiction_active("fr"):
        raise NotImplementedError(
            "La Poste LReL is France-only. Jurisdiction fr is not active."
        )

    api_key: str | None = getattr(settings, "LA_POSTE_API_KEY", None)

    if not api_key:
        tracking_id = f"MOCK-{_uuid.uuid4()}"
        logger.info(
            "LaPoste mock dispatch — letter %s → %s (%s). "
            "Set LA_POSTE_API_KEY to enable real dispatch.",
            letter.id,
            letter.recipient_name,
            tracking_id,
        )
        letter.lrel_tracking_id = tracking_id
        letter.status = ClosureLetter.Status.DISPATCHED
        letter.dispatched_at = timezone.now()
        letter.save(update_fields=["lrel_tracking_id", "status", "dispatched_at", "updated_at"])
        AuditLog.objects.create(
            vault=letter.vault,
            actor=actor,
            action=AuditLog.Action.CLOSURE_LETTER_DISPATCHED,
            metadata={
                "letter_id": str(letter.id),
                "recipient_name": letter.recipient_name,
                "recipient_type": letter.recipient_type,
                "tracking_id": tracking_id,
                "mock": True,
            },
        )
        return tracking_id

    payload = {
        "destinataire": {
            "nom": letter.recipient_name,
        },
        "objet": f"Notification de décès — Coffre RestAssured",
        "typeEnvoi": "LREL",
    }
    headers = {
        "X-Okapi-Key": api_key,
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    try:
        resp = requests.post(
            _LREL_URL,
            json=payload,
            headers=headers,
            timeout=15,
        )
        resp.raise_for_status()
        data = resp.json()
        tracking_id = data.get("identifiantSuivi") or data.get("trackingId") or data.get("id")
        if not tracking_id:
            raise ValueError(f"La Poste response missing tracking ID: {data}")

        letter.lrel_tracking_id = str(tracking_id)
        letter.status = ClosureLetter.Status.DISPATCHED
        letter.dispatched_at = timezone.now()
        letter.save(update_fields=["lrel_tracking_id", "status", "dispatched_at", "updated_at"])
        AuditLog.objects.create(
            vault=letter.vault,
            actor=actor,
            action=AuditLog.Action.CLOSURE_LETTER_DISPATCHED,
            metadata={
                "letter_id": str(letter.id),
                "recipient_name": letter.recipient_name,
                "recipient_type": letter.recipient_type,
                "tracking_id": str(tracking_id),
                "mock": False,
                "sandbox": bool(_LREL_SANDBOX_FLAG),
            },
        )
        logger.info(
            "LaPoste LReL dispatched — letter %s tracking %s",
            letter.id,
            tracking_id,
        )
        return str(tracking_id)

    except Exception as exc:
        logger.error(
            "LaPoste LReL dispatch failed — letter %s recipient %s: %s",
            letter.id,
            letter.recipient_name,
            exc,
        )
        letter.status = ClosureLetter.Status.FAILED
        letter.save(update_fields=["status", "updated_at"])
        return None
