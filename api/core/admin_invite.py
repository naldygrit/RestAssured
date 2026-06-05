"""
Admin invite helpers.

Sends a one-time password-set link via Resend when a new admin is invited.
Requires RESEND_API_KEY in the environment and the sender domain verified.
"""

import os

from django.conf import settings
from django.contrib.auth import get_user_model
from django.utils import timezone

from core.models import AdminInvitation

User = get_user_model()


def send_invite_email(invitation: AdminInvitation, base_url: str | None = None) -> None:
    """Send the invite email via Resend. Falls back to console output in DEBUG."""
    if base_url is None:
        base_url = getattr(settings, "SITE_URL", "http://localhost:8000")

    set_password_url = f"{base_url}/api/admin/set-password/?token={invitation.token}"

    subject = "Invitation RestAssured Admin"
    body = (
        f"Bonjour,\n\n"
        f"Vous avez été invité(e) à accéder au tableau de bord administrateur RestAssured.\n\n"
        f"Cliquez sur le lien ci-dessous pour définir votre mot de passe :\n"
        f"{set_password_url}\n\n"
        f"Ce lien est valable 72 heures.\n\n"
        f"Si vous n'attendiez pas cet e-mail, ignorez ce message.\n\n"
        f"SAS RestAssured"
    )

    api_key = os.environ.get("RESEND_API_KEY")
    if not api_key:
        # Development fallback — print to console
        print(f"\n[AdminInvite] Would send to {invitation.email}:\n{body}\n")
        return

    try:
        import resend  # type: ignore[import-untyped]
        resend.api_key = api_key
        resend.Emails.send({
            "from": "RestAssured <noreply@restassured.fr>",
            "to": [invitation.email],
            "subject": subject,
            "text": body,
        })
    except Exception as exc:
        # Log but don't crash — admin should see the token in the admin panel
        import logging
        logging.getLogger(__name__).error("Resend email failed: %s", exc)


def create_and_send_invite(email: str, base_url: str | None = None) -> AdminInvitation:
    """
    Create or refresh an AdminInvitation for the given email and send the link.
    If an invite already exists for this email, resets the token and expiry.
    """
    invitation, _ = AdminInvitation.objects.get_or_create(email=email)
    # Refresh token and expiry on resend. created_at uses auto_now_add, so it is
    # only set on INSERT — we must reassign it here or a refreshed invite keeps
    # the original 72h window and is born expired.
    import uuid
    invitation.token = uuid.uuid4()
    invitation.used = False
    invitation.created_at = timezone.now()
    invitation.save(update_fields=["token", "used", "created_at"])
    send_invite_email(invitation, base_url)
    return invitation
