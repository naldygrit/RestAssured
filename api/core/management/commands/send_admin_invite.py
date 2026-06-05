"""
Management command: send_admin_invite <email>

CLI fallback for the admin invite flow. Creates (or refreshes) an
AdminInvitation and sends the password-set link via Resend. Mirrors the
Django admin action "Envoyer une invitation admin par e-mail".

This is the explicit, traceable invite path — deliberately NOT a post_save
signal on UserProfile (sending email from a signal is a recognised Django
anti-pattern, and would feedback-loop with invite_views creating an
ADMIN_STAFF profile on completion).

Usage:
  python manage.py send_admin_invite alice@example.com
  python manage.py send_admin_invite alice@example.com --base-url https://api.restassured.fr
"""

from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_email

from core.admin_invite import create_and_send_invite


class Command(BaseCommand):
    help = "Create and send an admin invitation (password-set link) to an email address."

    def add_arguments(self, parser):
        parser.add_argument("email", help="Email address to invite as admin staff.")
        parser.add_argument(
            "--base-url",
            dest="base_url",
            default=None,
            help="Base URL for the invite link (defaults to settings.SITE_URL).",
        )

    def handle(self, *args, **options):
        email = options["email"].strip().lower()
        try:
            validate_email(email)
        except ValidationError:
            raise CommandError(f"'{email}' is not a valid email address.")

        invitation = create_and_send_invite(email, options["base_url"])
        self.stdout.write(
            self.style.SUCCESS(
                f"Invitation sent to {email} (token {invitation.token}, valid 72h)."
            )
        )
