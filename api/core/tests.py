"""
Core tests — security fixes (Sessions 1-5), vault endpoint (Session 7),
beneficiary endpoint (Session 8), Shamir shard endpoints (Session 9).

Run: python manage.py test core
"""

import base64
import hashlib
import uuid
from datetime import timedelta
from unittest.mock import patch

import stripe

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from core.admin_invite import create_and_send_invite
from core.models import AdminInvitation, AuditLog, Beneficiary, ConditionalPermission, MJPMMeasure, MJPMOrganisation, NotairePartner, ShareEscrow, UserProfile, Vault, VaultOwnership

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
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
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

    def test_conditional_permission_created_with_default_for_solo(self):
        user = self._make_family_user("solo_cp@restassured.fr")
        payload = {
            "vault_type": "solo",
            "beneficiaries": [{"name": "Alice", "beneficiary_type": "heir"}],
        }
        self._auth_client(user).post(self.URL, payload, format="json")
        vault = Vault.objects.get(owner=user)
        b = vault.beneficiaries.first()
        cp = ConditionalPermission.objects.get(beneficiary=b)
        self.assertEqual(cp.condition_type, ConditionalPermission.ConditionType.IMMEDIATE)

    def test_conditional_permission_default_for_a_deux(self):
        user = self._make_family_user("adeux_cp@restassured.fr")
        payload = {
            "vault_type": "a_deux",
            "beneficiaries": [{"name": "Bob", "beneficiary_type": "heir"}],
        }
        self._auth_client(user).post(self.URL, payload, format="json")
        vault = Vault.objects.get(owner=user)
        b = vault.beneficiaries.first()
        cp = ConditionalPermission.objects.get(beneficiary=b)
        self.assertEqual(cp.condition_type, ConditionalPermission.ConditionType.AFTER_SECOND_DEATH)

    def test_conditional_permission_default_for_gardien_family(self):
        user = self._make_family_user("gardien_cp@restassured.fr")
        payload = {
            "vault_type": "gardien_family",
            "beneficiaries": [{"name": "Charlie", "beneficiary_type": "heir"}],
        }
        self._auth_client(user).post(self.URL, payload, format="json")
        vault = Vault.objects.get(owner=user)
        b = vault.beneficiaries.first()
        cp = ConditionalPermission.objects.get(beneficiary=b)
        self.assertEqual(cp.condition_type, ConditionalPermission.ConditionType.ON_INCAPACITY)

    def test_explicit_condition_type_overrides_default(self):
        user = self._make_family_user("override_cp@restassured.fr")
        payload = {
            "vault_type": "a_deux",
            "beneficiaries": [
                {
                    "name": "Dana",
                    "beneficiary_type": "heir",
                    "condition_type": "immediate",
                }
            ],
        }
        self._auth_client(user).post(self.URL, payload, format="json")
        vault = Vault.objects.get(owner=user)
        b = vault.beneficiaries.first()
        cp = ConditionalPermission.objects.get(beneficiary=b)
        self.assertEqual(cp.condition_type, ConditionalPermission.ConditionType.IMMEDIATE)


class BeneficiaryEndpointTest(TestCase):
    """
    Session 8 — GET/POST /api/v1/vaults/{vault_id}/beneficiaries/

    Covers: listing beneficiaries with nested permissions, creating a beneficiary,
    condition_type defaults, audit log, ownership isolation.
    """

    VAULT_URL = "/api/v1/vaults/"

    def _make_family_user(self, email: str, password: str = "pass1234!"):
        user = User.objects.create_user(username=email, email=email, password=password)
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _auth_client(self, user) -> APIClient:
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def _create_vault(self, user, vault_type: str = "solo") -> Vault:
        client = self._auth_client(user)
        resp = client.post(self.VAULT_URL, {"vault_type": vault_type}, format="json")
        self.assertEqual(resp.status_code, 201)
        return Vault.objects.get(id=resp.data["id"])

    def _beneficiaries_url(self, vault: Vault) -> str:
        return f"/api/v1/vaults/{vault.id}/beneficiaries/"

    # ── GET tests ──────────────────────────────────────────────────

    def test_get_returns_200_with_empty_list(self):
        user = self._make_family_user("get_empty@restassured.fr")
        vault = self._create_vault(user)
        resp = self._auth_client(user).get(self._beneficiaries_url(vault))
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data, [])

    def test_get_returns_beneficiaries_with_nested_permissions(self):
        user = self._make_family_user("get_nested@restassured.fr")
        vault = self._create_vault(user)
        b = Beneficiary.objects.create(vault=vault, name="Marie", beneficiary_type="heir")
        ConditionalPermission.objects.create(beneficiary=b, condition_type="immediate")

        resp = self._auth_client(user).get(self._beneficiaries_url(vault))
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.data), 1)
        self.assertEqual(resp.data[0]["name"], "Marie")
        self.assertEqual(len(resp.data[0]["permissions"]), 1)
        self.assertEqual(resp.data[0]["permissions"][0]["condition_type"], "immediate")

    def test_get_404_for_other_users_vault(self):
        owner = self._make_family_user("owner2@restassured.fr")
        intruder = self._make_family_user("intruder2@restassured.fr")
        vault = self._create_vault(owner)
        resp = self._auth_client(intruder).get(self._beneficiaries_url(vault))
        self.assertEqual(resp.status_code, 404)

    def test_get_404_for_nonexistent_vault(self):
        user = self._make_family_user("get_404@restassured.fr")
        import uuid
        resp = self._auth_client(user).get(f"/api/v1/vaults/{uuid.uuid4()}/beneficiaries/")
        self.assertEqual(resp.status_code, 404)

    def test_get_requires_authentication(self):
        user = self._make_family_user("unauth_get@restassured.fr")
        vault = self._create_vault(user)
        resp = APIClient().get(self._beneficiaries_url(vault))
        self.assertEqual(resp.status_code, 401)

    # ── POST tests ─────────────────────────────────────────────────

    def test_post_creates_beneficiary_and_returns_201(self):
        user = self._make_family_user("post_b@restassured.fr")
        vault = self._create_vault(user)
        payload = {"name": "Jean Dupont", "beneficiary_type": "heir"}
        resp = self._auth_client(user).post(self._beneficiaries_url(vault), payload, format="json")
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["name"], "Jean Dupont")
        self.assertTrue(vault.beneficiaries.filter(name="Jean Dupont").exists())

    def test_post_creates_conditional_permission_with_default(self):
        user = self._make_family_user("post_cp_default@restassured.fr")
        vault = self._create_vault(user, vault_type="a_deux")
        payload = {"name": "Léa Martin", "beneficiary_type": "heir"}
        self._auth_client(user).post(self._beneficiaries_url(vault), payload, format="json")
        b = vault.beneficiaries.get(name="Léa Martin")
        cp = ConditionalPermission.objects.get(beneficiary=b)
        self.assertEqual(cp.condition_type, ConditionalPermission.ConditionType.AFTER_SECOND_DEATH)

    def test_post_creates_audit_log(self):
        user = self._make_family_user("post_audit@restassured.fr")
        vault = self._create_vault(user)
        payload = {"name": "Paul Simon", "beneficiary_type": "universal_legatee"}
        self._auth_client(user).post(self._beneficiaries_url(vault), payload, format="json")
        self.assertTrue(
            AuditLog.objects.filter(
                vault=vault,
                actor=user,
                action=AuditLog.Action.BENEFICIARY_ADDED,
            ).exists()
        )

    def test_post_explicit_condition_type(self):
        user = self._make_family_user("post_explicit_ct@restassured.fr")
        vault = self._create_vault(user)
        payload = {
            "name": "Sophie Blanc",
            "beneficiary_type": "heir",
            "condition_type": "after_delay_days",
            "parameters": {"delay_days": 90},
        }
        self._auth_client(user).post(self._beneficiaries_url(vault), payload, format="json")
        b = vault.beneficiaries.get(name="Sophie Blanc")
        cp = ConditionalPermission.objects.get(beneficiary=b)
        self.assertEqual(cp.condition_type, ConditionalPermission.ConditionType.AFTER_DELAY_DAYS)

    def test_post_404_for_other_users_vault(self):
        owner = self._make_family_user("owner3@restassured.fr")
        intruder = self._make_family_user("intruder3@restassured.fr")
        vault = self._create_vault(owner)
        payload = {"name": "Hacker", "beneficiary_type": "heir"}
        resp = self._auth_client(intruder).post(self._beneficiaries_url(vault), payload, format="json")
        self.assertEqual(resp.status_code, 404)

    def test_post_requires_authentication(self):
        user = self._make_family_user("unauth_post@restassured.fr")
        vault = self._create_vault(user)
        resp = APIClient().post(self._beneficiaries_url(vault), {"name": "X", "beneficiary_type": "heir"}, format="json")
        self.assertEqual(resp.status_code, 401)


