"""
Focused tests for the three security fixes in core/.

Run: python manage.py test core
"""

from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from core.admin_invite import create_and_send_invite
from core.models import AdminInvitation

User = get_user_model()


class CookieAuthTest(TestCase):
    """
    Fix 1 — Cookie auth: POST /api/v1/auth/token/ must return the access token
    in the body, move the refresh token to an HttpOnly cookie, and strip it from
    the body entirely. Storing the refresh token in JS-readable JSON body was the
    security gap; this test pins the corrected contract.
    """

    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="alice@restassured.fr",
            email="alice@restassured.fr",
            password="securepassword123",
        )
        self.url = reverse("token-obtain")

    # SimpleJWT authenticates with 'username' (the field on Django's User model).
    # On this project, username == email — we set them identically at create time.
    _CREDS = {"username": "alice@restassured.fr", "password": "securepassword123"}

    def test_access_token_in_body(self):
        resp = self.client.post(self.url, self._CREDS, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("access", resp.data)

    def test_refresh_token_not_in_body(self):
        resp = self.client.post(self.url, self._CREDS, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertNotIn("refresh", resp.data)

    def test_refresh_token_set_as_httponly_cookie(self):
        resp = self.client.post(self.url, self._CREDS, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("refresh_token", resp.cookies)
        cookie = resp.cookies["refresh_token"]
        self.assertTrue(cookie["httponly"], "refresh_token cookie must be HttpOnly")


class InviteHijackTest(TestCase):
    """
    Fix 2 — Invite hijack: if a User already exists for the invited email, the
    set-password view must refuse (HTTP 400) rather than silently overwriting the
    existing account's password and escalating it to is_staff. A FAMILY_USER could
    otherwise be turned into an admin by an attacker who intercepts an invite token.
    """

    def setUp(self):
        self.client = APIClient()
        # Pre-existing account (e.g. a family user who happens to share the email)
        User.objects.create_user(
            username="bob@restassured.fr",
            email="bob@restassured.fr",
            password="existingpassword!1",
        )
        with patch("core.admin_invite.send_invite_email"):
            self.invitation = create_and_send_invite("bob@restassured.fr")

    def test_returns_400_when_user_already_exists(self):
        url = "/api/admin/set-password/"
        resp = self.client.post(
            url,
            {
                "token": str(self.invitation.token),
                "password": "newAdminPassword1!",
                "password2": "newAdminPassword1!",
            },
        )
        self.assertEqual(resp.status_code, 400)

    def test_existing_password_unchanged(self):
        url = "/api/admin/set-password/"
        self.client.post(
            url,
            {
                "token": str(self.invitation.token),
                "password": "newAdminPassword1!",
                "password2": "newAdminPassword1!",
            },
        )
        user = User.objects.get(email="bob@restassured.fr")
        # Original password must still authenticate
        self.assertTrue(user.check_password("existingpassword!1"))


class InviteExpiryResetTest(TestCase):
    """
    Fix 3 — Invite expiry reset: calling create_and_send_invite() a second time
    for the same email must reset created_at to now. Without this fix, a resent
    invite would use the original timestamp and could already be within hours of
    expiry (or already expired) before the recipient opens it.
    """

    def setUp(self):
        with patch("core.admin_invite.send_invite_email"):
            # First invite — simulate it being 48 hours old
            self.original_invite = create_and_send_invite("carol@restassured.fr")

        # Wind the clock back so the first invite looks old
        AdminInvitation.objects.filter(email="carol@restassured.fr").update(
            created_at=timezone.now() - timedelta(hours=48)
        )

    def test_resend_resets_created_at(self):
        before = timezone.now()
        with patch("core.admin_invite.send_invite_email"):
            refreshed = create_and_send_invite("carol@restassured.fr")
        after = timezone.now()

        self.assertGreaterEqual(
            refreshed.created_at, before - timedelta(seconds=1),
            "created_at should be reset to approximately now on resend",
        )
        self.assertLessEqual(
            refreshed.created_at, after + timedelta(seconds=1),
            "created_at should be reset to approximately now on resend",
        )

    def test_resend_produces_new_token(self):
        original_token = self.original_invite.token
        with patch("core.admin_invite.send_invite_email"):
            refreshed = create_and_send_invite("carol@restassured.fr")
        self.assertNotEqual(refreshed.token, original_token)

    def test_resend_clears_used_flag(self):
        # Mark the original invite as used (e.g. someone set a password then was removed)
        AdminInvitation.objects.filter(email="carol@restassured.fr").update(used=True)
        with patch("core.admin_invite.send_invite_email"):
            refreshed = create_and_send_invite("carol@restassured.fr")
        self.assertFalse(refreshed.used)
