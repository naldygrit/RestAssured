"""
Core tests — security fixes (Sessions 1-5) and vault endpoint (Session 7).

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
from core.models import AdminInvitation, AuditLog, Beneficiary, UserProfile, Vault, VaultOwnership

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


class VaultCreateTest(TestCase):
    """
    Session 7 — POST /api/v1/vaults/ endpoint.

    Covers: 201 response, Vault created, primary VaultOwnership created,
    AuditLog entry created, beneficiaries cascade, security controls.
    """

    URL = "/api/v1/vaults/"

    def _make_family_user(self, email: str, password: str = "pass1234!"):
        user = User.objects.create_user(
            username=email,
            email=email,
            password=password,
        )
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER)
        return user

    def _auth_client(self, user) -> APIClient:
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def test_returns_201_with_vault_id(self):
        user = self._make_family_user("eve@restassured.fr")
        resp = self._auth_client(user).post(
            self.URL, {"vault_type": "solo"}, format="json"
        )
        self.assertEqual(resp.status_code, 201)
        self.assertIn("id", resp.data)
        self.assertEqual(resp.data["vault_type"], "solo")

    def test_vault_record_created(self):
        user = self._make_family_user("frank@restassured.fr")
        self._auth_client(user).post(self.URL, {"vault_type": "a_deux"}, format="json")
        self.assertTrue(Vault.objects.filter(owner=user, vault_type="a_deux").exists())

    def test_primary_vault_ownership_created(self):
        user = self._make_family_user("grace@restassured.fr")
        self._auth_client(user).post(self.URL, {"vault_type": "solo"}, format="json")
        vault = Vault.objects.get(owner=user)
        self.assertTrue(
            VaultOwnership.objects.filter(
                vault=vault, user=user, role=VaultOwnership.Role.PRIMARY_OWNER
            ).exists()
        )

    def test_audit_log_created(self):
        user = self._make_family_user("hana@restassured.fr")
        self._auth_client(user).post(self.URL, {"vault_type": "solo"}, format="json")
        vault = Vault.objects.get(owner=user)
        self.assertTrue(
            AuditLog.objects.filter(
                vault=vault, actor=user, action=AuditLog.Action.VAULT_CREATED
            ).exists()
        )

    def test_beneficiaries_created(self):
        user = self._make_family_user("ivan@restassured.fr")
        payload = {
            "vault_type": "solo",
            "beneficiaries": [
                {"name": "Marie Dupont", "email": "marie@ex.fr", "beneficiary_type": "heir"},
                {"name": "Pierre Martin", "beneficiary_type": "universal_legatee"},
            ],
        }
        self._auth_client(user).post(self.URL, payload, format="json")
        vault = Vault.objects.get(owner=user)
        self.assertEqual(vault.beneficiaries.count(), 2)
        names = list(vault.beneficiaries.values_list("name", flat=True))
        self.assertIn("Marie Dupont", names)

    def test_owner_is_always_request_user(self):
        user = self._make_family_user("julia@restassured.fr")
        other = self._make_family_user("other@restassured.fr")
        # Even if someone injects owner in the body, the API ignores it
        self._auth_client(user).post(
            self.URL,
            {"vault_type": "solo", "owner": other.pk},
            format="json",
        )
        self.assertFalse(Vault.objects.filter(owner=other).exists())
        self.assertTrue(Vault.objects.filter(owner=user).exists())

    def test_rejects_mjpm_vault_type(self):
        user = self._make_family_user("kim@restassured.fr")
        resp = self._auth_client(user).post(
            self.URL, {"vault_type": "gardien_mjpm"}, format="json"
        )
        self.assertEqual(resp.status_code, 400)

    def test_requires_authentication(self):
        resp = APIClient().post(self.URL, {"vault_type": "solo"}, format="json")
        self.assertEqual(resp.status_code, 401)

    def test_requires_family_user_role(self):
        user = User.objects.create_user(
            username="notaire@restassured.fr",
            email="notaire@restassured.fr",
            password="pass1234!",
        )
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        resp = self._auth_client(user).post(
            self.URL, {"vault_type": "solo"}, format="json"
        )
        self.assertEqual(resp.status_code, 403)