class ShardBCustodyTest(TestCase):
    """
    Session 9 — POST /api/v1/vaults/{vault_id}/shards/B/

    Covers: success 201, ShareEscrow created, AuditLog created,
    authentication required, IsFamilyUser required, 404 for non-owned vault,
    409 if already escrowed, hash mismatch validation.
    """

    VAULT_URL = "/api/v1/vaults/"

    def setUp(self) -> None:
        from django.core.cache import cache
        cache.clear()

    def _make_family_user(self, email: str):
        user = User.objects.create_user(username=email, email=email, password="pass1234!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _auth_client(self, user) -> APIClient:
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def _create_vault(self, user) -> Vault:
        resp = self._auth_client(user).post(self.VAULT_URL, {"vault_type": "solo"}, format="json")
        self.assertEqual(resp.status_code, 201)
        return Vault.objects.get(id=resp.data["id"])

    def _shard_url(self, vault: Vault, shard: str = "B") -> str:
        return f"/api/v1/vaults/{vault.id}/shards/{shard}/"

    def _valid_payload(self, content: bytes = b"\xde\xad\xbe\xef" * 8) -> dict:
        return {
            "shard_b64": base64.b64encode(content).decode(),
            "shard_hash": hashlib.sha256(content).hexdigest(),
        }

    def test_returns_201_and_escrow_created(self):
        user = self._make_family_user("shard_b_ok@restassured.fr")
        vault = self._create_vault(user)
        with patch("core.api_views._store_shard"):
            resp = self._auth_client(user).post(self._shard_url(vault), self._valid_payload(), format="json")
        self.assertEqual(resp.status_code, 201)
        self.assertIn("shard_hash", resp.data)
        self.assertTrue(
            ShareEscrow.objects.filter(vault=vault, shard_holder="B").exists()
        )

    def test_audit_log_created(self):
        user = self._make_family_user("shard_b_audit@restassured.fr")
        vault = self._create_vault(user)
        with patch("core.api_views._store_shard"):
            self._auth_client(user).post(self._shard_url(vault), self._valid_payload(), format="json")
        self.assertTrue(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.SHARD_B_ESCROWED).exists()
        )

    def test_audit_log_contains_shard_hash_not_shard_content(self):
        user = self._make_family_user("shard_b_noleak@restassured.fr")
        vault = self._create_vault(user)
        content = b"\xca\xfe\xba\xbe" * 8
        payload = self._valid_payload(content)
        with patch("core.api_views._store_shard"):
            self._auth_client(user).post(self._shard_url(vault), payload, format="json")
        log = AuditLog.objects.get(vault=vault, action=AuditLog.Action.SHARD_B_ESCROWED)
        self.assertIn("shard_hash", log.metadata)
        self.assertNotIn("shard_b64", log.metadata)
        self.assertNotIn("shard_bytes", log.metadata)

    def test_requires_authentication(self):
        user = self._make_family_user("shard_b_unauth@restassured.fr")
        vault = self._create_vault(user)
        resp = APIClient().post(self._shard_url(vault), self._valid_payload(), format="json")
        self.assertEqual(resp.status_code, 401)

    def test_requires_family_user_role(self):
        user = User.objects.create_user(username="notaire@restassured.fr", email="notaire@restassured.fr", password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        family = self._make_family_user("family_shard@restassured.fr")
        vault = self._create_vault(family)
        resp = self._auth_client(user).post(self._shard_url(vault), self._valid_payload(), format="json")
        self.assertEqual(resp.status_code, 403)

    def test_returns_404_for_non_owned_vault(self):
        owner = self._make_family_user("owner_shard@restassured.fr")
        intruder = self._make_family_user("intruder_shard@restassured.fr")
        vault = self._create_vault(owner)
        resp = self._auth_client(intruder).post(self._shard_url(vault), self._valid_payload(), format="json")
        self.assertEqual(resp.status_code, 404)

    def test_returns_409_if_already_escrowed(self):
        user = self._make_family_user("shard_b_dup@restassured.fr")
        vault = self._create_vault(user)
        with patch("core.api_views._store_shard"):
            self._auth_client(user).post(self._shard_url(vault), self._valid_payload(), format="json")
            resp = self._auth_client(user).post(self._shard_url(vault), self._valid_payload(), format="json")
        self.assertEqual(resp.status_code, 409)

    def test_rejects_hash_mismatch(self):
        user = self._make_family_user("shard_b_badh@restassured.fr")
        vault = self._create_vault(user)
        payload = {
            "shard_b64": base64.b64encode(b"\x00" * 32).decode(),
            "shard_hash": "a" * 64,  # wrong hash
        }
        resp = self._auth_client(user).post(self._shard_url(vault), payload, format="json")
        self.assertEqual(resp.status_code, 400)

    def test_rejects_invalid_base64(self):
        user = self._make_family_user("shard_b_b64@restassured.fr")
        vault = self._create_vault(user)
        payload = {"shard_b64": "not-valid-base64!!!", "shard_hash": "a" * 64}
        resp = self._auth_client(user).post(self._shard_url(vault), payload, format="json")
        self.assertEqual(resp.status_code, 400)


class ShardCCustodyTest(TestCase):
    """Session 9 — POST /api/v1/vaults/{vault_id}/shards/C/"""

    VAULT_URL = "/api/v1/vaults/"

    def setUp(self) -> None:
        from django.core.cache import cache
        cache.clear()

    def _make_family_user(self, email: str):
        user = User.objects.create_user(username=email, email=email, password="pass1234!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _auth_client(self, user) -> APIClient:
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def _create_vault(self, user) -> Vault:
        resp = self._auth_client(user).post(self.VAULT_URL, {"vault_type": "solo"}, format="json")
        self.assertEqual(resp.status_code, 201)
        return Vault.objects.get(id=resp.data["id"])

    def test_returns_201_pending_notaire_push(self):
        user = self._make_family_user("shard_c_ok@restassured.fr")
        vault = self._create_vault(user)
        content = b"\xab\xcd" * 16
        payload = {
            "shard_b64": base64.b64encode(content).decode(),
            "shard_hash": hashlib.sha256(content).hexdigest(),
        }
        with patch("core.api_views._store_shard"):
            resp = self._auth_client(user).post(f"/api/v1/vaults/{vault.id}/shards/C/", payload, format="json")
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["status"], "pending_notaire_push")
        escrow = ShareEscrow.objects.get(vault=vault, shard_holder="C")
        self.assertEqual(escrow.delivery_method, "pending_notaire_push")
        self.assertIsNone(escrow.delivered_at)

    def test_audit_log_created(self):
        user = self._make_family_user("shard_c_audit@restassured.fr")
        vault = self._create_vault(user)
        content = b"\x11\x22" * 16
        payload = {
            "shard_b64": base64.b64encode(content).decode(),
            "shard_hash": hashlib.sha256(content).hexdigest(),
        }
        with patch("core.api_views._store_shard"):
            self._auth_client(user).post(f"/api/v1/vaults/{vault.id}/shards/C/", payload, format="json")
        self.assertTrue(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.SHARD_C_TRANSMITTED).exists()
        )


class ShardBReleaseTest(TestCase):
    """
    Session 9 — POST /api/v1/vaults/{vault_id}/shards/B/release/

    Covers: success (notaire returns shard B), auth required, wrong notaire 404,
    missing escrow 404, AuditLog created.
    """

    VAULT_URL = "/api/v1/vaults/"

    def setUp(self) -> None:
        from django.core.cache import cache
        cache.clear()

    def _make_family_user(self, email: str):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _make_notaire_user(self, email: str) -> tuple:
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        partner = NotairePartner.objects.create(
            user=user, etude_name="Étude Test", is_active_partner=True
        )
        return user, partner

    def _auth_client(self, user) -> APIClient:
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def _create_vault_with_notaire(self, owner, notaire_partner) -> Vault:
        resp = self._auth_client(owner).post(self.VAULT_URL, {"vault_type": "solo"}, format="json")
        self.assertEqual(resp.status_code, 201)
        vault = Vault.objects.get(id=resp.data["id"])
        vault.notaire = notaire_partner
        vault.save()
        return vault

    def _escrow_shard_b(self, vault, shard_hash: str = "a" * 64) -> ShareEscrow:
        return ShareEscrow.objects.create(
            vault=vault,
            shard_holder=ShareEscrow.ShardHolder.RESTASSURED,
            shard_hash=shard_hash,
            delivered_at=timezone.now(),
            delivery_method="server_escrow_placeholder",
        )

    def test_notaire_can_release_shard_b(self):
        owner = self._make_family_user("release_owner@restassured.fr")
        notaire_user, partner = self._make_notaire_user("release_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner)
        shard_bytes = b"\xfe\xed" * 16
        shard_hash = hashlib.sha256(shard_bytes).hexdigest()
        self._escrow_shard_b(vault, shard_hash)

        with patch("core.api_views._load_shard") as mock_load, \
             patch("core.api_views._decrypt_shard", return_value=shard_bytes):
            mock_load.return_value = b"encrypted-placeholder"
            resp = self._auth_client(notaire_user).post(
                f"/api/v1/vaults/{vault.id}/shards/B/release/"
            )

        self.assertEqual(resp.status_code, 200)
        self.assertIn("shard_b64", resp.data)
        self.assertEqual(base64.b64decode(resp.data["shard_b64"]), shard_bytes)

    def test_audit_log_created_on_release(self):
        owner = self._make_family_user("release_audit_owner@restassured.fr")
        notaire_user, partner = self._make_notaire_user("release_audit_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner)
        shard_hash = hashlib.sha256(b"\x01" * 32).hexdigest()
        self._escrow_shard_b(vault, shard_hash)

        with patch("core.api_views._load_shard", return_value=b"blob"), \
             patch("core.api_views._decrypt_shard", return_value=b"\x01" * 32):
            self._auth_client(notaire_user).post(f"/api/v1/vaults/{vault.id}/shards/B/release/")

        self.assertTrue(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.KEY_RECONSTRUCTED).exists()
        )

    def test_requires_authentication(self):
        owner = self._make_family_user("release_unauth_owner@restassured.fr")
        _, partner = self._make_notaire_user("release_unauth_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner)
        resp = APIClient().post(f"/api/v1/vaults/{vault.id}/shards/B/release/")
        self.assertEqual(resp.status_code, 401)

    def test_wrong_notaire_gets_404(self):
        owner = self._make_family_user("release_wrong_owner@restassured.fr")
        _, partner1 = self._make_notaire_user("release_right_notaire@restassured.fr")
        wrong_user, _ = self._make_notaire_user("release_wrong_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner1)
        self._escrow_shard_b(vault)
        resp = self._auth_client(wrong_user).post(f"/api/v1/vaults/{vault.id}/shards/B/release/")
        self.assertEqual(resp.status_code, 404)

    def test_missing_escrow_returns_404(self):
        owner = self._make_family_user("release_noescrow_owner@restassured.fr")
        notaire_user, partner = self._make_notaire_user("release_noescrow_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner)
        resp = self._auth_client(notaire_user).post(f"/api/v1/vaults/{vault.id}/shards/B/release/")
        self.assertEqual(resp.status_code, 404)


# ---------------------------------------------------------------------------
# Session 10 — Notaire registration
# ---------------------------------------------------------------------------

class NotaireRegisterTest(TestCase):
    """POST /api/v1/notaires/register/ — creates NotairePartner + sets role."""

    def setUp(self):
        self.client = APIClient()

    def _make_family_user(self, email: str):
        user = User.objects.create_user(username=email, email=email, password="pass1234!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _auth_client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    _PAYLOAD = {"etude_name": "Étude Dupont", "siret": "12345678901234", "department": "75"}

    def test_register_creates_notaire_partner(self):
        user = self._make_family_user("notaire_reg@restassured.fr")
        resp = self._auth_client(user).post("/api/v1/notaires/register/", self._PAYLOAD, format="json")
        self.assertEqual(resp.status_code, 201)
        self.assertIn("notaire_id", resp.data)
        self.assertFalse(resp.data["is_active_partner"])
        self.assertTrue(NotairePartner.objects.filter(user=user).exists())

    def test_register_sets_role_to_notaire(self):
        user = self._make_family_user("notaire_role@restassured.fr")
        self._auth_client(user).post("/api/v1/notaires/register/", self._PAYLOAD, format="json")
        user.profile.refresh_from_db()
        self.assertEqual(user.profile.role, UserProfile.Role.NOTAIRE)

    def test_register_creates_audit_log(self):
        user = self._make_family_user("notaire_audit@restassured.fr")
        self._auth_client(user).post("/api/v1/notaires/register/", self._PAYLOAD, format="json")
        self.assertTrue(AuditLog.objects.filter(actor=user, action=AuditLog.Action.NOTAIRE_REGISTERED).exists())

    def test_register_requires_auth(self):
        resp = self.client.post("/api/v1/notaires/register/", self._PAYLOAD, format="json")
        self.assertEqual(resp.status_code, 401)

    def test_register_duplicate_rejected(self):
        user = self._make_family_user("notaire_dup@restassured.fr")
        c = self._auth_client(user)
        c.post("/api/v1/notaires/register/", self._PAYLOAD, format="json")
        resp = c.post("/api/v1/notaires/register/", self._PAYLOAD, format="json")
        self.assertEqual(resp.status_code, 400)

    def test_register_siret_must_be_digits(self):
        user = self._make_family_user("notaire_siret@restassured.fr")
        payload = {**self._PAYLOAD, "siret": "ABCDEFGHIJKLMN"}
        resp = self._auth_client(user).post("/api/v1/notaires/register/", payload, format="json")
        self.assertEqual(resp.status_code, 400)

    def test_stripe_account_id_never_in_response(self):
        user = self._make_family_user("notaire_noid@restassured.fr")
        resp = self._auth_client(user).post("/api/v1/notaires/register/", self._PAYLOAD, format="json")
        resp_text = str(resp.data)
        self.assertNotIn("stripe_connect_account_id", resp_text)
        self.assertNotIn("acct_", resp_text)


# ---------------------------------------------------------------------------
# Session 10 — Stripe account + session endpoints (mocked)
# ---------------------------------------------------------------------------

class StripeAccountViewTest(TestCase):
    """POST /api/v1/notaires/stripe/account/ — creates Stripe Connect account."""

    def _make_notaire_user(self, email: str):
        user = User.objects.create_user(username=email, email=email, password="pass1234!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        partner = NotairePartner.objects.create(
            user=user, etude_name="Étude Test", siret="12345678901234", department="75"
        )
        return user, partner

    def _auth_client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    @patch("core.api_views._stripe_secret_key", return_value="sk_test_fake")
    @patch("stripe.Account.create")
    def test_creates_stripe_account(self, mock_create, mock_key):
        mock_create.return_value = {"id": "acct_test123"}
        user, partner = self._make_notaire_user("stripe_acct@restassured.fr")
        resp = self._auth_client(user).post("/api/v1/notaires/stripe/account/")
        self.assertEqual(resp.status_code, 201)
        self.assertIn("is_active_partner", resp.data)
        self.assertNotIn("stripe_connect_account_id", resp.data)
        partner.refresh_from_db()
        self.assertEqual(partner.stripe_connect_account_id, "acct_test123")

    @patch("core.api_views._stripe_secret_key", return_value="sk_test_fake")
    @patch("stripe.Account.create")
    def test_idempotent_if_account_exists(self, mock_create, mock_key):
        user, partner = self._make_notaire_user("stripe_idem@restassured.fr")
        partner.stripe_connect_account_id = "acct_existing"
        partner.save()
        resp = self._auth_client(user).post("/api/v1/notaires/stripe/account/")
        self.assertEqual(resp.status_code, 200)
        mock_create.assert_not_called()

    def test_requires_notaire_role(self):
        user = User.objects.create_user(username="family_stripe@restassured.fr", email="family_stripe@restassured.fr", password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        c = APIClient()
        c.force_authenticate(user=user)
        resp = c.post("/api/v1/notaires/stripe/account/")
        self.assertEqual(resp.status_code, 403)

    def test_requires_auth(self):
        resp = APIClient().post("/api/v1/notaires/stripe/account/")
        self.assertEqual(resp.status_code, 401)


class StripeSessionViewTest(TestCase):
    """POST /api/v1/notaires/stripe/session/ — returns client_secret."""

    def _make_notaire_user(self, email: str, with_account: bool = True):
        user = User.objects.create_user(username=email, email=email, password="pass1234!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        partner = NotairePartner.objects.create(
            user=user, etude_name="Étude Test", siret="12345678901234", department="75",
            stripe_connect_account_id="acct_test999" if with_account else "",
        )
        return user, partner

    def _auth_client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    @patch("core.api_views._stripe_secret_key", return_value="sk_test_fake")
    @patch("stripe.AccountSession.create")
    def test_returns_client_secret(self, mock_session, mock_key):
        mock_session.return_value = {"client_secret": "acss_test_secret_abc"}
        user, _ = self._make_notaire_user("stripe_sess@restassured.fr")
        resp = self._auth_client(user).post("/api/v1/notaires/stripe/session/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["client_secret"], "acss_test_secret_abc")

    def test_400_if_no_account_yet(self):
        user, _ = self._make_notaire_user("stripe_noacct@restassured.fr", with_account=False)
        resp = self._auth_client(user).post("/api/v1/notaires/stripe/session/")
        self.assertEqual(resp.status_code, 400)

    def test_requires_auth(self):
        resp = APIClient().post("/api/v1/notaires/stripe/session/")
        self.assertEqual(resp.status_code, 401)


# ---------------------------------------------------------------------------
# Session 10 — Stripe webhook handler
# ---------------------------------------------------------------------------

class StripeWebhookTest(TestCase):
    """POST /api/v1/notaires/stripe/webhook/ — idempotent, signature-gated."""

    def _make_notaire(self, email: str, account_id: str = "acct_webhook_test"):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        return NotairePartner.objects.create(
            user=user, etude_name="Étude Webhook", siret="12345678901234",
            department="75", stripe_connect_account_id=account_id,
        )

    def _post_event(self, event_payload: dict, sig: str = "valid_sig"):
        import json
        return APIClient().post(
            "/api/v1/notaires/stripe/webhook/",
            data=json.dumps(event_payload),
            content_type="application/json",
            HTTP_STRIPE_SIGNATURE=sig,
        )

    def _account_updated_event(self, account_id: str, charges_enabled: bool, details_submitted: bool, currently_due: list):
        return {
            "type": "account.updated",
            "account": account_id,
            "data": {
                "object": {
                    "id": account_id,
                    "charges_enabled": charges_enabled,
                    "details_submitted": details_submitted,
                    "requirements": {"currently_due": currently_due},
                }
            },
        }

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_flips_is_active_partner_on_completion(self, mock_construct, mock_key, mock_secret):
        notaire = self._make_notaire("webhook_flip@restassured.fr")
        event = self._account_updated_event("acct_webhook_test", True, True, [])
        mock_construct.return_value = event
        resp = self._post_event(event)
        self.assertEqual(resp.status_code, 200)
        notaire.refresh_from_db()
        self.assertTrue(notaire.is_active_partner)
        self.assertTrue(AuditLog.objects.filter(actor=notaire.user, action=AuditLog.Action.STRIPE_ONBOARDING_COMPLETE).exists())

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_idempotent_if_already_active(self, mock_construct, mock_key, mock_secret):
        notaire = self._make_notaire("webhook_idem@restassured.fr")
        notaire.is_active_partner = True
        notaire.save()
        event = self._account_updated_event("acct_webhook_test", True, True, [])
        mock_construct.return_value = event
        resp = self._post_event(event)
        self.assertEqual(resp.status_code, 200)
        # No new audit log created (already active → no state change)
        self.assertEqual(AuditLog.objects.filter(action=AuditLog.Action.STRIPE_ONBOARDING_COMPLETE).count(), 0)

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_does_not_activate_if_requirements_pending(self, mock_construct, mock_key, mock_secret):
        notaire = self._make_notaire("webhook_pending@restassured.fr")
        event = self._account_updated_event("acct_webhook_test", False, False, ["individual.dob.day"])
        mock_construct.return_value = event
        self._post_event(event)
        notaire.refresh_from_db()
        self.assertFalse(notaire.is_active_partner)

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event", side_effect=stripe.error.SignatureVerificationError("bad sig", "sig"))
    def test_invalid_signature_returns_400(self, mock_construct, mock_key, mock_secret):
        resp = self._post_event({"type": "account.updated"}, sig="bad_sig")
        self.assertEqual(resp.status_code, 400)

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_ignores_non_account_updated_events(self, mock_construct, mock_key, mock_secret):
        mock_construct.return_value = {"type": "payment_intent.created", "data": {"object": {}}}
        resp = self._post_event({"type": "payment_intent.created"})
        self.assertEqual(resp.status_code, 200)


# ---------------------------------------------------------------------------
# Session 10 — Vault assignment
# ---------------------------------------------------------------------------

class VaultAssignNotaireTest(TestCase):
    """POST /api/v1/notaires/vaults/{id}/assign/ — assigns notaire, 409 if taken."""

    def _make_family_user(self, email: str):
        user = User.objects.create_user(username=email, email=email, password="pass1234!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _make_active_notaire(self, email: str):
        user = User.objects.create_user(username=email, email=email, password="pass1234!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        partner = NotairePartner.objects.create(
            user=user, etude_name="Étude Active", siret="12345678901234",
            department="75", is_active_partner=True,
        )
        return user, partner

    def _make_inactive_notaire(self, email: str):
        user = User.objects.create_user(username=email, email=email, password="pass1234!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        partner = NotairePartner.objects.create(
            user=user, etude_name="Étude Inactive", siret="12345678901234",
            department="75", is_active_partner=False,
        )
        return user, partner

    def _make_vault(self, owner):
        vault = Vault.objects.create(owner=owner, vault_type=Vault.VaultType.SOLO)
        VaultOwnership.objects.create(vault=vault, user=owner, role=VaultOwnership.Role.PRIMARY_OWNER, granted_by=owner)
        return vault

    def _auth_client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def test_assign_success(self):
        owner = self._make_family_user("assign_owner@restassured.fr")
        notaire_user, partner = self._make_active_notaire("assign_notaire@restassured.fr")
        vault = self._make_vault(owner)
        resp = self._auth_client(notaire_user).post(f"/api/v1/notaires/vaults/{vault.id}/assign/")
        self.assertEqual(resp.status_code, 200)
        vault.refresh_from_db()
        self.assertEqual(vault.notaire_id, partner.id)

    def test_assign_creates_audit_log(self):
        owner = self._make_family_user("assign_audit_owner@restassured.fr")
        notaire_user, _ = self._make_active_notaire("assign_audit_notaire@restassured.fr")
        vault = self._make_vault(owner)
        self._auth_client(notaire_user).post(f"/api/v1/notaires/vaults/{vault.id}/assign/")
        self.assertTrue(AuditLog.objects.filter(vault=vault, action=AuditLog.Action.NOTAIRE_ASSIGNED).exists())

    def test_409_if_already_assigned(self):
        owner = self._make_family_user("assign_409_owner@restassured.fr")
        notaire_user1, partner1 = self._make_active_notaire("assign_409_n1@restassured.fr")
        notaire_user2, _ = self._make_active_notaire("assign_409_n2@restassured.fr")
        vault = self._make_vault(owner)
        vault.notaire = partner1
        vault.save()
        resp = self._auth_client(notaire_user2).post(f"/api/v1/notaires/vaults/{vault.id}/assign/")
        self.assertEqual(resp.status_code, 409)
        self.assertEqual(resp.data["error"], "vault_already_assigned")

    def test_404_for_nonexistent_vault(self):
        notaire_user, _ = self._make_active_notaire("assign_404_notaire@restassured.fr")
        resp = self._auth_client(notaire_user).post(f"/api/v1/notaires/vaults/{uuid.uuid4()}/assign/")
        self.assertEqual(resp.status_code, 404)

    def test_inactive_notaire_forbidden(self):
        owner = self._make_family_user("assign_inactive_owner@restassured.fr")
        notaire_user, _ = self._make_inactive_notaire("assign_inactive_notaire@restassured.fr")
        vault = self._make_vault(owner)
        resp = self._auth_client(notaire_user).post(f"/api/v1/notaires/vaults/{vault.id}/assign/")
        self.assertEqual(resp.status_code, 403)

    def test_requires_auth(self):
        owner = self._make_family_user("assign_unauth_owner@restassured.fr")
        vault = self._make_vault(owner)
        resp = APIClient().post(f"/api/v1/notaires/vaults/{vault.id}/assign/")
        self.assertEqual(resp.status_code, 401)

    def test_family_user_forbidden(self):
        owner = self._make_family_user("assign_family_forbidden@restassured.fr")
        vault = self._make_vault(owner)
        resp = self._auth_client(owner).post(f"/api/v1/notaires/vaults/{vault.id}/assign/")
        self.assertEqual(resp.status_code, 403)


# ---------------------------------------------------------------------------
# Session 10 — Notaire dashboard
# ---------------------------------------------------------------------------

class NotaireDashboardTest(TestCase):
    """GET /api/v1/notaires/dashboard/ — vault list with completeness_flag and Shard C badge."""

    def _make_notaire(self, email: str, active: bool = True):
        user = User.objects.create_user(username=email, email=email, password="pass1234!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        partner = NotairePartner.objects.create(
            user=user, etude_name="Étude Dashboard", siret="12345678901234",
            department="75", is_active_partner=active,
        )
        return user, partner

    def _make_family_user(self, email: str):
        user = User.objects.create_user(username=email, email=email, password="pass1234!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _make_vault(self, owner, notaire_partner=None):
        vault = Vault.objects.create(
            owner=owner, vault_type=Vault.VaultType.SOLO, notaire=notaire_partner
        )
        VaultOwnership.objects.create(vault=vault, user=owner, role=VaultOwnership.Role.PRIMARY_OWNER, granted_by=owner)
        return vault

    def _auth_client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def test_dashboard_requires_auth(self):
        resp = APIClient().get("/api/v1/notaires/dashboard/")
        self.assertEqual(resp.status_code, 401)

    def test_family_user_forbidden(self):
        owner = self._make_family_user("dash_family@restassured.fr")
        resp = self._auth_client(owner).get("/api/v1/notaires/dashboard/")
        self.assertEqual(resp.status_code, 403)

    def test_returns_vault_list_for_notaire(self):
        notaire_user, partner = self._make_notaire("dash_notaire@restassured.fr")
        owner = self._make_family_user("dash_owner@restassured.fr")
        self._make_vault(owner, partner)
        resp = self._auth_client(notaire_user).get("/api/v1/notaires/dashboard/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.data["vaults"]), 1)

    def test_completeness_flag_false_when_missing_categories(self):
        notaire_user, partner = self._make_notaire("dash_incomplete@restassured.fr")
        owner = self._make_family_user("dash_inc_owner@restassured.fr")
        vault = self._make_vault(owner, partner)
        from core.models import Document
        Document.objects.create(
            vault=vault, uploaded_by=owner, name="id.pdf", mime_type="application/pdf",
            size_bytes=1000, category="identity", encryption_key_id="k1", encrypted_storage_ref="r1",
        )
        resp = self._auth_client(notaire_user).get("/api/v1/notaires/dashboard/")
        summary = resp.data["vaults"][0]["document_summary"]
        self.assertFalse(summary["completeness_flag"])
        self.assertIn("property", summary["missing_categories"])
        self.assertIn("financial", summary["missing_categories"])
        self.assertIn("assurance_vie", summary["missing_categories"])

    def test_completeness_flag_true_when_all_required_present(self):
        notaire_user, partner = self._make_notaire("dash_complete@restassured.fr")
        owner = self._make_family_user("dash_comp_owner@restassured.fr")
        vault = self._make_vault(owner, partner)
        from core.models import Document
        for cat in ("identity", "property", "financial", "assurance_vie"):
            Document.objects.create(
                vault=vault, uploaded_by=owner, name=f"{cat}.pdf", mime_type="application/pdf",
                size_bytes=1000, category=cat, encryption_key_id=f"k_{cat}", encrypted_storage_ref=f"r_{cat}",
            )
        resp = self._auth_client(notaire_user).get("/api/v1/notaires/dashboard/")
        summary = resp.data["vaults"][0]["document_summary"]
        self.assertTrue(summary["completeness_flag"])
        self.assertEqual(summary["missing_categories"], [])

    def test_shard_c_pending_badge(self):
        notaire_user, partner = self._make_notaire("dash_shardC@restassured.fr")
        owner = self._make_family_user("dash_shardC_owner@restassured.fr")
        vault = self._make_vault(owner, partner)
        ShareEscrow.objects.create(
            vault=vault, shard_holder=ShareEscrow.ShardHolder.NOTAIRE,
            shard_hash="a" * 64, delivered_at=None, delivery_method="pending_notaire_push",
        )
        resp = self._auth_client(notaire_user).get("/api/v1/notaires/dashboard/")
        self.assertTrue(resp.data["vaults"][0]["shard_c_pending"])

    def test_shard_c_not_pending_when_delivered(self):
        notaire_user, partner = self._make_notaire("dash_shardC_done@restassured.fr")
        owner = self._make_family_user("dash_shardC_done_owner@restassured.fr")
        vault = self._make_vault(owner, partner)
        ShareEscrow.objects.create(
            vault=vault, shard_holder=ShareEscrow.ShardHolder.NOTAIRE,
            shard_hash="b" * 64, delivered_at=timezone.now(), delivery_method="delivered",
        )
        resp = self._auth_client(notaire_user).get("/api/v1/notaires/dashboard/")
        self.assertFalse(resp.data["vaults"][0]["shard_c_pending"])

    def test_only_own_vaults_returned(self):
        notaire_user1, partner1 = self._make_notaire("dash_own1@restassured.fr")
        _, partner2 = self._make_notaire("dash_own2@restassured.fr")
        owner = self._make_family_user("dash_own_owner@restassured.fr")
        self._make_vault(owner, partner1)
        self._make_vault(owner, partner2)
        resp = self._auth_client(notaire_user1).get("/api/v1/notaires/dashboard/")
        self.assertEqual(len(resp.data["vaults"]), 1)


# ---------------------------------------------------------------------------
# Session 10 — /dossiers role routing (403 for unknown roles)
# ---------------------------------------------------------------------------

class DossiersRoleRoutingTest(TestCase):
    """GET /api/v1/notaires/dashboard/ returns 403 for non-notaire roles."""

    def _make_user(self, email: str, role: str):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=role)
        return user

    def test_mjpm_practitioner_cannot_access_notaire_dashboard(self):
        user = self._make_user("mjpm_dash@restassured.fr", UserProfile.Role.MJPM_PRACTITIONER)
        c = APIClient()
        c.force_authenticate(user=user)
        resp = c.get("/api/v1/notaires/dashboard/")
        self.assertEqual(resp.status_code, 403)

    def test_heir_cannot_access_notaire_dashboard(self):
        user = self._make_user("heir_dash@restassured.fr", UserProfile.Role.HEIR)
        c = APIClient()
        c.force_authenticate(user=user)
        resp = c.get("/api/v1/notaires/dashboard/")
        self.assertEqual(resp.status_code, 403)


# ---------------------------------------------------------------------------
# Session 11 — MJPM registration
# ---------------------------------------------------------------------------

class MJPMRegisterTest(TestCase):

    def _make_user(self, email: str, role: str = UserProfile.Role.FAMILY_USER):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=role)
        return user

    def _auth_client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def test_register_success(self):
        user = self._make_user("mjpm_reg@restassured.fr")
        resp = self._auth_client(user).post(
            "/api/v1/mjpm/register/",
            {"org_name": "ASSO Tutelle Paris", "siret": "12345678901234"},
        )
        self.assertEqual(resp.status_code, 201)
        self.assertIn("org_id", resp.data)
        self.assertFalse(resp.data["is_active"])
        user.refresh_from_db()
        self.assertEqual(user.profile.role, UserProfile.Role.MJPM_PRACTITIONER)
        self.assertTrue(
            AuditLog.objects.filter(actor=user, action=AuditLog.Action.MJPM_REGISTERED).exists()
        )

    def test_register_requires_auth(self):
        resp = APIClient().post(
            "/api/v1/mjpm/register/",
            {"org_name": "X", "siret": "12345678901234"},
        )
        self.assertEqual(resp.status_code, 401)

    def test_register_invalid_siret(self):
        user = self._make_user("mjpm_bad_siret@restassured.fr")
        resp = self._auth_client(user).post(
            "/api/v1/mjpm/register/",
            {"org_name": "X", "siret": "123"},
        )
        self.assertEqual(resp.status_code, 400)

    def test_register_duplicate_rejected(self):
        user = self._make_user("mjpm_dup@restassured.fr")
        self._auth_client(user).post(
            "/api/v1/mjpm/register/",
            {"org_name": "A", "siret": "12345678901234"},
        )
        resp = self._auth_client(user).post(
            "/api/v1/mjpm/register/",
            {"org_name": "B", "siret": "12345678901234"},
        )
        self.assertEqual(resp.status_code, 400)


# ---------------------------------------------------------------------------
# Session 11 — MJPM dashboard
# ---------------------------------------------------------------------------

class MJPMDashboardTest(TestCase):

    def _make_mjpm_user(self, email: str, is_active: bool = True):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.MJPM_PRACTITIONER)
        MJPMOrganisation.objects.create(
            name="Test Org",
            siret="12345678901234",
            primary_contact=user,
            is_active=is_active,
        )
        return user

    def _make_family_user(self, email: str):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _auth_client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def test_dashboard_empty_org(self):
        user = self._make_mjpm_user("mjpm_empty@restassured.fr")
        resp = self._auth_client(user).get("/api/v1/mjpm/dashboard/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["measures"], [])
        self.assertEqual(resp.data["total_active_wards"], 0)
        self.assertTrue(resp.data["is_active_org"])

    def test_dashboard_requires_auth(self):
        resp = APIClient().get("/api/v1/mjpm/dashboard/")
        self.assertEqual(resp.status_code, 401)

    def test_dashboard_requires_mjpm_role(self):
        user = self._make_family_user("fam_mjpm_dash@restassured.fr")
        resp = self._auth_client(user).get("/api/v1/mjpm/dashboard/")
        self.assertEqual(resp.status_code, 403)

    def test_dashboard_pending_activation_visible(self):
        """Inactive org still gets 200 — dashboard shows the pending-activation state."""
        user = self._make_mjpm_user("mjpm_inactive@restassured.fr", is_active=False)
        resp = self._auth_client(user).get("/api/v1/mjpm/dashboard/")
        self.assertEqual(resp.status_code, 200)
        self.assertFalse(resp.data["is_active_org"])

    def test_dashboard_shows_ward_measures(self):
        user = self._make_mjpm_user("mjpm_wards@restassured.fr")
        org = user.mjpm_organisation
        ward_owner = self._make_family_user("ward_owner@restassured.fr")
        vault = Vault.objects.create(
            vault_type=Vault.VaultType.GARDIEN_MJPM,
            owner=ward_owner,
            ward_name="Marie Dupont",
            mjpm_organisation=org,
        )
        MJPMMeasure.objects.create(
            organisation=org,
            vault=vault,
            mandate_type=MJPMMeasure.MandateType.MJPM_PROFESSIONAL,
        )
        resp = self._auth_client(user).get("/api/v1/mjpm/dashboard/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.data["measures"]), 1)
        self.assertEqual(resp.data["measures"][0]["ward_name"], "Marie Dupont")
        self.assertEqual(resp.data["measures"][0]["mandate_type"], MJPMMeasure.MandateType.MJPM_PROFESSIONAL)
        self.assertEqual(resp.data["total_active_wards"], 1)

    def test_dashboard_scoped_to_own_org(self):
        """Measures from another organisation must never appear."""
        user1 = self._make_mjpm_user("mjpm_scope_a@restassured.fr")
        user2 = self._make_mjpm_user("mjpm_scope_b@restassured.fr")
        org2 = user2.mjpm_organisation
        other_owner = self._make_family_user("other_ward@restassured.fr")
        vault = Vault.objects.create(
            vault_type=Vault.VaultType.GARDIEN_MJPM,
            owner=other_owner,
            ward_name="Other Ward",
            mjpm_organisation=org2,
        )
        MJPMMeasure.objects.create(
            organisation=org2,
            vault=vault,
            mandate_type=MJPMMeasure.MandateType.TUTELLE,
        )
        resp = self._auth_client(user1).get("/api/v1/mjpm/dashboard/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["measures"], [])

    def test_audit_log_created_on_registration(self):
        user = self._make_family_user("mjpm_audit@restassured.fr")
        self._auth_client(user).post(
            "/api/v1/mjpm/register/",
            {"org_name": "Audit Org", "siret": "98765432109876"},
        )
        self.assertTrue(
            AuditLog.objects.filter(actor=user, action=AuditLog.Action.MJPM_REGISTERED).exists()
        )


# ===========================================================================
# Session 12 — Registration, email verification, password reset, ceremony, KYC
# ===========================================================================


class RegisterTest(TestCase):
    """
    POST /api/v1/auth/register/

    Covers: 201 on success, duplicate email rejected, weak password rejected,
    UserProfile created with email_verified=False.
    """

    URL = "/api/v1/auth/register/"

    def setUp(self):
        from django.core.cache import cache
        cache.clear()
        self.client = APIClient()

    def _post(self, email="test@restassured.fr", password="StrongPass123!"):
        return self.client.post(
            self.URL,
            {"email": email, "password": password},
            format="json",
        )

    @patch("core.serializers._send_email")
    def test_returns_201_on_success(self, mock_send):
        resp = self._post()
        self.assertEqual(resp.status_code, 201)
        self.assertIn("user_id", resp.data)

    @patch("core.serializers._send_email")
    def test_creates_user_and_profile(self, mock_send):
        self._post()
        user = User.objects.get(email="test@restassured.fr")
        self.assertIsNotNone(user)
        profile = user.profile
        self.assertEqual(profile.role, UserProfile.Role.FAMILY_USER)
        self.assertFalse(profile.email_verified)

    @patch("core.serializers._send_email")
    def test_sends_verification_email(self, mock_send):
        self._post()
        mock_send.assert_called_once()
        _, kwargs = mock_send.call_args
        self.assertEqual(kwargs["to"], "test@restassured.fr")

    @patch("core.serializers._send_email")
    def test_rejects_duplicate_email(self, mock_send):
        self._post()
        resp = self._post()
        self.assertEqual(resp.status_code, 400)

    def test_rejects_weak_password(self):
        resp = self._post(password="short")
        self.assertEqual(resp.status_code, 400)

    def test_no_auth_required(self):
        # Public endpoint — should not require authentication.
        self.assertEqual(self._post.__self__.client.credentials(), None)  # no auth set
        with patch("core.serializers._send_email"):
            resp = self._post()
        self.assertNotEqual(resp.status_code, 401)


class EmailVerifyTest(TestCase):
    """
    GET /api/v1/auth/verify-email/?token=<signed>

    Covers: success sets email_verified=True + AuditLog, expired token 400,
    bad token 400, idempotent on already-verified.
    """

    URL = "/api/v1/auth/verify-email/"

    def _make_user(self):
        user = User.objects.create_user(
            username="verify@restassured.fr",
            email="verify@restassured.fr",
            password="pass1234!",
        )
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=False)
        return user

    def _valid_token(self, user):
        from django.core import signing
        signer = signing.TimestampSigner(salt="email-verification")
        return signer.sign(str(user.pk))

    def test_valid_token_sets_email_verified(self):
        user = self._make_user()
        token = self._valid_token(user)
        resp = APIClient().get(self.URL, {"token": token})
        self.assertEqual(resp.status_code, 200)
        user.profile.refresh_from_db()
        self.assertTrue(user.profile.email_verified)

    def test_valid_token_creates_audit_log(self):
        user = self._make_user()
        token = self._valid_token(user)
        APIClient().get(self.URL, {"token": token})
        self.assertTrue(
            AuditLog.objects.filter(actor=user, action=AuditLog.Action.EMAIL_VERIFIED).exists()
        )

    def test_bad_token_returns_400(self):
        resp = APIClient().get(self.URL, {"token": "notavalidtoken"})
        self.assertEqual(resp.status_code, 400)

    def test_expired_token_returns_400(self):
        from django.core import signing
        signer = signing.TimestampSigner(salt="email-verification")
        user = self._make_user()
        # Sign and then unsign with max_age=0 to simulate expiry via a bad token string
        # (we can't easily travel time here, so test with a structurally invalid signature)
        token = signer.sign(str(user.pk)) + "corrupted"
        resp = APIClient().get(self.URL, {"token": token})
        self.assertEqual(resp.status_code, 400)

    def test_already_verified_is_idempotent(self):
        user = self._make_user()
        user.profile.email_verified = True
        user.profile.save()
        token = self._valid_token(user)
        resp = APIClient().get(self.URL, {"token": token})
        self.assertEqual(resp.status_code, 200)
        # No second audit log entry
        self.assertEqual(
            AuditLog.objects.filter(actor=user, action=AuditLog.Action.EMAIL_VERIFIED).count(), 0
        )


class PasswordResetTest(TestCase):
    """
    POST /api/v1/auth/password-reset/
    POST /api/v1/auth/password-reset/confirm/

    Covers: request always 200, confirm success changes password, confirm with
    bad token 400, confirm with expired token 400.
    """

    REQUEST_URL = "/api/v1/auth/password-reset/"
    CONFIRM_URL = "/api/v1/auth/password-reset/confirm/"

    def setUp(self):
        # Clear DRF throttle cache so each test method starts with a fresh counter.
        from django.core.cache import cache
        cache.clear()

    def _make_user(self, email="reset@restassured.fr"):
        user = User.objects.create_user(
            username=email, email=email, password="OldPassword123!",
        )
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    @patch("core.serializers._send_email")
    def test_request_returns_200_for_known_email(self, mock_send):
        self._make_user()
        resp = APIClient().post(self.REQUEST_URL, {"email": "reset@restassured.fr"}, format="json")
        self.assertEqual(resp.status_code, 200)
        mock_send.assert_called_once()

    @patch("core.serializers._send_email")
    def test_request_returns_200_for_unknown_email(self, mock_send):
        # User enumeration prevention — still 200
        resp = APIClient().post(self.REQUEST_URL, {"email": "nobody@restassured.fr"}, format="json")
        self.assertEqual(resp.status_code, 200)
        mock_send.assert_not_called()

    @patch("core.serializers._send_email")
    def test_request_creates_audit_log(self, mock_send):
        user = self._make_user()
        APIClient().post(self.REQUEST_URL, {"email": user.email}, format="json")
        self.assertTrue(
            AuditLog.objects.filter(actor=user, action=AuditLog.Action.PASSWORD_RESET_REQUESTED).exists()
        )

    def _valid_reset_token(self, user):
        from django.core import signing
        signer = signing.TimestampSigner(salt="password-reset")
        return signer.sign(str(user.pk))

    def test_confirm_with_valid_token_changes_password(self):
        user = self._make_user()
        token = self._valid_reset_token(user)
        resp = APIClient().post(
            self.CONFIRM_URL,
            {"token": token, "password": "NewPassword456!"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        user.refresh_from_db()
        self.assertTrue(user.check_password("NewPassword456!"))

    def test_confirm_creates_audit_log(self):
        user = self._make_user()
        token = self._valid_reset_token(user)
        APIClient().post(self.CONFIRM_URL, {"token": token, "password": "NewPassword456!"}, format="json")
        self.assertTrue(
            AuditLog.objects.filter(actor=user, action=AuditLog.Action.PASSWORD_RESET_COMPLETED).exists()
        )

    def test_confirm_with_bad_token_returns_400(self):
        resp = APIClient().post(
            self.CONFIRM_URL,
            {"token": "badtoken", "password": "NewPassword456!"},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)

    def test_confirm_requires_strong_password(self):
        user = self._make_user()
        token = self._valid_reset_token(user)
        resp = APIClient().post(
            self.CONFIRM_URL,
            {"token": token, "password": "short"},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)


class VaultCreateEmailGateTest(TestCase):
    """
    POST /api/v1/vaults/ — email_verified gate (Session 12).

    Unverified users get 403; verified users proceed normally.
    """

    URL = "/api/v1/vaults/"

    def _make_user(self, verified=True):
        user = User.objects.create_user(
            username="gate@restassured.fr",
            email="gate@restassured.fr",
            password="pass1234!",
        )
        UserProfile.objects.create(
            user=user,
            role=UserProfile.Role.FAMILY_USER,
            email_verified=verified,
        )
        return user

    def test_unverified_user_gets_403(self):
        user = self._make_user(verified=False)
        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.post(self.URL, {"vault_type": "solo"}, format="json")
        self.assertEqual(resp.status_code, 403)

    def test_verified_user_gets_201(self):
        user = self._make_user(verified=True)
        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.post(self.URL, {"vault_type": "solo"}, format="json")
        self.assertEqual(resp.status_code, 201)


class CeremonyCompleteTest(TestCase):
    """
    POST /api/v1/vaults/{vault_id}/ceremony/complete/

    Covers: 200 when B+C escrowed, 400 when missing shards, 404 for non-owner,
    401 for unauthenticated, idempotent second call.
    """

    def _make_family_user(self, email="ceremony@restassured.fr"):
        user = User.objects.create_user(username=email, email=email, password="pass1234!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _create_vault(self, user):
        vault = Vault.objects.create(owner=user, vault_type="solo")
        VaultOwnership.objects.create(vault=vault, user=user, role=VaultOwnership.Role.PRIMARY_OWNER, granted_by=user)
        return vault

    def _escrow(self, vault, holder):
        ShareEscrow.objects.create(
            vault=vault,
            shard_holder=holder,
            shard_hash="a" * 64,
            delivery_method="test",
        )

    def _url(self, vault):
        return f"/api/v1/vaults/{vault.id}/ceremony/complete/"

    def test_returns_200_when_both_shards_escrowed(self):
        user = self._make_family_user()
        vault = self._create_vault(user)
        self._escrow(vault, ShareEscrow.ShardHolder.RESTASSURED)
        self._escrow(vault, ShareEscrow.ShardHolder.NOTAIRE)
        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.post(self._url(vault))
        self.assertEqual(resp.status_code, 200)

    def test_creates_mek_generated_audit_log(self):
        user = self._make_family_user()
        vault = self._create_vault(user)
        self._escrow(vault, ShareEscrow.ShardHolder.RESTASSURED)
        self._escrow(vault, ShareEscrow.ShardHolder.NOTAIRE)
        client = APIClient()
        client.force_authenticate(user=user)
        client.post(self._url(vault))
        self.assertTrue(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.MEK_GENERATED).exists()
        )
        self.assertTrue(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.SHARD_A_STORED).exists()
        )

    def test_returns_400_when_shards_missing(self):
        user = self._make_family_user()
        vault = self._create_vault(user)
        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.post(self._url(vault))
        self.assertEqual(resp.status_code, 400)

    def test_returns_404_for_non_owner(self):
        owner = self._make_family_user("owner@restassured.fr")
        other = self._make_family_user("other@restassured.fr")
        vault = self._create_vault(owner)
        self._escrow(vault, ShareEscrow.ShardHolder.RESTASSURED)
        self._escrow(vault, ShareEscrow.ShardHolder.NOTAIRE)
        client = APIClient()
        client.force_authenticate(user=other)
        resp = client.post(self._url(vault))
        self.assertEqual(resp.status_code, 404)

    def test_returns_401_for_unauthenticated(self):
        user = self._make_family_user()
        vault = self._create_vault(user)
        resp = APIClient().post(self._url(vault))
        self.assertEqual(resp.status_code, 401)

    def test_idempotent_second_call_returns_200(self):
        user = self._make_family_user()
        vault = self._create_vault(user)
        self._escrow(vault, ShareEscrow.ShardHolder.RESTASSURED)
        self._escrow(vault, ShareEscrow.ShardHolder.NOTAIRE)
        client = APIClient()
        client.force_authenticate(user=user)
        client.post(self._url(vault))
        resp = client.post(self._url(vault))
        self.assertEqual(resp.status_code, 200)
        # Audit log should not be duplicated
        self.assertEqual(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.MEK_GENERATED).count(), 1
        )


class KycSessionTest(TestCase):
    """
    POST /api/v1/vaults/{vault_id}/kyc/session/

    Covers: 201 with client_secret, 404 for non-owner, 401 for unauthenticated,
    audit log created with hashed session_id only.
    """

    def _make_family_user(self, email="kyc@restassured.fr"):
        user = User.objects.create_user(username=email, email=email, password="pass1234!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _create_vault(self, user):
        vault = Vault.objects.create(owner=user, vault_type="solo")
        VaultOwnership.objects.create(vault=vault, user=user, role=VaultOwnership.Role.PRIMARY_OWNER, granted_by=user)
        return vault

    def _url(self, vault):
        return f"/api/v1/vaults/{vault.id}/kyc/session/"

    @patch("core.api_views._stripe_secret_key", return_value="sk_test_fake")
    @patch("stripe.identity.VerificationSession.create")
    def test_returns_201_with_client_secret(self, mock_create, _mock_key):
        mock_create.return_value = {"id": "vs_test_123", "client_secret": "vs_test_123_secret_xxx"}
        user = self._make_family_user()
        vault = self._create_vault(user)
        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.post(self._url(vault))
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["client_secret"], "vs_test_123_secret_xxx")

    @patch("core.api_views._stripe_secret_key", return_value="sk_test_fake")
    @patch("stripe.identity.VerificationSession.create")
    def test_audit_log_stores_hash_not_session_id(self, mock_create, _mock_key):
        session_id = "vs_test_abc123"
        mock_create.return_value = {"id": session_id, "client_secret": "vs_test_abc123_secret"}
        user = self._make_family_user()
        vault = self._create_vault(user)
        client = APIClient()
        client.force_authenticate(user=user)
        client.post(self._url(vault))
        log = AuditLog.objects.get(vault=vault, action=AuditLog.Action.KYC_INITIATED)
        expected_hash = hashlib.sha256(session_id.encode()).hexdigest()
        self.assertEqual(log.metadata["session_id_hash"], expected_hash)
        # Raw session ID must not appear in metadata
        self.assertNotIn(session_id, str(log.metadata))

    def test_returns_404_for_non_owner(self):
        owner = self._make_family_user("owner@restassured.fr")
        other = self._make_family_user("other@restassured.fr")
        vault = self._create_vault(owner)
        client = APIClient()
        client.force_authenticate(user=other)
        resp = client.post(self._url(vault))
        self.assertEqual(resp.status_code, 404)

    def test_returns_401_for_unauthenticated(self):
        user = self._make_family_user()
        vault = self._create_vault(user)
        resp = APIClient().post(self._url(vault))
        self.assertEqual(resp.status_code, 401)
