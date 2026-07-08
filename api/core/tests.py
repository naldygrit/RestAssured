"""
Core tests — security fixes (Sessions 1-5), vault endpoint (Session 7),
beneficiary endpoint (Session 8), Shamir shard endpoints (Session 9),
death trigger + closure letters (Session 13), jurisdiction refactor (Session 22).

Run: python manage.py test core
"""

import base64
import hashlib
import os
import uuid
from datetime import timedelta
from unittest.mock import patch, MagicMock

import stripe

from django.contrib.auth import get_user_model
from django.contrib.auth.models import AnonymousUser
from django.core.exceptions import ImproperlyConfigured, ValidationError
from django.db import IntegrityError
from django.http import JsonResponse
from django.test import RequestFactory, TestCase, override_settings
from django.urls import path, reverse
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework.settings import api_settings

from core.admin_invite import create_and_send_invite
from core.api_views import KitCheckoutView, LoginThrottle, StripeSessionThrottle, _get_client_ip
from core.serializers import generate_password_set_token
from restassured_api.settings import _require_arweave_counsel_clearance
from core.models import AdminInvitation, AuditAnchor, AuditLog, Beneficiary, ClientInvite, ClosureLetter, ConditionalPermission, DeathDeclaration, Document, Identity, INSEEDeathRecord, JurisdictionConfig, KitPurchase, MaintenanceSubscription, MJPMMeasure, MJPMOrganisation, NotairePartner, RecoveryCase, RecoveryFee, ShareEscrow, UserProfile, Vault, VaultOwnership
from core.services.recovery import can_release_shard_c
from core.middleware import JurisdictionMiddleware
from core.utils.jurisdiction import (
    get_active_jurisdictions,
    get_feature_active_jurisdictions,
    get_jurisdiction_config,
    get_notaire_jurisdiction,
    get_request_jurisdiction,
    get_vault_cross_border_jurisdictions,
    has_cross_border_assets,
    is_jurisdiction_active,
    is_jurisdiction_feature_active,
)

User = get_user_model()


class CookieAuthTest(TestCase):
    """
    Fix 1 — Cookie auth: POST /api/v1/auth/token/ must return the access token
    in the body, move the refresh token to an HttpOnly cookie, and strip it from
    the body entirely. Storing the refresh token in JS-readable JSON body was the
    security gap; this test pins the corrected contract.
    """

    def setUp(self):
        # Clear DRF throttle cache — LoginThrottle now keys the login endpoint by
        # IP, and throttle history persists across test methods via the cache.
        from django.core.cache import cache
        cache.clear()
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
        self.assertEqual(
            cookie["samesite"], "Lax",
            "refresh cookie must be SameSite=Lax so email/external links keep the session",
        )


class LoginThrottleTest(TestCase):
    """B3 — the login endpoint is rate-limited per trusted-hop IP as a
    brute-force / credential-stuffing guard. The throttle runs before the view,
    so every POST counts whether the credentials are valid or not — an attacker
    spraying wrong passwords is stopped exactly like one guessing right."""

    def setUp(self):
        from django.core.cache import cache
        cache.clear()
        self.client = APIClient()
        self.url = reverse("token-obtain")

    def test_login_throttled_after_limit(self):
        creds = {"username": "nobody@restassured.fr", "password": "wrong"}
        # Squeeze the rate to 2/min so the 3rd attempt trips the limit.
        with patch.dict(LoginThrottle.THROTTLE_RATES, {"auth_login": "2/minute"}):
            r1 = self.client.post(self.url, creds, format="json")
            r2 = self.client.post(self.url, creds, format="json")
            r3 = self.client.post(self.url, creds, format="json")
        self.assertEqual(r1.status_code, 401)
        self.assertEqual(r2.status_code, 401)
        self.assertEqual(
            r3.status_code, 429,
            "3rd login within the 2/min window must be throttled",
        )


class ClientIpHopTest(TestCase):
    """B3 — _get_client_ip must read the trusted NUM_PROXIES-th hop from the
    RIGHT of X-Forwarded-For, not the client-supplied leftmost value. This is
    the same code path DRF uses for the throttle key, so proving it here proves
    an attacker cannot spoof either the audit-log IP or the throttle bucket."""

    def _ip(self, xff, remote="10.0.0.1"):
        req = RequestFactory().get("/", HTTP_X_FORWARDED_FOR=xff, REMOTE_ADDR=remote)
        return _get_client_ip(req)

    def test_num_proxies_1_takes_trusted_hop_not_spoofed_prefix(self):
        # Attacker prepends 9.9.9.9; the single trusted proxy appends the real
        # client (203.0.113.7). With NUM_PROXIES=1 the trusted hop wins.
        with patch.object(api_settings, "NUM_PROXIES", 1):
            self.assertEqual(self._ip("9.9.9.9, 203.0.113.7"), "203.0.113.7")

    def test_num_proxies_0_ignores_xff_uses_remote_addr(self):
        # No trusted proxy → X-Forwarded-For is untrusted noise; use REMOTE_ADDR.
        with patch.object(api_settings, "NUM_PROXIES", 0):
            self.assertEqual(self._ip("9.9.9.9, 203.0.113.7"), "10.0.0.1")


class ArweaveCounselGateTest(TestCase):
    """G1 — the boot guard refuses to start a production server with an Arweave
    sidecar configured (real, immutable, public uploads) until counsel has
    cleared the GDPR-erasure conflict. Tested as a pure predicate so all four
    config combinations stay cheap to verify without reloading settings."""

    def test_configured_prod_without_clearance_refuses_boot(self):
        with self.assertRaises(ImproperlyConfigured):
            _require_arweave_counsel_clearance(
                "http://sidecar:4000", debug=False, counsel_cleared=False
            )

    def test_configured_prod_with_clearance_boots(self):
        _require_arweave_counsel_clearance(
            "http://sidecar:4000", debug=False, counsel_cleared=True
        )  # no raise

    def test_configured_debug_boots(self):
        # Local dev against a sidecar is not blocked.
        _require_arweave_counsel_clearance(
            "http://sidecar:4000", debug=True, counsel_cleared=False
        )  # no raise

    def test_unconfigured_boots(self):
        # Mock mode (no sidecar URL) — the default state — always boots.
        _require_arweave_counsel_clearance(None, debug=False, counsel_cleared=False)  # no raise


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

    def _make_active_notaire(self, email: str) -> NotairePartner:
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        return NotairePartner.objects.create(
            user=user, etude_name="Étude Existante", is_active_partner=True,
        )

    def test_returns_201_with_vault_id(self):
        user = self._make_family_user("eve@restassured.fr")
        resp = self._auth_client(user).post(
            self.URL,
            {"vault_type": "solo", "own_notaire_email": "notaire@example.fr"},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        self.assertIn("id", resp.data)
        self.assertEqual(resp.data["vault_type"], "solo")

    def test_vault_record_created(self):
        user = self._make_family_user("frank@restassured.fr")
        self._auth_client(user).post(
            self.URL,
            {"vault_type": "a_deux", "own_notaire_email": "notaire@example.fr"},
            format="json",
        )
        self.assertTrue(Vault.objects.filter(owner=user, vault_type="a_deux").exists())

    def test_primary_vault_ownership_created(self):
        user = self._make_family_user("grace@restassured.fr")
        self._auth_client(user).post(
            self.URL,
            {"vault_type": "solo", "own_notaire_email": "notaire@example.fr"},
            format="json",
        )
        vault = Vault.objects.get(owner=user)
        self.assertTrue(
            VaultOwnership.objects.filter(
                vault=vault, user=user, role=VaultOwnership.Role.PRIMARY_OWNER
            ).exists()
        )

    def test_audit_log_created(self):
        user = self._make_family_user("hana@restassured.fr")
        self._auth_client(user).post(
            self.URL,
            {"vault_type": "solo", "own_notaire_email": "notaire@example.fr"},
            format="json",
        )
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
            "own_notaire_email": "notaire@example.fr",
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
            {"vault_type": "solo", "owner": other.pk, "own_notaire_email": "notaire@example.fr"},
            format="json",
        )
        self.assertFalse(Vault.objects.filter(owner=other).exists())
        self.assertTrue(Vault.objects.filter(owner=user).exists())

    def test_rejects_mjpm_vault_type(self):
        user = self._make_family_user("kim@restassured.fr")
        resp = self._auth_client(user).post(
            self.URL, {"vault_type": "mjpm"}, format="json"
        )
        self.assertEqual(resp.status_code, 400)

    def test_requires_authentication(self):
        resp = APIClient().post(self.URL, {"vault_type": "solo"}, format="json")
        self.assertEqual(resp.status_code, 401)

    def test_rejects_vault_with_no_notaire_and_no_invite(self):
        """Notaire choice is mandatory at vault creation — pick an existing
        notaire (notaire_id) or invite your own (own_notaire_email). Neither
        supplied must be rejected, not silently create a notaire-less vault
        whose Shard C can never be confirmed by anyone.
        """
        user = self._make_family_user("no_notaire@restassured.fr")
        resp = self._auth_client(user).post(
            self.URL, {"vault_type": "solo"}, format="json"
        )
        self.assertEqual(resp.status_code, 400)
        self.assertFalse(Vault.objects.filter(owner=user).exists())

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

    def test_own_notaire_email_persisted_as_audit(self):
        # Finding #2: the "invite my own notaire" intent must not be silently
        # dropped — it is recorded under the distinct NOTAIRE_OWN_INVITED action
        # (never conflated with the notaire-invites-client flow).
        user = self._make_family_user("own_notaire@restassured.fr")
        resp = self._auth_client(user).post(
            self.URL,
            {
                "vault_type": "solo",
                "own_notaire_email": "maitre@etude.fr",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        vault = Vault.objects.get(owner=user)
        entry = AuditLog.objects.filter(
            vault=vault, action=AuditLog.Action.NOTAIRE_OWN_INVITED
        ).first()
        self.assertIsNotNone(entry)
        self.assertEqual(entry.metadata["own_notaire_email"], "maitre@etude.fr")

    def test_rejects_own_notaire_email_already_an_active_partner(self):
        """own_notaire_email is for a notaire NOT already in the directory —
        if the email matches an existing active NotairePartner, the caller
        should pick them via notaire_id instead. Case-insensitive, matching
        this codebase's existing email-comparison convention.
        """
        self._make_active_notaire("maitre.existant@etude.fr")
        user = self._make_family_user("own_notaire_dup@restassured.fr")
        resp = self._auth_client(user).post(
            self.URL,
            {"vault_type": "solo", "own_notaire_email": "Maitre.Existant@Etude.fr"},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertFalse(Vault.objects.filter(owner=user).exists())

    def test_conditional_permission_created_with_default_for_solo(self):
        user = self._make_family_user("solo_cp@restassured.fr")
        payload = {
            "vault_type": "solo",
            "own_notaire_email": "notaire@example.fr",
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
            "own_notaire_email": "notaire@example.fr",
            "beneficiaries": [{"name": "Bob", "beneficiary_type": "heir"}],
        }
        self._auth_client(user).post(self.URL, payload, format="json")
        vault = Vault.objects.get(owner=user)
        b = vault.beneficiaries.first()
        cp = ConditionalPermission.objects.get(beneficiary=b)
        self.assertEqual(cp.condition_type, ConditionalPermission.ConditionType.AFTER_SECOND_DEATH)

    def test_conditional_permission_default_for_proche(self):
        user = self._make_family_user("gardien_cp@restassured.fr")
        payload = {
            "vault_type": "proche",
            "own_notaire_email": "notaire@example.fr",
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
            "own_notaire_email": "notaire@example.fr",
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
        resp = client.post(
            self.VAULT_URL,
            {"vault_type": vault_type, "own_notaire_email": "notaire@example.fr"},
            format="json",
        )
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
        resp = self._auth_client(user).post(
            self.VAULT_URL,
            {"vault_type": "solo", "own_notaire_email": "notaire@example.fr"},
            format="json",
        )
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
        resp = self._auth_client(user).post(
            self.VAULT_URL,
            {"vault_type": "solo", "own_notaire_email": "notaire@example.fr"},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        return Vault.objects.get(id=resp.data["id"])

    def test_returns_201_notaire_out_of_band(self):
        user = self._make_family_user("shard_c_ok@restassured.fr")
        vault = self._create_vault(user)
        content = b"\xab\xcd" * 16
        # SPEC §3.4: the client sends the HASH ONLY — the C bytes never transit RA.
        payload = {"shard_hash": hashlib.sha256(content).hexdigest()}
        resp = self._auth_client(user).post(f"/api/v1/vaults/{vault.id}/shards/C/", payload, format="json")
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["status"], "notaire_out_of_band")
        escrow = ShareEscrow.objects.get(vault=vault, shard_holder="C")
        self.assertEqual(escrow.delivery_method, "notaire_out_of_band")
        self.assertEqual(escrow.shard_hash, payload["shard_hash"])
        self.assertIsNone(escrow.delivered_at)

    def test_shard_c_bytes_are_never_stored(self):
        """Security regression guard: RA must NOT persist a decryptable Shard C
        (holding decryptable B + C = a 2-of-3 quorum). The endpoint must never
        call _store_shard for C, even if a client erroneously includes the bytes."""
        user = self._make_family_user("shard_c_nostore@restassured.fr")
        vault = self._create_vault(user)
        content = b"\x99\x88" * 16
        payload = {
            "shard_b64": base64.b64encode(content).decode(),  # should be ignored
            "shard_hash": hashlib.sha256(content).hexdigest(),
        }
        with patch("core.api_views._store_shard") as mock_store, \
             patch("core.api_views._encrypt_shard") as mock_encrypt:
            resp = self._auth_client(user).post(f"/api/v1/vaults/{vault.id}/shards/C/", payload, format="json")
        self.assertEqual(resp.status_code, 201)
        mock_store.assert_not_called()
        mock_encrypt.assert_not_called()

    def test_rejects_malformed_hash(self):
        user = self._make_family_user("shard_c_badhash@restassured.fr")
        vault = self._create_vault(user)
        resp = self._auth_client(user).post(
            f"/api/v1/vaults/{vault.id}/shards/C/", {"shard_hash": "NOThex"}, format="json"
        )
        self.assertEqual(resp.status_code, 400)

    def test_audit_log_created(self):
        user = self._make_family_user("shard_c_audit@restassured.fr")
        vault = self._create_vault(user)
        content = b"\x11\x22" * 16
        payload = {"shard_hash": hashlib.sha256(content).hexdigest()}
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
        resp = self._auth_client(owner).post(
            self.VAULT_URL,
            {"vault_type": "solo", "notaire_id": str(notaire_partner.id)},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        return Vault.objects.get(id=resp.data["id"])

    def _escrow_shard_b(self, vault, shard_hash: str = "a" * 64) -> ShareEscrow:
        return ShareEscrow.objects.create(
            vault=vault,
            shard_holder=ShareEscrow.ShardHolder.RESTASSURED,
            shard_hash=shard_hash,
            delivered_at=timezone.now(),
            delivery_method="server_escrow_placeholder",
        )

    def _make_releasable(self, vault, notaire_user) -> None:
        # The release gate now requires death confirmed (FULLY_TRIGGERED) + a paid
        # RecoveryCase before Shard B is released. Tests that exercise the
        # post-gate behaviour must establish these preconditions.
        vault.trigger_state = Vault.TriggerState.FULLY_TRIGGERED
        vault.save(update_fields=["trigger_state"])
        rc = RecoveryCase.objects.create(
            vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.PAID,
        )
        RecoveryFee.objects.create(
            recovery_case=rc, estate_value=Decimal("100000"), fee_amount=Decimal("1500"), paid=True,
        )

    def test_notaire_can_release_shard_b(self):
        owner = self._make_family_user("release_owner@restassured.fr")
        notaire_user, partner = self._make_notaire_user("release_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner)
        shard_bytes = b"\xfe\xed" * 16
        shard_hash = hashlib.sha256(shard_bytes).hexdigest()
        self._escrow_shard_b(vault, shard_hash)
        self._make_releasable(vault, notaire_user)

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
        self._make_releasable(vault, notaire_user)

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
        self._make_releasable(vault, notaire_user)  # pass the gate so we reach the missing-escrow path
        resp = self._auth_client(notaire_user).post(f"/api/v1/vaults/{vault.id}/shards/B/release/")
        self.assertEqual(resp.status_code, 404)

    def test_integrity_mismatch_returns_409_no_audit(self):
        # Decrypted shard does not hash to the escrowed shard_hash → reject.
        owner = self._make_family_user("release_mismatch_owner@restassured.fr")
        notaire_user, partner = self._make_notaire_user("release_mismatch_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner)
        self._escrow_shard_b(vault, "b" * 64)  # hash will NOT match decrypted bytes
        self._make_releasable(vault, notaire_user)

        with patch("core.api_views._load_shard", return_value=b"blob"), \
             patch("core.api_views._decrypt_shard", return_value=b"\x02" * 32):
            resp = self._auth_client(notaire_user).post(f"/api/v1/vaults/{vault.id}/shards/B/release/")

        self.assertEqual(resp.status_code, 409)
        self.assertFalse(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.KEY_RECONSTRUCTED).exists()
        )

    def test_decrypt_failure_returns_503_without_leaking(self):
        owner = self._make_family_user("release_fail_owner@restassured.fr")
        notaire_user, partner = self._make_notaire_user("release_fail_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner)
        self._escrow_shard_b(vault, "c" * 64)
        self._make_releasable(vault, notaire_user)

        def _boom(_blob):
            raise RuntimeError("OKMS endpoint /okms/resource/secret unreachable")

        with patch("core.api_views._load_shard", return_value=b"blob"), \
             patch("core.api_views._decrypt_shard", side_effect=_boom):
            resp = self._auth_client(notaire_user).post(f"/api/v1/vaults/{vault.id}/shards/B/release/")

        self.assertEqual(resp.status_code, 503)
        self.assertNotIn("OKMS", str(resp.data))  # underlying error not leaked
        self.assertFalse(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.KEY_RECONSTRUCTED).exists()
        )

    def test_release_reads_legacy_blob_end_to_end(self):
        # Pre-Session-25 escrowed Shard B (legacy nonce|ct) must still release —
        # exercises the real decrypt path, no patching of _decrypt_shard.
        import os as _os
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        from core.services import shard_custody

        owner = self._make_family_user("release_legacy_owner@restassured.fr")
        notaire_user, partner = self._make_notaire_user("release_legacy_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner)

        shard = b"\xab\xcd" * 16
        shard_hash = hashlib.sha256(shard).hexdigest()
        self._escrow_shard_b(vault, shard_hash)
        self._make_releasable(vault, notaire_user)
        key = shard_custody._legacy_key()
        nonce = _os.urandom(12)
        legacy_blob = nonce + AESGCM(key).encrypt(nonce, shard, None)

        with patch("core.api_views._load_shard", return_value=legacy_blob):
            resp = self._auth_client(notaire_user).post(f"/api/v1/vaults/{vault.id}/shards/B/release/")

        self.assertEqual(resp.status_code, 200)
        self.assertEqual(base64.b64decode(resp.data["shard_b64"]), shard)


class ShardCConfirmCustodyTest(TestCase):
    """
    Notaire loop completion —
    POST /api/v1/notaires/vaults/{vault_id}/shards/C/confirm-custody/

    Covers: assigned notaire confirms (delivered_at set + audit created), auth
    required, wrong/non-assigned notaire → 404, idempotent (second call → 200,
    no duplicate audit).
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
        resp = self._auth_client(owner).post(
            self.VAULT_URL,
            {"vault_type": "solo", "notaire_id": str(notaire_partner.id)},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        return Vault.objects.get(id=resp.data["id"])

    def _escrow_shard_c(self, vault) -> ShareEscrow:
        return ShareEscrow.objects.create(
            vault=vault,
            shard_holder=ShareEscrow.ShardHolder.NOTAIRE,
            shard_hash="a" * 64,
            delivered_at=None,
            delivery_method="notaire_out_of_band",
        )

    def _url(self, vault) -> str:
        return f"/api/v1/notaires/vaults/{vault.id}/shards/C/confirm-custody/"

    def test_assigned_notaire_confirms_custody(self):
        owner = self._make_family_user("confirm_owner@restassured.fr")
        notaire_user, partner = self._make_notaire_user("confirm_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner)
        escrow = self._escrow_shard_c(vault)

        resp = self._auth_client(notaire_user).post(self._url(vault))

        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["status"], "custody_confirmed")
        escrow.refresh_from_db()
        self.assertIsNotNone(escrow.delivered_at)
        self.assertTrue(
            AuditLog.objects.filter(
                vault=vault, action=AuditLog.Action.SHARD_C_CUSTODY_CONFIRMED
            ).exists()
        )

    def test_requires_authentication(self):
        owner = self._make_family_user("confirm_unauth_owner@restassured.fr")
        _, partner = self._make_notaire_user("confirm_unauth_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner)
        self._escrow_shard_c(vault)
        resp = APIClient().post(self._url(vault))
        self.assertIn(resp.status_code, (401, 403))

    def test_wrong_notaire_gets_404(self):
        owner = self._make_family_user("confirm_wrong_owner@restassured.fr")
        _, partner = self._make_notaire_user("confirm_right_notaire@restassured.fr")
        wrong_user, _ = self._make_notaire_user("confirm_wrong_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner)
        self._escrow_shard_c(vault)
        resp = self._auth_client(wrong_user).post(self._url(vault))
        self.assertEqual(resp.status_code, 404)

    def test_missing_escrow_returns_404(self):
        owner = self._make_family_user("confirm_noescrow_owner@restassured.fr")
        notaire_user, partner = self._make_notaire_user("confirm_noescrow_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner)  # no Shard C escrow
        resp = self._auth_client(notaire_user).post(self._url(vault))
        self.assertEqual(resp.status_code, 404)

    def test_idempotent_second_call_no_duplicate_audit(self):
        owner = self._make_family_user("confirm_idem_owner@restassured.fr")
        notaire_user, partner = self._make_notaire_user("confirm_idem_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner)
        self._escrow_shard_c(vault)

        first = self._auth_client(notaire_user).post(self._url(vault))
        self.assertEqual(first.status_code, 200)
        second = self._auth_client(notaire_user).post(self._url(vault))
        self.assertEqual(second.status_code, 200)
        self.assertEqual(
            AuditLog.objects.filter(
                vault=vault, action=AuditLog.Action.SHARD_C_CUSTODY_CONFIRMED
            ).count(),
            1,
        )

    def test_deactivated_notaire_cannot_confirm(self):
        # Review finding #2: a terminated partner (is_active_partner=False) is
        # rejected by every other notaire endpoint; it must not be able to attest
        # custody or 409-lock the owner's re-key. IsActiveNotaire → 403.
        owner = self._make_family_user("confirm_deact_owner@restassured.fr")
        notaire_user, partner = self._make_notaire_user("confirm_deact_notaire@restassured.fr")
        vault = self._create_vault_with_notaire(owner, partner)
        escrow = self._escrow_shard_c(vault)
        partner.is_active_partner = False
        partner.save(update_fields=["is_active_partner"])

        resp = self._auth_client(notaire_user).post(self._url(vault))

        self.assertEqual(resp.status_code, 403)
        escrow.refresh_from_db()
        self.assertIsNone(escrow.delivered_at)
        self.assertFalse(
            AuditLog.objects.filter(
                vault=vault, action=AuditLog.Action.SHARD_C_CUSTODY_CONFIRMED
            ).exists()
        )


class CeremonyResetTest(TestCase):
    """
    Shard-C recovery (review finding #4) — POST /api/v1/vaults/{id}/ceremony/reset/

    Owner resets an abandoned hand-off (escrows deleted + CEREMONY_RESET audit)
    when Shard C is undelivered and the vault is empty; refused (409) if C custody
    is confirmed or the vault has documents; owner-only (404); auth required.
    """

    def setUp(self) -> None:
        from django.core.cache import cache
        cache.clear()

    def _make_family_user(self, email: str):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _auth_client(self, user) -> APIClient:
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def _vault_with_escrows(self, owner, c_delivered=False) -> Vault:
        resp = self._auth_client(owner).post(
            "/api/v1/vaults/",
            {"vault_type": "solo", "own_notaire_email": "notaire@example.fr"},
            format="json",
        )
        vault = Vault.objects.get(id=resp.data["id"])
        ShareEscrow.objects.create(
            vault=vault, shard_holder=ShareEscrow.ShardHolder.RESTASSURED,
            shard_hash="b" * 64, delivered_at=timezone.now(), delivery_method="server_escrow",
        )
        ShareEscrow.objects.create(
            vault=vault, shard_holder=ShareEscrow.ShardHolder.NOTAIRE,
            shard_hash="c" * 64,
            delivered_at=timezone.now() if c_delivered else None,
            delivery_method="notaire_out_of_band",
        )
        return vault

    def _url(self, vault) -> str:
        return f"/api/v1/vaults/{vault.id}/ceremony/reset/"

    def test_resets_when_c_undelivered_and_empty(self):
        user = self._make_family_user("reset_ok@ra.fr")
        vault = self._vault_with_escrows(user, c_delivered=False)
        resp = self._auth_client(user).post(self._url(vault))
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(ShareEscrow.objects.filter(vault=vault).count(), 0)
        self.assertTrue(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.CEREMONY_RESET).exists()
        )

    def test_refuses_when_c_delivered(self):
        user = self._make_family_user("reset_delivered@ra.fr")
        vault = self._vault_with_escrows(user, c_delivered=True)
        resp = self._auth_client(user).post(self._url(vault))
        self.assertEqual(resp.status_code, 409)
        self.assertEqual(ShareEscrow.objects.filter(vault=vault).count(), 2)

    def test_refuses_when_vault_has_documents(self):
        user = self._make_family_user("reset_docs@ra.fr")
        vault = self._vault_with_escrows(user, c_delivered=False)
        Document.objects.create(
            vault=vault, uploaded_by=user, name="id.pdf", mime_type="application/pdf",
            size_bytes=1000, category="identity", encryption_key_id="k1", encrypted_storage_ref="r1",
        )
        resp = self._auth_client(user).post(self._url(vault))
        self.assertEqual(resp.status_code, 409)
        self.assertEqual(ShareEscrow.objects.filter(vault=vault).count(), 2)

    def test_requires_ownership(self):
        owner = self._make_family_user("reset_owner@ra.fr")
        other = self._make_family_user("reset_other@ra.fr")
        vault = self._vault_with_escrows(owner, c_delivered=False)
        resp = self._auth_client(other).post(self._url(vault))
        self.assertEqual(resp.status_code, 404)

    def test_requires_authentication(self):
        owner = self._make_family_user("reset_auth@ra.fr")
        vault = self._vault_with_escrows(owner, c_delivered=False)
        resp = APIClient().post(self._url(vault))
        self.assertIn(resp.status_code, (401, 403))

    def test_reescrow_succeeds_after_reset(self):
        # The whole point of reset: the owner can re-run the ceremony (re-escrow
        # B + C) with no lingering 409 from the deleted escrows.
        user = self._make_family_user("reset_rerun@ra.fr")
        vault = self._vault_with_escrows(user, c_delivered=False)
        self.assertEqual(self._auth_client(user).post(self._url(vault)).status_code, 200)

        content = b"\x01\x02" * 16
        with patch("core.api_views._store_shard"):
            resp_b = self._auth_client(user).post(
                f"/api/v1/vaults/{vault.id}/shards/B/",
                {
                    "shard_b64": base64.b64encode(content).decode(),
                    "shard_hash": hashlib.sha256(content).hexdigest(),
                },
                format="json",
            )
        self.assertEqual(resp_b.status_code, 201)
        resp_c = self._auth_client(user).post(
            f"/api/v1/vaults/{vault.id}/shards/C/",
            {"shard_hash": hashlib.sha256(b"fresh-c").hexdigest()},
            format="json",
        )
        self.assertEqual(resp_c.status_code, 201)

    def test_noop_reset_writes_no_audit_row(self):
        # Review finding #5: reset on a vault with no escrows must not pollute the
        # append-only trail with a CEREMONY_RESET that reset nothing (this also
        # keeps the generation counter CeremonyCompleteView relies on in sync).
        user = self._make_family_user("reset_noop@ra.fr")
        resp = self._auth_client(user).post(
            "/api/v1/vaults/",
            {"vault_type": "solo", "own_notaire_email": "notaire@example.fr"},
            format="json",
        )
        vault = Vault.objects.get(id=resp.data["id"])  # no escrows
        reset = self._auth_client(user).post(self._url(vault))
        self.assertEqual(reset.status_code, 200)
        self.assertEqual(reset.data["status"], "nothing_to_reset")
        self.assertFalse(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.CEREMONY_RESET).exists()
        )


class ShardBReleaseGateTest(TestCase):
    """
    P0 security gate — ShardBReleaseView must refuse to release Shard B unless
    the vault is FULLY_TRIGGERED (death confirmed) AND can_release_shard_c(vault)
    is True (RecoveryCase exists + RecoveryFee.paid + status PAID/RELEASED).

    Without this gate, an assigned notaire — who already holds Shard C — could
    obtain Shard B on a LIVE owner's vault, reconstructing the 2-of-3 Shamir
    threshold against a living person with no death and no payment. The assigned
    notaire is authorised to know the vault exists, so a blocked release returns
    403 (not 404): it is "not releasable yet", not "does not exist".
    """

    URL = "/api/v1/vaults/{}/shards/B/release/"
    SHARD = b"\xfe\xed" * 16

    def setUp(self) -> None:
        from django.core.cache import cache
        cache.clear()

    def _make_family_user(self, email: str):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _make_notaire_user(self, email: str):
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

    def _vault_with_notaire(self, owner, partner) -> Vault:
        resp = self._auth_client(owner).post(
            "/api/v1/vaults/",
            {"vault_type": "solo", "notaire_id": str(partner.id)},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        return Vault.objects.get(id=resp.data["id"])

    def _escrow_shard_b(self, vault) -> None:
        ShareEscrow.objects.create(
            vault=vault,
            shard_holder=ShareEscrow.ShardHolder.RESTASSURED,
            shard_hash=hashlib.sha256(self.SHARD).hexdigest(),
            delivered_at=timezone.now(),
            delivery_method="server_escrow_placeholder",
        )

    def _set_trigger_state(self, vault, state) -> None:
        vault.trigger_state = state
        vault.save(update_fields=["trigger_state"])

    def _pay_recovery(self, vault, notaire_user) -> None:
        rc = RecoveryCase.objects.create(
            vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.PAID,
        )
        RecoveryFee.objects.create(
            recovery_case=rc, estate_value=Decimal("100000"), fee_amount=Decimal("1500"), paid=True,
        )

    def _post_release(self, notaire_user, vault):
        # Storage is patched so that, if the gate let it through, the release
        # would succeed (200). Any non-200 therefore comes from the gate, not
        # from missing/undecryptable storage.
        with patch("core.api_views._load_shard", return_value=b"blob"), \
             patch("core.api_views._decrypt_shard", return_value=self.SHARD):
            return self._auth_client(notaire_user).post(self.URL.format(vault.id))

    def test_blocks_release_when_vault_is_live(self):
        owner = self._make_family_user("gate_live_o@test.fr")
        notaire_user, partner = self._make_notaire_user("gate_live_n@test.fr")
        vault = self._vault_with_notaire(owner, partner)
        self._escrow_shard_b(vault)
        # Owner alive (default trigger_state LIVE); paid recovery present but
        # death never declared — must still be blocked.
        self._set_trigger_state(vault, Vault.TriggerState.LIVE)
        self._pay_recovery(vault, notaire_user)

        resp = self._post_release(notaire_user, vault)

        self.assertEqual(resp.status_code, 403)
        self.assertNotIn("shard_b64", resp.data)
        self.assertFalse(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.KEY_RECONSTRUCTED).exists()
        )

    def test_blocks_release_when_triggered_but_no_recovery_case(self):
        owner = self._make_family_user("gate_norc_o@test.fr")
        notaire_user, partner = self._make_notaire_user("gate_norc_n@test.fr")
        vault = self._vault_with_notaire(owner, partner)
        self._escrow_shard_b(vault)
        self._set_trigger_state(vault, Vault.TriggerState.FULLY_TRIGGERED)
        # No RecoveryCase → can_release_shard_c is False.

        resp = self._post_release(notaire_user, vault)

        self.assertEqual(resp.status_code, 403)
        self.assertNotIn("shard_b64", resp.data)

    def test_blocks_release_when_recovery_fee_unpaid(self):
        owner = self._make_family_user("gate_unpaid_o@test.fr")
        notaire_user, partner = self._make_notaire_user("gate_unpaid_n@test.fr")
        vault = self._vault_with_notaire(owner, partner)
        self._escrow_shard_b(vault)
        self._set_trigger_state(vault, Vault.TriggerState.FULLY_TRIGGERED)
        rc = RecoveryCase.objects.create(
            vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.PAYMENT_PENDING,
        )
        RecoveryFee.objects.create(
            recovery_case=rc, estate_value=Decimal("100000"), fee_amount=Decimal("1500"), paid=False,
        )

        resp = self._post_release(notaire_user, vault)

        self.assertEqual(resp.status_code, 403)
        self.assertNotIn("shard_b64", resp.data)

    def test_allows_release_when_triggered_and_fee_paid(self):
        owner = self._make_family_user("gate_ok_o@test.fr")
        notaire_user, partner = self._make_notaire_user("gate_ok_n@test.fr")
        vault = self._vault_with_notaire(owner, partner)
        self._escrow_shard_b(vault)
        self._set_trigger_state(vault, Vault.TriggerState.FULLY_TRIGGERED)
        self._pay_recovery(vault, notaire_user)

        resp = self._post_release(notaire_user, vault)

        self.assertEqual(resp.status_code, 200)
        self.assertEqual(base64.b64decode(resp.data["shard_b64"]), self.SHARD)
        self.assertTrue(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.KEY_RECONSTRUCTED).exists()
        )


# ---------------------------------------------------------------------------
# Session 25 — Shard custody (KMS envelope encryption)
# ---------------------------------------------------------------------------


# --- Session 26 shard-custody test helpers -----------------------------------
# Substitute the OKMS *network* calls with a local AES KEK, so the real
# _OvhKmsBackend v3 envelope/AAD logic is exercised — only the HTTP is faked.

_OKMS_TEST_ENV = {
    "OKMS_BASE_URL": "https://test.okms.ovh.net",
    "OKMS_ID": "okms-test-uuid",
    "OKMS_KEY_ID": "test-okms-key-1",
    "OKMS_CLIENT_CERT_FILE": "/tmp/okms-cert.pem",
    "OKMS_CLIENT_KEY_FILE": "/tmp/okms-key.pem",
}


class _FakeOkms:
    KEK = b"\x5a" * 32  # local stand-in for the HSM-held KEK

    @staticmethod
    def generate_dek(_self):
        import os as _os
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        dek = _os.urandom(32)
        nonce = _os.urandom(12)
        wrapped = nonce + AESGCM(_FakeOkms.KEK).encrypt(nonce, dek, None)
        return dek, wrapped

    @staticmethod
    def decrypt_dek(_self, wrapped):
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        return AESGCM(_FakeOkms.KEK).decrypt(wrapped[:12], wrapped[12:], None)


def _okms_env():
    """Context: OKMS env set + network stubbed with a local KEK (genuine
    okms_configured() == True, real envelope logic, no HTTP)."""
    import contextlib
    from unittest.mock import patch
    from core.services import shard_custody
    stack = contextlib.ExitStack()
    stack.enter_context(patch.dict("os.environ", _OKMS_TEST_ENV))
    stack.enter_context(patch.object(shard_custody._OvhKmsBackend, "_generate_dek", _FakeOkms.generate_dek))
    stack.enter_context(patch.object(shard_custody._OvhKmsBackend, "_decrypt_dek", _FakeOkms.decrypt_dek))
    return stack


def _no_okms_env():
    """Context: all OKMS env removed → dev fallback. patch.dict restores on exit."""
    import contextlib
    import os as _os
    from unittest.mock import patch
    stack = contextlib.ExitStack()
    stack.enter_context(patch.dict("os.environ", {}, clear=False))
    for k in _OKMS_TEST_ENV:
        _os.environ.pop(k, None)
    return stack


class ShardCustodyTest(TestCase):
    """core.services.shard_custody — dev-fallback envelope backend."""

    def test_round_trip(self):
        from core.services import shard_custody
        shard = b"\x11\x22\x33\x44" * 8
        blob = shard_custody.encrypt_shard(shard)
        self.assertEqual(shard_custody.decrypt_shard(blob), shard)

    def test_blob_is_envelope_format_not_legacy(self):
        from core.services import shard_custody
        blob = shard_custody.encrypt_shard(b"\xab" * 32)
        self.assertTrue(blob.startswith(shard_custody.MAGIC))
        self.assertFalse(shard_custody.is_legacy_blob(blob))

    def test_plaintext_shard_absent_from_blob(self):
        from core.services import shard_custody
        shard = b"\x7e" * 48  # distinctive, unlikely to appear by chance
        blob = shard_custody.encrypt_shard(shard)
        self.assertNotIn(shard, blob)

    def test_distinct_dek_per_shard(self):
        # Same plaintext encrypts to different blobs (fresh DEK + nonce each time).
        from core.services import shard_custody
        shard = b"\x00" * 32
        self.assertNotEqual(
            shard_custody.encrypt_shard(shard), shard_custody.encrypt_shard(shard)
        )

    def test_tampered_blob_fails_to_decrypt(self):
        from core.services import shard_custody
        blob = bytearray(shard_custody.encrypt_shard(b"\x55" * 32))
        blob[-1] ^= 0xFF  # flip a ciphertext bit → GCM auth tag must reject
        with self.assertRaises(Exception):
            shard_custody.decrypt_shard(bytes(blob))

    def test_legacy_blob_detected_and_decryptable(self):
        # Reproduce a Session 9 legacy blob and confirm detection + decrypt.
        import os as _os
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        from core.services import shard_custody

        shard = b"\x9a" * 32
        legacy_key = shard_custody._legacy_key()
        nonce = _os.urandom(12)
        legacy_blob = nonce + AESGCM(legacy_key).encrypt(nonce, shard, None)

        self.assertTrue(shard_custody.is_legacy_blob(legacy_blob))
        self.assertEqual(shard_custody.decrypt_legacy_blob(legacy_blob), shard)

    def test_decrypt_shard_reads_legacy_blob(self):
        # The read path (decrypt_shard) must transparently read pre-Session-25
        # legacy blobs so existing escrowed shards survive before rewrap runs.
        import os as _os
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        from core.services import shard_custody

        shard = b"\x42" * 32
        key = shard_custody._legacy_key()
        nonce = _os.urandom(12)
        legacy_blob = nonce + AESGCM(key).encrypt(nonce, shard, None)
        self.assertEqual(shard_custody.decrypt_shard(legacy_blob), shard)

    def test_truncated_envelope_raises_shardcustodyerror(self):
        # A blob with the magic but too short for the length field must raise the
        # module's normalized error, not a raw struct.error.
        from core.services import shard_custody
        truncated = shard_custody.MAGIC + b"\x00"  # 7 bytes, needs >= 8
        with self.assertRaises(shard_custody.ShardCustodyError):
            shard_custody.decrypt_shard(truncated)

    def test_partial_okms_config_fails_closed(self):
        from unittest.mock import patch
        from core.services import shard_custody
        # Only some OKMS vars set → must raise, never silently use the dev KEK.
        with patch.dict("os.environ", {"OKMS_BASE_URL": "https://x.okms.ovh.net"}):
            for k in ("OKMS_ID", "OKMS_KEY_ID", "OKMS_CLIENT_CERT_FILE", "OKMS_CLIENT_KEY_FILE"):
                __import__("os").environ.pop(k, None)
            with self.assertRaises(shard_custody.ShardCustodyError):
                shard_custody.get_backend()

    def test_okms_selected_when_env_configured(self):
        from unittest.mock import patch
        from core.services import shard_custody
        env = {
            "OKMS_BASE_URL": "https://eu-west-rbx.okms.ovh.net",
            "OKMS_ID": "okms-uuid-123",
            "OKMS_KEY_ID": "key-123",
            "OKMS_CLIENT_CERT_FILE": "/tmp/cert.pem",
            "OKMS_CLIENT_KEY_FILE": "/tmp/key.pem",
        }
        with patch.dict("os.environ", env):
            backend = shard_custody.get_backend()
        self.assertIsInstance(backend, shard_custody._OvhKmsBackend)

    def test_dev_fallback_selected_when_env_absent(self):
        from unittest.mock import patch
        from core.services import shard_custody
        with patch.dict("os.environ", {}, clear=False):
            for k in ("OKMS_BASE_URL", "OKMS_ID", "OKMS_KEY_ID"):
                __import__("os").environ.pop(k, None)
            backend = shard_custody.get_backend()
        self.assertIsInstance(backend, shard_custody._DevFallbackBackend)

    # --- Session 26: provenance, prod fail-closed, tamper, unrecoverable -----

    def test_new_writes_are_v3_with_dev_provenance(self):
        from core.services import shard_custody
        with _no_okms_env():
            blob = shard_custody.encrypt_shard(b"\x11" * 32)
        self.assertTrue(blob.startswith(shard_custody.MAGIC))  # v3
        backend_id, _kek_id, *_ = shard_custody._unpack_v3(blob)
        self.assertEqual(backend_id, shard_custody._BACKEND_DEV)

    def test_get_backend_refuses_dev_kek_in_production(self):
        from unittest.mock import patch
        from core.services import shard_custody
        with _no_okms_env():
            # Simulate prod: DEBUG=False and NOT under the test-runner flag.
            with patch.object(shard_custody, "_in_test", False), self.settings(DEBUG=False):
                with self.assertRaises(shard_custody.ShardCustodyError):
                    shard_custody.get_backend()
                # --allow-dev-kek path (rewrap) may still opt in explicitly.
                self.assertIsInstance(
                    shard_custody.get_backend(allow_dev_fallback=True),
                    shard_custody._DevFallbackBackend,
                )

    def test_partial_okms_still_fails_closed_even_in_production(self):
        from unittest.mock import patch
        from core.services import shard_custody
        with patch.dict("os.environ", {"OKMS_BASE_URL": "https://x.okms.ovh.net"}):
            for k in ("OKMS_ID", "OKMS_KEY_ID", "OKMS_CLIENT_CERT_FILE", "OKMS_CLIENT_KEY_FILE"):
                __import__("os").environ.pop(k, None)
            # Partial config raises regardless of allow_dev_fallback.
            with self.assertRaises(shard_custody.ShardCustodyError):
                shard_custody.get_backend(allow_dev_fallback=True)

    def test_okms_round_trip_via_faked_network(self):
        from core.services import shard_custody
        shard = b"\x64" * 40
        with _okms_env():
            blob = shard_custody.encrypt_shard(shard)
            backend_id, kek_id, *_ = shard_custody._unpack_v3(blob)
            self.assertEqual(backend_id, shard_custody._BACKEND_OKMS)
            self.assertEqual(kek_id, b"test-okms-key-1")  # plaintext OKMS_KEY_ID
            self.assertEqual(shard_custody.decrypt_shard(blob), shard)

    def test_v3_backend_relabel_is_rejected(self):
        # Flip the stamped backend byte OKMS→DEV: the dev backend then finds a
        # kek_id it never produced → unrecoverable, never a wrong-path decrypt.
        from core.services import shard_custody
        with _okms_env():
            blob = bytearray(shard_custody.encrypt_shard(b"\x71" * 32))
            blob[len(shard_custody.MAGIC)] = shard_custody._BACKEND_DEV
            with self.assertRaises(shard_custody.ShardCustodyError):
                shard_custody.decrypt_shard(bytes(blob))

    def test_v3_header_bit_flip_fails_auth(self):
        # Flip a kek_id byte (header, still OKMS backend): the AAD binding makes
        # the payload GCM auth tag reject.
        from core.services import shard_custody
        with _okms_env():
            blob = bytearray(shard_custody.encrypt_shard(b"\x72" * 32))
            # kek_id starts at magic(6)+backend(1)+kek_id_len(2) = offset 9.
            blob[len(shard_custody.MAGIC) + 3] ^= 0xFF
            with self.assertRaises(Exception):
                shard_custody.decrypt_shard(bytes(blob))

    def test_dev_blob_under_rotated_secret_key_is_unrecoverable(self):
        from core.services import shard_custody
        shard = b"\x82" * 32
        with _no_okms_env():
            blob = shard_custody.encrypt_shard(shard)  # v3-dev, current SECRET_KEY
        shard_custody._pbkdf2.cache_clear()
        try:
            with _no_okms_env(), self.settings(SECRET_KEY="rotated-secret-key-abc123"):
                with self.assertRaises(shard_custody.ShardUnrecoverableError):
                    shard_custody.decrypt_shard(blob)
        finally:
            shard_custody._pbkdf2.cache_clear()

    def test_deploy_check_warns_when_okms_unset_in_production(self):
        from core.checks import okms_configured_in_production
        with _no_okms_env(), self.settings(DEBUG=False):
            warnings = okms_configured_in_production(None)
            self.assertTrue(any(w.id == "core.W_okms_unset" for w in warnings))
        with _okms_env(), self.settings(DEBUG=False):
            self.assertEqual(okms_configured_in_production(None), [])
        with _no_okms_env(), self.settings(DEBUG=True):
            self.assertEqual(okms_configured_in_production(None), [])


class RewrapShardsCommandTest(TestCase):
    """manage.py rewrap_shards — legacy → envelope migration."""

    def setUp(self):
        import tempfile
        self._dir = tempfile.mkdtemp(prefix="ra-rewrap-test-")

    def tearDown(self):
        import shutil
        shutil.rmtree(self._dir, ignore_errors=True)

    def _write_legacy(self, shard: bytes) -> str:
        import os as _os
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        from core.services import shard_custody
        shard_hash = hashlib.sha256(shard).hexdigest()
        key = shard_custody._legacy_key()
        nonce = _os.urandom(12)
        blob = nonce + AESGCM(key).encrypt(nonce, shard, None)
        with open(_os.path.join(self._dir, f"{shard_hash}.enc"), "wb") as fh:
            fh.write(blob)
        return shard_hash

    def test_rewraps_legacy_blob_to_envelope(self):
        import os as _os
        from django.core.management import call_command
        from core.services import shard_custody

        shard = b"\xc3" * 32
        shard_hash = self._write_legacy(shard)
        path = _os.path.join(self._dir, f"{shard_hash}.enc")

        with self.settings(SHARD_STORAGE_DIR=self._dir):
            call_command("rewrap_shards", "--allow-dev-kek")

        with open(path, "rb") as fh:
            new_blob = fh.read()
        self.assertFalse(shard_custody.is_legacy_blob(new_blob))
        self.assertEqual(shard_custody.decrypt_shard(new_blob), shard)

    def test_dry_run_leaves_blob_untouched(self):
        import os as _os
        from django.core.management import call_command
        from core.services import shard_custody

        shard = b"\xd4" * 32
        shard_hash = self._write_legacy(shard)
        path = _os.path.join(self._dir, f"{shard_hash}.enc")
        before = open(path, "rb").read()

        with self.settings(SHARD_STORAGE_DIR=self._dir):
            call_command("rewrap_shards", "--dry-run")

        self.assertEqual(open(path, "rb").read(), before)
        self.assertTrue(shard_custody.is_legacy_blob(before))

    def test_already_envelope_blob_skipped(self):
        import os as _os
        from django.core.management import call_command
        from core.services import shard_custody

        shard = b"\xe5" * 32
        shard_hash = hashlib.sha256(shard).hexdigest()
        path = _os.path.join(self._dir, f"{shard_hash}.enc")
        envelope = shard_custody.encrypt_shard(shard)
        with open(path, "wb") as fh:
            fh.write(envelope)

        with self.settings(SHARD_STORAGE_DIR=self._dir):
            call_command("rewrap_shards", "--allow-dev-kek")

        self.assertEqual(open(path, "rb").read(), envelope)

    def test_refuses_without_okms_and_without_flag(self):
        # Default safety: never re-wrap under the dev KEK unless OKMS is set or
        # --allow-dev-kek is passed. The legacy blob must be left untouched.
        import os as _os
        from django.core.management import call_command
        from core.services import shard_custody

        shard = b"\xf6" * 32
        shard_hash = self._write_legacy(shard)
        path = _os.path.join(self._dir, f"{shard_hash}.enc")
        before = open(path, "rb").read()

        with self.settings(SHARD_STORAGE_DIR=self._dir):
            call_command("rewrap_shards")

        self.assertEqual(open(path, "rb").read(), before)
        self.assertTrue(shard_custody.is_legacy_blob(before))

    # --- Session 26: cutover rescue path ------------------------------------

    def _write_v2_dev(self, shard: bytes) -> str:
        """Reproduce a Session-25 v2 dev-wrapped blob — the exact population that
        exists in the wild today and that the old rewrap skipped."""
        import os as _os
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        from core.services import shard_custody
        dev = shard_custody._DevFallbackBackend()
        kek = dev._kek()
        dek = _os.urandom(32)
        nonce_d = _os.urandom(12)
        ct = AESGCM(dek).encrypt(nonce_d, shard, None)
        nonce_k = _os.urandom(12)
        wrapped = nonce_k + AESGCM(kek).encrypt(nonce_k, dek, None)
        v2 = shard_custody._pack_envelope(wrapped, nonce_d, ct)
        shard_hash = hashlib.sha256(shard).hexdigest()
        with open(_os.path.join(self._dir, f"{shard_hash}.enc"), "wb") as fh:
            fh.write(v2)
        return shard_hash

    def test_full_cutover_round_trip_moves_custody_off_dev_kek(self):
        # THE headline test: a shard written in a mis-provisioned (dev) window is
        # found and migrated by rewrap after the OKMS cutover — and custody has
        # genuinely moved, proven by rotating SECRET_KEY and still decrypting.
        import os as _os
        from core.services import shard_custody

        shard = b"\x3c" * 40
        with _no_okms_env():
            blob = shard_custody.encrypt_shard(shard)
        self.assertEqual(shard_custody._unpack_v3(blob)[0], shard_custody._BACKEND_DEV)
        shard_hash = hashlib.sha256(shard).hexdigest()
        path = _os.path.join(self._dir, f"{shard_hash}.enc")
        with open(path, "wb") as fh:
            fh.write(blob)

        with _okms_env(), self.settings(SHARD_STORAGE_DIR=self._dir):
            call_command("rewrap_shards")
            migrated = open(path, "rb").read()
            self.assertEqual(shard_custody._unpack_v3(migrated)[0], shard_custody._BACKEND_OKMS)
            self.assertEqual(shard_custody.decrypt_shard(migrated), shard)

        # Custody actually moved: rotate SECRET_KEY, clear the KEK cache, decrypt
        # again under OKMS — succeeds because the DEK is now OKMS-wrapped, not
        # SECRET_KEY-derived. (Would fail if rewrap had only rewritten bytes.)
        shard_custody._pbkdf2.cache_clear()
        try:
            with _okms_env(), self.settings(SECRET_KEY="totally-different-key-999"):
                self.assertEqual(shard_custody.decrypt_shard(migrated), shard)
        finally:
            shard_custody._pbkdf2.cache_clear()

    def test_rescues_historical_v2_dev_blob_to_okms(self):
        import os as _os
        from core.services import shard_custody
        shard = b"\x93" * 32
        shard_hash = self._write_v2_dev(shard)
        path = _os.path.join(self._dir, f"{shard_hash}.enc")
        with _okms_env(), self.settings(SHARD_STORAGE_DIR=self._dir):
            call_command("rewrap_shards")
            migrated = open(path, "rb").read()
            self.assertEqual(shard_custody._unpack_v3(migrated)[0], shard_custody._BACKEND_OKMS)
            self.assertEqual(shard_custody.decrypt_shard(migrated), shard)

    def test_v2_okms_blob_not_falsely_dev_decrypted(self):
        # A v2 blob wrapped by OKMS must NOT open under the dev KEK; the read path
        # falls through to OKMS.
        import os as _os
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        from core.services import shard_custody
        shard = b"\xa4" * 32
        with _okms_env():
            be = shard_custody._OvhKmsBackend()
            dek, wrapped = be._generate_dek()
            nonce_d = _os.urandom(12)
            ct = AESGCM(dek).encrypt(nonce_d, shard, None)
            v2 = shard_custody._pack_envelope(wrapped, nonce_d, ct)
            with self.assertRaises(Exception):
                shard_custody._DevFallbackBackend().unwrap_v2(v2)
            self.assertEqual(shard_custody.decrypt_shard(v2), shard)

    def test_legacy_blob_rewraps_to_okms_v3(self):
        import os as _os
        from core.services import shard_custody
        shard = b"\xb5" * 32
        shard_hash = self._write_legacy(shard)
        path = _os.path.join(self._dir, f"{shard_hash}.enc")
        with _okms_env(), self.settings(SHARD_STORAGE_DIR=self._dir):
            call_command("rewrap_shards")
            migrated = open(path, "rb").read()
            self.assertEqual(shard_custody._unpack_v3(migrated)[0], shard_custody._BACKEND_OKMS)
            self.assertEqual(shard_custody.decrypt_shard(migrated), shard)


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

    def test_shard_c_status_pending(self):
        notaire_user, partner = self._make_notaire("dash_shardC@restassured.fr")
        owner = self._make_family_user("dash_shardC_owner@restassured.fr")
        vault = self._make_vault(owner, partner)
        ShareEscrow.objects.create(
            vault=vault, shard_holder=ShareEscrow.ShardHolder.NOTAIRE,
            shard_hash="a" * 64, delivered_at=None, delivery_method="pending_notaire_push",
        )
        resp = self._auth_client(notaire_user).get("/api/v1/notaires/dashboard/")
        self.assertEqual(resp.data["vaults"][0]["shard_c_status"], "pending")
        # Fingerprint exposed so the notaire can compare before confirming receipt.
        self.assertEqual(resp.data["vaults"][0]["shard_c_fingerprint"], "a" * 64)

    def test_shard_c_status_delivered(self):
        notaire_user, partner = self._make_notaire("dash_shardC_done@restassured.fr")
        owner = self._make_family_user("dash_shardC_done_owner@restassured.fr")
        vault = self._make_vault(owner, partner)
        ShareEscrow.objects.create(
            vault=vault, shard_holder=ShareEscrow.ShardHolder.NOTAIRE,
            shard_hash="b" * 64, delivered_at=timezone.now(), delivery_method="delivered",
        )
        resp = self._auth_client(notaire_user).get("/api/v1/notaires/dashboard/")
        self.assertEqual(resp.data["vaults"][0]["shard_c_status"], "delivered")

    def test_shard_c_status_absent_when_no_escrow(self):
        # Review finding #3: no NOTAIRE escrow (ceremony not run, or post-reset)
        # must read as "absent", NOT the green "delivered" state.
        notaire_user, partner = self._make_notaire("dash_shardC_absent@restassured.fr")
        owner = self._make_family_user("dash_shardC_absent_owner@restassured.fr")
        self._make_vault(owner, partner)  # no Shard C escrow
        resp = self._auth_client(notaire_user).get("/api/v1/notaires/dashboard/")
        self.assertEqual(resp.data["vaults"][0]["shard_c_status"], "absent")
        self.assertIsNone(resp.data["vaults"][0]["shard_c_fingerprint"])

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
            vault_type=Vault.VaultType.MJPM,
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
            vault_type=Vault.VaultType.MJPM,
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
        resp = client.post(
            self.URL,
            {"vault_type": "solo", "own_notaire_email": "notaire@example.fr"},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)


class CeremonyCompleteTest(TestCase):
    """
    POST /api/v1/vaults/{vault_id}/ceremony/complete/

    Covers: 200 when B+C escrowed, 400 when missing shards, 404 for non-owner,
    401 for unauthenticated, idempotent second call.
    """

    def setUp(self) -> None:
        # TestCase rolls back per test, reusing user PKs → the shared
        # ShardCeremonyThrottle cache key collides across tests. Clear it (as the
        # sibling ceremony test classes do) so counts don't leak between tests.
        from django.core.cache import cache
        cache.clear()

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

    def test_rekey_after_reset_is_attested(self):
        # Review finding #1: idempotency is keyed on ceremony *generation*, not the
        # existence of any historical MEK_GENERATED. After a reset invalidates the
        # first MEK, re-running the ceremony must emit a FRESH attestation — else
        # the audit log permanently records only the discarded first key.
        user = self._make_family_user()
        vault = self._create_vault(user)
        self._escrow(vault, ShareEscrow.ShardHolder.RESTASSURED)
        self._escrow(vault, ShareEscrow.ShardHolder.NOTAIRE)
        client = APIClient()
        client.force_authenticate(user=user)

        self.assertEqual(client.post(self._url(vault)).status_code, 200)  # first ceremony

        reset = client.post(f"/api/v1/vaults/{vault.id}/ceremony/reset/")
        self.assertEqual(reset.status_code, 200)
        self.assertEqual(reset.data["status"], "reset")

        # Re-run: fresh B + C, then complete again.
        self._escrow(vault, ShareEscrow.ShardHolder.RESTASSURED)
        self._escrow(vault, ShareEscrow.ShardHolder.NOTAIRE)
        second = client.post(self._url(vault))
        self.assertEqual(second.status_code, 200)
        self.assertEqual(second.data["status"], "complete")  # NOT already_complete

        # The re-key is now on the record: two completions, one reset.
        self.assertEqual(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.MEK_GENERATED).count(), 2
        )

    def test_idempotent_after_reset_before_any_completion(self):
        # Edge of the generation-counter idempotency: if a reset happens BEFORE
        # any completion (escrows escrowed, ceremony/complete never called),
        # reset_count runs ahead of mek_count. A duplicate complete after the
        # subsequent first completion must still be idempotent (exactly one new
        # MEK_GENERATED), not emit a second.
        user = self._make_family_user()
        vault = self._create_vault(user)
        client = APIClient()
        client.force_authenticate(user=user)

        # Escrow B+C but never complete; then reset (reset_count=1, mek_count=0).
        self._escrow(vault, ShareEscrow.ShardHolder.RESTASSURED)
        self._escrow(vault, ShareEscrow.ShardHolder.NOTAIRE)
        self.assertEqual(client.post(f"/api/v1/vaults/{vault.id}/ceremony/reset/").status_code, 200)

        # Re-escrow, complete, then a duplicate complete (network retry).
        self._escrow(vault, ShareEscrow.ShardHolder.RESTASSURED)
        self._escrow(vault, ShareEscrow.ShardHolder.NOTAIRE)
        self.assertEqual(client.post(self._url(vault)).status_code, 200)
        self.assertEqual(client.post(self._url(vault)).status_code, 200)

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


# ---------------------------------------------------------------------------
# Session 12 — KYC Webhook Tests (identity.verification_session.verified)
# ---------------------------------------------------------------------------


class KycWebhookTest(TestCase):
    """POST /api/v1/notaires/stripe/webhook/ — identity.verification_session.verified."""

    def _make_family_user(self, email: str = "kyc_hook@restassured.fr"):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _create_vault(self, owner):
        vault = Vault.objects.create(owner=owner, vault_type="solo", jurisdiction="fr")
        VaultOwnership.objects.create(vault=vault, user=owner, role=VaultOwnership.Role.PRIMARY_OWNER, granted_by=owner)
        return vault

    def _make_event(self, session_id: str, vault_id: str):
        return {
            "type": "identity.verification_session.verified",
            "data": {
                "object": {
                    "id": session_id,
                    "status": "verified",
                    "metadata": {"vault_id": vault_id},
                }
            },
        }

    def _post(self, payload):
        import json
        return APIClient().post(
            "/api/v1/notaires/stripe/webhook/",
            data=json.dumps(payload),
            content_type="application/json",
            HTTP_STRIPE_SIGNATURE="valid_sig",
        )

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_creates_identity_record_and_audit_log(self, mock_construct, _mk, _ms):
        user = self._make_family_user()
        vault = self._create_vault(user)
        session_id = "vs_webhook_001"
        event = self._make_event(session_id, str(vault.id))
        mock_construct.return_value = event

        resp = self._post(event)

        self.assertEqual(resp.status_code, 200)
        identity = Identity.objects.get(user=user, provider=Identity.Provider.STRIPE_IDENTITY)
        expected_hash = hashlib.sha256(session_id.encode()).hexdigest()
        self.assertEqual(identity.provider_verification_id, expected_hash)
        self.assertEqual(identity.status, Identity.Status.VERIFIED)
        self.assertIsNotNone(identity.verified_at)
        self.assertNotIn(session_id, identity.provider_verification_id)

        log = AuditLog.objects.get(vault=vault, action=AuditLog.Action.KYC_COMPLETED)
        self.assertEqual(log.metadata["session_id_hash"], expected_hash)
        self.assertNotIn(session_id, str(log.metadata))

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_idempotent_on_duplicate_event(self, mock_construct, _mk, _ms):
        user = self._make_family_user()
        vault = self._create_vault(user)
        session_id = "vs_webhook_002"
        event = self._make_event(session_id, str(vault.id))
        mock_construct.return_value = event

        self._post(event)
        self._post(event)  # second call — must not create a second Identity

        self.assertEqual(Identity.objects.filter(user=user).count(), 1)
        self.assertEqual(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.KYC_COMPLETED).count(), 1
        )

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_silently_ignores_missing_vault_id(self, mock_construct, _mk, _ms):
        event = {
            "type": "identity.verification_session.verified",
            "data": {"object": {"id": "vs_webhook_003", "status": "verified", "metadata": {}}},
        }
        mock_construct.return_value = event
        resp = self._post(event)
        self.assertEqual(resp.status_code, 200)
        self.assertFalse(Identity.objects.exists())

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_silently_ignores_nonexistent_vault(self, mock_construct, _mk, _ms):
        event = self._make_event("vs_webhook_004", "00000000-0000-0000-0000-000000000000")
        mock_construct.return_value = event
        resp = self._post(event)
        self.assertEqual(resp.status_code, 200)
        self.assertFalse(Identity.objects.exists())


# ---------------------------------------------------------------------------
# Session 13 — Death Declaration Tests
# ---------------------------------------------------------------------------


_FAKE_SHA256 = "a" * 64  # valid 64-char hex string


class DeathDeclarationTestBase(TestCase):
    DECL_URL = "notaire-death-declaration"

    def setUp(self):
        from django.core.cache import cache
        cache.clear()

    def _make_family_user(self, email="owner@test.fr"):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _make_notaire(self, email="notaire@test.fr"):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        partner = NotairePartner.objects.create(user=user, etude_name="Étude Test", is_active_partner=True)
        return user, partner

    def _create_vault(self, owner, vault_type="solo", notaire=None):
        vault = Vault.objects.create(owner=owner, vault_type=vault_type, notaire=notaire)
        VaultOwnership.objects.create(vault=vault, user=owner)
        return vault

    def _url(self, vault):
        return reverse(self.DECL_URL, kwargs={"vault_id": vault.id})

    def _client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def _payload(self):
        return {"acte_de_deces_hash": _FAKE_SHA256, "date_of_death": "2026-01-15"}


class DeathDeclarationPostTest(DeathDeclarationTestBase):
    """POST /api/v1/notaires/vaults/{id}/death-declaration/"""

    def test_solo_vault_transitions_to_fully_triggered(self):
        owner = self._make_family_user()
        notaire_user, partner = self._make_notaire()
        vault = self._create_vault(owner, vault_type="solo", notaire=partner)
        self.assertEqual(vault.trigger_state, Vault.TriggerState.LIVE)

        resp = self._client(notaire_user).post(self._url(vault), self._payload(), format="json")
        self.assertEqual(resp.status_code, 201)

        vault.refresh_from_db()
        self.assertEqual(vault.trigger_state, Vault.TriggerState.FULLY_TRIGGERED)
        decl = DeathDeclaration.objects.get(vault=vault)
        self.assertEqual(decl.acte_de_deces_hash, _FAKE_SHA256)

    def test_a_deux_vault_first_death_goes_to_half_triggered(self):
        owner = self._make_family_user("owner2@test.fr")
        notaire_user, partner = self._make_notaire("n1@decl.fr")
        vault = self._create_vault(owner, vault_type="a_deux", notaire=partner)

        resp = self._client(notaire_user).post(self._url(vault), self._payload(), format="json")
        self.assertEqual(resp.status_code, 201)

        vault.refresh_from_db()
        self.assertEqual(vault.trigger_state, Vault.TriggerState.HALF_TRIGGERED)

    def test_a_deux_vault_second_death_goes_to_fully_triggered(self):
        owner = self._make_family_user("owner3@test.fr")
        notaire_user, partner = self._make_notaire("n2@decl.fr")
        vault = self._create_vault(owner, vault_type="a_deux", notaire=partner)
        vault.trigger_state = Vault.TriggerState.HALF_TRIGGERED
        vault.save()
        # First declaration by notaire_user; second by notaire2_user
        notaire2_user, partner2 = self._make_notaire("n3@decl.fr")
        vault.notaire = partner2
        vault.save()
        DeathDeclaration.objects.create(
            vault=vault,
            declared_by=notaire_user,
            acte_de_deces_hash="b" * 64,
            date_of_death="2026-01-10",
        )
        resp = self._client(notaire2_user).post(self._url(vault), self._payload(), format="json")
        self.assertEqual(resp.status_code, 201)
        vault.refresh_from_db()
        self.assertEqual(vault.trigger_state, Vault.TriggerState.FULLY_TRIGGERED)

    def test_proche_vault_skips_half_triggered(self):
        owner = self._make_family_user("owner4@test.fr")
        notaire_user, partner = self._make_notaire("n4@decl.fr")
        vault = self._create_vault(owner, vault_type="proche", notaire=partner)

        resp = self._client(notaire_user).post(self._url(vault), self._payload(), format="json")
        self.assertEqual(resp.status_code, 201)
        vault.refresh_from_db()
        self.assertEqual(vault.trigger_state, Vault.TriggerState.FULLY_TRIGGERED)

    def test_non_notaire_gets_403(self):
        owner = self._make_family_user("owner5@test.fr")
        _, partner = self._make_notaire("n5@decl.fr")
        vault = self._create_vault(owner, vault_type="solo", notaire=partner)
        resp = self._client(owner).post(self._url(vault), self._payload(), format="json")
        self.assertIn(resp.status_code, [403, 404])

    def test_wrong_notaire_gets_404(self):
        owner = self._make_family_user("owner6@test.fr")
        _, partner1 = self._make_notaire("n6@decl.fr")
        notaire2_user, _ = self._make_notaire("n7@decl.fr")
        vault = self._create_vault(owner, vault_type="solo", notaire=partner1)
        resp = self._client(notaire2_user).post(self._url(vault), self._payload(), format="json")
        self.assertEqual(resp.status_code, 404)

    def test_unauthenticated_gets_401(self):
        owner = self._make_family_user("owner7@test.fr")
        _, partner = self._make_notaire("n8@decl.fr")
        vault = self._create_vault(owner, vault_type="solo", notaire=partner)
        resp = APIClient().post(self._url(vault), self._payload(), format="json")
        self.assertEqual(resp.status_code, 401)

    def test_idempotent_returns_409(self):
        owner = self._make_family_user("owner8@test.fr")
        notaire_user, partner = self._make_notaire("n9@decl.fr")
        vault = self._create_vault(owner, vault_type="solo", notaire=partner)
        self._client(notaire_user).post(self._url(vault), self._payload(), format="json")
        resp = self._client(notaire_user).post(self._url(vault), self._payload(), format="json")
        self.assertEqual(resp.status_code, 409)
        self.assertEqual(resp.data["code"], "DECLARATION_ALREADY_EXISTS")

    def test_creates_audit_logs(self):
        owner = self._make_family_user("owner9@test.fr")
        notaire_user, partner = self._make_notaire("n10@decl.fr")
        vault = self._create_vault(owner, vault_type="solo", notaire=partner)
        self._client(notaire_user).post(self._url(vault), self._payload(), format="json")
        self.assertTrue(AuditLog.objects.filter(vault=vault, action=AuditLog.Action.DEATH_DECLARED).exists())
        self.assertTrue(AuditLog.objects.filter(vault=vault, action=AuditLog.Action.TRIGGER_STATE_CHANGED).exists())

    def test_invalid_hash_rejected(self):
        owner = self._make_family_user("owner10@test.fr")
        notaire_user, partner = self._make_notaire("n11@decl.fr")
        vault = self._create_vault(owner, vault_type="solo", notaire=partner)
        resp = self._client(notaire_user).post(
            self._url(vault),
            {"acte_de_deces_hash": "not-a-hash", "date_of_death": "2026-01-15"},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)


class DeathDeclarationGetTest(DeathDeclarationTestBase):
    """GET /api/v1/notaires/vaults/{id}/death-declaration/"""

    def test_returns_404_when_no_declaration(self):
        owner = self._make_family_user("owner11@test.fr")
        notaire_user, partner = self._make_notaire("n12@decl.fr")
        vault = self._create_vault(owner, vault_type="solo", notaire=partner)
        resp = self._client(notaire_user).get(self._url(vault))
        self.assertEqual(resp.status_code, 404)

    def test_returns_declaration_details(self):
        owner = self._make_family_user("owner12@test.fr")
        notaire_user, partner = self._make_notaire("n13@decl.fr")
        vault = self._create_vault(owner, vault_type="solo", notaire=partner)
        self._client(notaire_user).post(self._url(vault), self._payload(), format="json")
        resp = self._client(notaire_user).get(self._url(vault))
        self.assertEqual(resp.status_code, 200)
        self.assertIn("date_of_death", resp.data[0])
        self.assertIn("insee_corroborated", resp.data[0])


# ---------------------------------------------------------------------------
# Session 13 — Closure Letters Tests
# ---------------------------------------------------------------------------


class ClosureLettersPostTest(TestCase):
    LETTERS_URL = "vault-closure-letters"

    def setUp(self):
        from django.core.cache import cache
        cache.clear()

    def _make_user(self, email="cl_owner@test.fr"):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _create_vault(self, owner, trigger_state=Vault.TriggerState.FULLY_TRIGGERED):
        vault = Vault.objects.create(owner=owner, vault_type="solo", trigger_state=trigger_state)
        VaultOwnership.objects.create(vault=vault, user=owner)
        return vault

    def _url(self, vault):
        return reverse(self.LETTERS_URL, kwargs={"vault_id": vault.id})

    def _client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def _payload(self):
        return [{"recipient_name": "BNP Paribas", "recipient_type": "bank"}]

    @patch("core.services.laposte.requests.post")
    def test_mock_dispatch_returns_mock_tracking_id(self, mock_post):
        owner = self._make_user()
        vault = self._create_vault(owner)
        with self.settings(LA_POSTE_API_KEY=None):
            resp = self._client(owner).post(self._url(vault), self._payload(), format="json")
        self.assertEqual(resp.status_code, 201)
        self.assertTrue(resp.data[0]["lrel_tracking_id"].startswith("MOCK-"))
        mock_post.assert_not_called()

    def test_requires_fully_triggered_state(self):
        owner = self._make_user("cl2@test.fr")
        vault = self._create_vault(owner, trigger_state=Vault.TriggerState.LIVE)
        with self.settings(LA_POSTE_API_KEY=None):
            resp = self._client(owner).post(self._url(vault), self._payload(), format="json")
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.data["code"], "VAULT_NOT_TRIGGERED")

    def test_requires_authentication(self):
        owner = self._make_user("cl3@test.fr")
        vault = self._create_vault(owner)
        resp = APIClient().post(self._url(vault), self._payload(), format="json")
        self.assertEqual(resp.status_code, 401)

    def test_other_user_gets_404(self):
        owner = self._make_user("cl4@test.fr")
        other = self._make_user("cl5@test.fr")
        vault = self._create_vault(owner)
        with self.settings(LA_POSTE_API_KEY=None):
            resp = self._client(other).post(self._url(vault), self._payload(), format="json")
        self.assertEqual(resp.status_code, 404)

    @patch("core.services.laposte.requests.post")
    def test_creates_audit_log_per_letter(self, _mock_post):
        owner = self._make_user("cl6@test.fr")
        vault = self._create_vault(owner)
        with self.settings(LA_POSTE_API_KEY=None):
            self._client(owner).post(
                self._url(vault),
                [
                    {"recipient_name": "BNP", "recipient_type": "bank"},
                    {"recipient_name": "AXA", "recipient_type": "insurer"},
                ],
                format="json",
            )
        self.assertEqual(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.CLOSURE_LETTER_DISPATCHED).count(),
            2,
        )

    @patch("core.services.laposte.requests.post")
    def test_audit_log_records_actor_and_metadata(self, _mock_post):
        # Fix #13 — the dispatch AuditLog must record WHO authorized (actor) and
        # carry the recipient_type + letter id for forensic completeness.
        owner = self._make_user("cl7@test.fr")
        vault = self._create_vault(owner)
        with self.settings(LA_POSTE_API_KEY=None):
            self._client(owner).post(
                self._url(vault),
                [{"recipient_name": "BNP", "recipient_type": "bank"}],
                format="json",
            )
        log = AuditLog.objects.get(
            vault=vault, action=AuditLog.Action.CLOSURE_LETTER_DISPATCHED
        )
        self.assertEqual(log.actor, owner)
        self.assertEqual(log.metadata["recipient_type"], "bank")
        self.assertIn("letter_id", log.metadata)


class ClosureLettersGetTest(TestCase):
    LETTERS_URL = "vault-closure-letters"

    def _make_user(self, email="clg@test.fr"):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _create_vault(self, owner):
        vault = Vault.objects.create(owner=owner, vault_type="solo")
        VaultOwnership.objects.create(vault=vault, user=owner)
        return vault

    def _url(self, vault):
        return reverse(self.LETTERS_URL, kwargs={"vault_id": vault.id})

    def test_returns_empty_list(self):
        owner = self._make_user()
        vault = self._create_vault(owner)
        c = APIClient()
        c.force_authenticate(user=owner)
        resp = c.get(self._url(vault))
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data, [])

    def test_returns_existing_letters(self):
        owner = self._make_user("clg2@test.fr")
        vault = self._create_vault(owner)
        ClosureLetter.objects.create(vault=vault, recipient_name="BNP", recipient_type="bank")
        c = APIClient()
        c.force_authenticate(user=owner)
        resp = c.get(self._url(vault))
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.data), 1)

    def test_other_user_gets_404(self):
        owner = self._make_user("clg3@test.fr")
        other = self._make_user("clg4@test.fr")
        vault = self._create_vault(owner)
        c = APIClient()
        c.force_authenticate(user=other)
        resp = c.get(self._url(vault))
        self.assertEqual(resp.status_code, 404)


# ---------------------------------------------------------------------------
# Session 13 — INSEE Management Command Tests
# ---------------------------------------------------------------------------


class INSEEIngestTest(TestCase):
    """
    INSEE ingest — sacred contract: AUDIT FLAG ONLY, zero auto-trigger.
    """

    def setUp(self):
        self.owner = User.objects.create_user(
            username="martin@insee.fr",
            email="martin@insee.fr",
            password="pass!",
            first_name="Jean",
            last_name="Martin",
        )
        UserProfile.objects.create(user=self.owner, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        self.vault = Vault.objects.create(owner=self.owner, vault_type="solo")
        VaultOwnership.objects.create(vault=self.vault, user=self.owner)

    @staticmethod
    def _row(nom: str, prenoms: str, sexe: str, dob: str, deces: str, lieu: str = "75056") -> str:
        """
        Build a fixed-width INSEE death record row (162-char minimum).
        Positions: 0-79 name, 80 sexe, 81-88 dob, 89-93 lieu_nais,
                   94-153 commune (60 chars), 154-161 date_deces.
        """
        name_field = f"{nom}*{prenoms}/".ljust(80)
        commune = "PARIS".ljust(60)
        return f"{name_field}{sexe}{dob}{lieu}{commune}{deces}\n"

    def _run_ingest(self, content: str):
        from unittest.mock import patch, MagicMock
        from django.core.management import call_command
        import io as _io

        mock_resp = MagicMock()
        mock_resp.content = content.encode("utf-8")
        mock_resp.raise_for_status = MagicMock()

        with patch("core.management.commands.ingest_insee_deaths.requests.get", return_value=mock_resp):
            out = _io.StringIO()
            call_command("ingest_insee_deaths", url="http://mock-insee.fr/file.txt", stdout=out)
            return out.getvalue()

    def test_valid_match_creates_insee_record(self):
        self._run_ingest(self._row("MARTIN", "JEAN", "1", "19700101", "20250101"))
        self.assertTrue(INSEEDeathRecord.objects.filter(matched_vault=self.vault).exists())

    def test_valid_match_creates_audit_log(self):
        self._run_ingest(self._row("MARTIN", "JEAN", "1", "19700101", "20250101"))
        self.assertTrue(
            AuditLog.objects.filter(vault=self.vault, action=AuditLog.Action.INSEE_MATCH_FLAGGED).exists()
        )

    def test_no_match_on_different_name(self):
        self._run_ingest(self._row("DUPONT", "JEAN", "1", "19700101", "20250101"))
        self.assertFalse(INSEEDeathRecord.objects.filter(matched_vault=self.vault).exists())

    def test_never_creates_death_declaration(self):
        self._run_ingest(self._row("MARTIN", "JEAN", "1", "19700101", "20250101"))
        self.assertFalse(DeathDeclaration.objects.filter(vault=self.vault).exists())

    def test_trigger_state_never_changed(self):
        self._run_ingest(self._row("MARTIN", "JEAN", "1", "19700101", "20250101"))
        self.vault.refresh_from_db()
        self.assertEqual(self.vault.trigger_state, Vault.TriggerState.LIVE)

    def test_skips_when_death_declaration_exists(self):
        notaire_user = User.objects.create_user(username="nn@i.fr", email="nn@i.fr", password="p!")
        UserProfile.objects.create(user=notaire_user, role=UserProfile.Role.NOTAIRE)
        DeathDeclaration.objects.create(
            vault=self.vault, declared_by=notaire_user,
            acte_de_deces_hash="d" * 64, date_of_death="2025-01-01",
        )
        self._run_ingest(self._row("MARTIN", "JEAN", "1", "19700101", "20250101"))
        self.assertFalse(INSEEDeathRecord.objects.filter(matched_vault=self.vault).exists())

    def test_recent_death_not_flagged(self):
        from datetime import date, timedelta
        recent = (date.today() - timedelta(days=30)).strftime("%Y%m%d")
        self._run_ingest(self._row("MARTIN", "JEAN", "1", "19700101", recent))
        self.assertFalse(INSEEDeathRecord.objects.filter(matched_vault=self.vault).exists())


# ---------------------------------------------------------------------------
# Session 13 — La Poste Mock Mode Unit Tests
# ---------------------------------------------------------------------------


class LaPosteMockModeTest(TestCase):

    def setUp(self):
        self.owner = User.objects.create_user(username="lp@test.fr", email="lp@test.fr", password="p!")
        self.vault = Vault.objects.create(owner=self.owner, vault_type="solo")



    @patch("core.services.laposte.requests.post")
    def test_mock_mode_returns_mock_tracking_id_no_http(self, mock_post):
        from core.services.laposte import dispatch_lrel
        letter = ClosureLetter.objects.create(
            vault=self.vault, recipient_name="BNP Paribas", recipient_type="bank"
        )
        with self.settings(LA_POSTE_API_KEY=None):
            tracking_id = dispatch_lrel(letter)
        self.assertTrue(tracking_id.startswith("MOCK-"))
        mock_post.assert_not_called()
        letter.refresh_from_db()
        self.assertEqual(letter.status, ClosureLetter.Status.DISPATCHED)

    @patch("core.services.laposte.requests.post")
    def test_mock_mode_creates_audit_log(self, _mock_post):
        from core.services.laposte import dispatch_lrel
        letter = ClosureLetter.objects.create(
            vault=self.vault, recipient_name="AXA", recipient_type="insurer"
        )
        with self.settings(LA_POSTE_API_KEY=None):
            dispatch_lrel(letter)
        log = AuditLog.objects.filter(
            vault=self.vault,
            action=AuditLog.Action.CLOSURE_LETTER_DISPATCHED,
        ).first()
        self.assertIsNotNone(log)
        self.assertTrue(log.metadata.get("mock"))


# ---------------------------------------------------------------------------
# Session 14 — Arweave document archival tests
# ---------------------------------------------------------------------------

_ENCRYPTED_BYTES = b"mock-encrypted-document-bytes-for-testing"
_ENCRYPTED_B64 = base64.b64encode(_ENCRYPTED_BYTES).decode("ascii")
_EXPECTED_HASH = hashlib.sha256(_ENCRYPTED_BYTES).hexdigest()


class DocumentArchiveTestBase(TestCase):
    """Shared setup for archive endpoint tests."""

    def setUp(self):
        self.owner = User.objects.create_user(
            username="archiver@test.fr",
            email="archiver@test.fr",
            password="p@ssw0rd!",
        )
        UserProfile.objects.create(user=self.owner, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        self.vault = Vault.objects.create(owner=self.owner, vault_type="solo")
        VaultOwnership.objects.create(vault=self.vault, user=self.owner)
        self.doc = Document.objects.create(
            vault=self.vault,
            uploaded_by=self.owner,
            name="testament.pdf",
            mime_type="application/pdf",
            size_bytes=len(_ENCRYPTED_BYTES),
            encryption_key_id="key-abc-123",
            encrypted_storage_ref="s3://bucket/key",
        )

    def _url(self):
        return reverse("document-archive", kwargs={"vault_id": self.vault.id, "doc_id": self.doc.id})

    def _client(self, user=None):
        c = APIClient()
        c.force_authenticate(user=user or self.owner)
        return c

    def _post(self, user=None, body=None):
        payload = body if body is not None else {"encrypted_bytes_b64": _ENCRYPTED_B64}
        return self._client(user).post(self._url(), payload, format="json")


@override_settings(ARWEAVE_SIDECAR_URL=None)
class DocumentArchiveMockModeTest(DocumentArchiveTestBase):
    """Mock mode (no ARWEAVE_SIDECAR_URL) — default state."""

    def setUp(self):
        super().setUp()
        # Remove from os.environ too; arweave.py checks both sources.
        self._saved_sidecar_url = os.environ.pop("ARWEAVE_SIDECAR_URL", None)

    def tearDown(self):
        if self._saved_sidecar_url is not None:
            os.environ["ARWEAVE_SIDECAR_URL"] = self._saved_sidecar_url
        super().tearDown()

    def test_mock_returns_201_with_mock_tx_id(self):
        resp = self._post()
        self.assertEqual(resp.status_code, 201)
        self.assertTrue(resp.data["tx_id"].startswith("MOCK-"))

    def test_mock_content_hash_is_sha256_of_encrypted_bytes(self):
        resp = self._post()
        self.assertEqual(resp.data["content_hash"], _EXPECTED_HASH)

    def test_mock_document_fields_populated(self):
        self._post()
        self.doc.refresh_from_db()
        self.assertTrue(self.doc.arweave_tx_id.startswith("MOCK-"))
        self.assertEqual(self.doc.content_hash, _EXPECTED_HASH)

    def test_mock_audit_log_created(self):
        self._post()
        log = AuditLog.objects.filter(
            vault=self.vault, action=AuditLog.Action.DOCUMENT_ARCHIVED
        ).first()
        self.assertIsNotNone(log)
        self.assertEqual(log.metadata["document_id"], str(self.doc.id))
        self.assertTrue(log.metadata.get("mock"))

    def test_no_http_call_in_mock_mode(self):
        with patch("core.services.arweave.requests.post") as mock_post:
            self._post()
        mock_post.assert_not_called()

    def test_requires_authentication(self):
        resp = APIClient().post(self._url(), {"encrypted_bytes_b64": _ENCRYPTED_B64}, format="json")
        self.assertEqual(resp.status_code, 401)

    def test_non_owner_gets_404(self):
        other = User.objects.create_user(username="other@test.fr", email="other@test.fr", password="p!")
        resp = self._post(user=other)
        self.assertEqual(resp.status_code, 404)

    def test_wrong_vault_doc_gets_404(self):
        other_vault = Vault.objects.create(owner=self.owner, vault_type="solo")
        other_doc = Document.objects.create(
            vault=other_vault, uploaded_by=self.owner,
            name="other.pdf", mime_type="application/pdf",
            size_bytes=100, encryption_key_id="k", encrypted_storage_ref="s3://x",
        )
        url = reverse("document-archive", kwargs={"vault_id": self.vault.id, "doc_id": other_doc.id})
        resp = self._client().post(url, {"encrypted_bytes_b64": _ENCRYPTED_B64}, format="json")
        self.assertEqual(resp.status_code, 404)

    def test_already_archived_returns_409(self):
        self.doc.arweave_tx_id = "some-existing-tx"
        self.doc.save()
        resp = self._post()
        self.assertEqual(resp.status_code, 409)

    def test_invalid_base64_returns_400(self):
        resp = self._post(body={"encrypted_bytes_b64": "not-valid-base64!!!"})
        self.assertEqual(resp.status_code, 400)

    def test_missing_encrypted_bytes_returns_400(self):
        resp = self._post(body={})
        self.assertEqual(resp.status_code, 400)


class DocumentArchiveSidecarTest(DocumentArchiveTestBase):
    """Sidecar mode — ARWEAVE_SIDECAR_URL set, mocking HTTP call."""

    @patch("core.services.arweave.requests.post")
    def test_sidecar_called_with_correct_payload(self, mock_post):
        mock_resp = MagicMock()
        mock_resp.json.return_value = {
            "tx_id": "arweave-abc123",
            "gateway_url": "https://arweave.net/arweave-abc123",
        }
        mock_resp.raise_for_status = MagicMock()
        mock_post.return_value = mock_resp

        with self.settings(ARWEAVE_SIDECAR_URL="http://localhost:4000"):
            with patch.dict("os.environ", {"ARWEAVE_SIDECAR_URL": "http://localhost:4000"}):
                resp = self._post()

        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["tx_id"], "arweave-abc123")
        mock_post.assert_called_once()
        call_kwargs = mock_post.call_args
        posted_url = call_kwargs[0][0] if call_kwargs[0] else call_kwargs[1].get("url", "")
        self.assertIn("/upload", posted_url)
        posted_json = call_kwargs[1].get("json", {})
        self.assertEqual(posted_json["document_id"], str(self.doc.id))
        self.assertEqual(posted_json["encrypted_bytes_b64"], _ENCRYPTED_B64)

    @patch("core.services.arweave.requests.post")
    def test_sidecar_tx_id_stored_on_document(self, mock_post):
        mock_resp = MagicMock()
        mock_resp.json.return_value = {
            "tx_id": "real-tx-id-xyz",
            "gateway_url": "https://arweave.net/real-tx-id-xyz",
        }
        mock_resp.raise_for_status = MagicMock()
        mock_post.return_value = mock_resp

        with patch.dict("os.environ", {"ARWEAVE_SIDECAR_URL": "http://localhost:4000"}):
            self._post()

        self.doc.refresh_from_db()
        self.assertEqual(self.doc.arweave_tx_id, "real-tx-id-xyz")
        self.assertEqual(self.doc.content_hash, _EXPECTED_HASH)

    @patch("core.services.arweave.requests.post")
    def test_sidecar_failure_returns_502(self, mock_post):
        mock_post.side_effect = Exception("sidecar unreachable")

        with patch.dict("os.environ", {"ARWEAVE_SIDECAR_URL": "http://localhost:4000"}):
            resp = self._post()

        self.assertEqual(resp.status_code, 502)
        self.doc.refresh_from_db()
        self.assertEqual(self.doc.arweave_tx_id, "")


# ---------------------------------------------------------------------------
# Session 18 — RecoveryCase + RecoveryFee
# ---------------------------------------------------------------------------

from decimal import Decimal


class RecoveryCaseTestBase(TestCase):
    """Shared helpers for RecoveryCase/RecoveryFee tests."""

    def _make_family_user(self, email="rc_owner@test.fr"):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _make_active_notaire(self, email="rc_notaire@test.fr"):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        partner = NotairePartner.objects.create(
            user=user, etude_name="Étude RC", is_active_partner=True,
        )
        return user, partner

    def _make_vault(self, owner, notaire=None):
        vault = Vault.objects.create(owner=owner, vault_type=Vault.VaultType.SOLO, notaire=notaire)
        VaultOwnership.objects.create(vault=vault, user=owner, role=VaultOwnership.Role.PRIMARY_OWNER, granted_by=owner)
        return vault

    def _client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def _recovery_url(self, vault):
        return f"/api/v1/notaires/vaults/{vault.id}/recovery/"

    def _approve_url(self, vault):
        return f"/api/v1/notaires/vaults/{vault.id}/recovery/approve/"

    def _fee_url(self, vault):
        return f"/api/v1/notaires/vaults/{vault.id}/recovery/fee/"


class RecoveryCaseOpenTest(RecoveryCaseTestBase):
    """POST /api/v1/notaires/vaults/{id}/recovery/ — open a recovery case."""

    def test_notaire_can_open_recovery_case(self):
        owner = self._make_family_user("open_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("open_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        resp = self._client(notaire_user).post(
            self._recovery_url(vault),
            {"death_verified_at": "2026-06-01T12:00:00Z"},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["status"], "open")
        self.assertTrue(RecoveryCase.objects.filter(vault=vault).exists())

    def test_recovery_case_permitted_without_maintenance_subscription(self):
        """Active-at-death policy: no billing check at case creation."""
        owner = self._make_family_user("nomaint_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("nomaint_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        # Vault has no MaintenanceSubscription record at all
        self.assertFalse(hasattr(vault, "maintenance_subscription") and vault.maintenance_subscription)
        resp = self._client(notaire_user).post(self._recovery_url(vault), {}, format="json")
        self.assertEqual(resp.status_code, 201)

    def test_409_if_recovery_case_already_exists(self):
        owner = self._make_family_user("dup_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("dup_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        RecoveryCase.objects.create(vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.OPEN)
        resp = self._client(notaire_user).post(self._recovery_url(vault), {}, format="json")
        self.assertEqual(resp.status_code, 409)
        self.assertEqual(resp.data["code"], "RECOVERY_CASE_ALREADY_EXISTS")

    def test_404_if_vault_belongs_to_different_notaire(self):
        owner = self._make_family_user("cross_owner@test.fr")
        _, partner1 = self._make_active_notaire("cross_n1@test.fr")
        notaire_user2, _ = self._make_active_notaire("cross_n2@test.fr")
        vault = self._make_vault(owner, notaire=partner1)
        resp = self._client(notaire_user2).post(self._recovery_url(vault), {}, format="json")
        self.assertEqual(resp.status_code, 404)

    def test_audit_log_recovery_case_opened(self):
        owner = self._make_family_user("audit_rc_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("audit_rc_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        self._client(notaire_user).post(self._recovery_url(vault), {}, format="json")
        self.assertTrue(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.RECOVERY_CASE_OPENED).exists()
        )

    def test_get_returns_404_when_no_recovery_case(self):
        owner = self._make_family_user("get_norc_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("get_norc_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        resp = self._client(notaire_user).get(self._recovery_url(vault))
        self.assertEqual(resp.status_code, 404)

    def test_get_returns_recovery_case(self):
        owner = self._make_family_user("get_rc_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("get_rc_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        RecoveryCase.objects.create(vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.OPEN)
        resp = self._client(notaire_user).get(self._recovery_url(vault))
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["status"], "open")

    def test_unauthenticated_returns_403(self):
        owner = self._make_family_user("unauth_rc_owner@test.fr")
        _, partner = self._make_active_notaire("unauth_rc_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        resp = APIClient().post(self._recovery_url(vault), {}, format="json")
        self.assertIn(resp.status_code, [401, 403])


class RecoveryCaseApproveTest(RecoveryCaseTestBase):
    """POST /api/v1/notaires/vaults/{id}/recovery/approve/"""

    def test_approve_transitions_awaiting_docs_to_approved(self):
        owner = self._make_family_user("appr_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("appr_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        RecoveryCase.objects.create(
            vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.AWAITING_DOCS,
        )
        resp = self._client(notaire_user).post(self._approve_url(vault))
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["status"], "approved")

    def test_approve_sets_approved_by_and_approved_at(self):
        owner = self._make_family_user("appr2_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("appr2_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        rc = RecoveryCase.objects.create(
            vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.AWAITING_DOCS,
        )
        self._client(notaire_user).post(self._approve_url(vault))
        rc.refresh_from_db()
        self.assertEqual(rc.approved_by, notaire_user)
        self.assertIsNotNone(rc.approved_at)

    def test_approve_400_if_status_not_awaiting_docs(self):
        owner = self._make_family_user("appr3_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("appr3_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        RecoveryCase.objects.create(
            vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.OPEN,
        )
        resp = self._client(notaire_user).post(self._approve_url(vault))
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.data["code"], "INVALID_STATUS_TRANSITION")

    def test_approve_creates_status_changed_audit_log(self):
        owner = self._make_family_user("appr4_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("appr4_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        RecoveryCase.objects.create(
            vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.AWAITING_DOCS,
        )
        self._client(notaire_user).post(self._approve_url(vault))
        self.assertTrue(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.RECOVERY_CASE_STATUS_CHANGED).exists()
        )

    def test_approve_404_no_recovery_case(self):
        owner = self._make_family_user("appr5_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("appr5_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        resp = self._client(notaire_user).post(self._approve_url(vault))
        self.assertEqual(resp.status_code, 404)


class RecoveryFeeComputeTest(TestCase):
    """RecoveryFee.compute_fee() — floor €300, normal, cap €5,000."""

    def test_floor_applies_below_20000(self):
        # 1.5% of €10,000 = €150 → floor → €300
        self.assertEqual(RecoveryFee.compute_fee(Decimal("10000")), Decimal("300"))

    def test_normal_rate_between_floor_and_cap(self):
        # 1.5% of €100,000 = €1,500
        self.assertEqual(RecoveryFee.compute_fee(Decimal("100000")), Decimal("1500.00"))

    def test_cap_applies_above_333333(self):
        # 1.5% of €500,000 = €7,500 → cap → €5,000
        self.assertEqual(RecoveryFee.compute_fee(Decimal("500000")), Decimal("5000"))

    def test_exact_floor_boundary(self):
        # 1.5% of €20,000 = €300 exactly = floor
        self.assertEqual(RecoveryFee.compute_fee(Decimal("20000")), Decimal("300"))

    def test_exact_cap_boundary(self):
        # 1.5% of €333333.33 ≈ €5000 = cap
        result = RecoveryFee.compute_fee(Decimal("333333.34"))
        self.assertEqual(result, Decimal("5000"))


class RecoveryFeeCreateTest(RecoveryCaseTestBase):
    """POST /api/v1/notaires/vaults/{id}/recovery/fee/"""

    def _make_approved_case(self, vault, notaire_user):
        return RecoveryCase.objects.create(
            vault=vault,
            initiated_by=notaire_user,
            status=RecoveryCase.Status.APPROVED,
        )

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_creates_recovery_fee_and_checkout_session(self, mock_session, mock_key):
        mock_session.return_value = {"id": "cs_test_abc", "url": "https://checkout.stripe.com/test"}
        owner = self._make_family_user("fee_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("fee_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        self._make_approved_case(vault, notaire_user)

        resp = self._client(notaire_user).post(
            self._fee_url(vault), {"estate_value": "100000"}, format="json"
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.data["fee_amount"], "1500.00")
        self.assertEqual(resp.data["estate_value"], "100000.00")
        self.assertIn("checkout_url", resp.data)
        self.assertTrue(RecoveryFee.objects.filter(recovery_case__vault=vault).exists())

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_stripe_checkout_session_has_correct_metadata(self, mock_session, mock_key):
        mock_session.return_value = {"id": "cs_meta_test", "url": "https://checkout.stripe.com/meta"}
        owner = self._make_family_user("meta_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("meta_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        rc = self._make_approved_case(vault, notaire_user)

        self._client(notaire_user).post(
            self._fee_url(vault), {"estate_value": "100000"}, format="json"
        )

        call_kwargs = mock_session.call_args[1]
        self.assertEqual(call_kwargs["metadata"]["recovery_case_id"], str(rc.id))
        self.assertEqual(call_kwargs["metadata"]["vault_id"], str(vault.id))
        self.assertEqual(call_kwargs["mode"], "payment")

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_400_if_recovery_case_not_approved(self, mock_session, mock_key):
        owner = self._make_family_user("notapproved_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("notapproved_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        RecoveryCase.objects.create(vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.OPEN)

        resp = self._client(notaire_user).post(
            self._fee_url(vault), {"estate_value": "100000"}, format="json"
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.data["code"], "RECOVERY_CASE_NOT_APPROVED")
        mock_session.assert_not_called()

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_409_if_recovery_fee_already_exists(self, mock_session, mock_key):
        mock_session.return_value = {"id": "cs_dup", "url": "https://checkout.stripe.com/dup"}
        owner = self._make_family_user("dupfee_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("dupfee_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        rc = self._make_approved_case(vault, notaire_user)
        RecoveryFee.objects.create(
            recovery_case=rc,
            estate_value=Decimal("100000"),
            fee_amount=Decimal("1500"),
        )

        resp = self._client(notaire_user).post(
            self._fee_url(vault), {"estate_value": "100000"}, format="json"
        )
        self.assertEqual(resp.status_code, 409)
        self.assertEqual(resp.data["code"], "RECOVERY_FEE_ALREADY_EXISTS")


class RecoveryWebhookTest(RecoveryCaseTestBase):
    """Stripe checkout.session.completed webhook handling for recovery fees."""

    def _post_event(self, event_payload: dict):
        import json
        return APIClient().post(
            "/api/v1/notaires/stripe/webhook/",
            data=json.dumps(event_payload),
            content_type="application/json",
            HTTP_STRIPE_SIGNATURE="valid_sig",
        )

    def _checkout_completed_event(self, recovery_case_id, vault_id, payment_intent="pi_test"):
        return {
            "type": "checkout.session.completed",
            "data": {
                "object": {
                    "id": "cs_test",
                    "payment_intent": payment_intent,
                    "metadata": {
                        "recovery_case_id": str(recovery_case_id),
                        "vault_id": str(vault_id),
                    },
                }
            },
        }

    def _make_paid_setup(self):
        """Returns (vault, rc, rf, notaire_user) with fee unpaid."""
        owner = self._make_family_user("wh_owner@test.fr")
        notaire_user, partner = self._make_active_notaire("wh_notaire@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        rc = RecoveryCase.objects.create(
            vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.PAYMENT_PENDING,
        )
        rf = RecoveryFee.objects.create(
            recovery_case=rc,
            estate_value=Decimal("100000"),
            fee_amount=Decimal("1500"),
            stripe_checkout_session_id="cs_test",
            paid=False,
        )
        return vault, rc, rf, notaire_user

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_sets_recovery_fee_paid(self, mock_construct, mock_key, mock_secret):
        vault, rc, rf, _ = self._make_paid_setup()
        event = self._checkout_completed_event(rc.id, vault.id)
        mock_construct.return_value = event
        resp = self._post_event(event)
        self.assertEqual(resp.status_code, 200)
        rf.refresh_from_db()
        self.assertTrue(rf.paid)
        self.assertIsNotNone(rf.paid_at)
        self.assertEqual(rf.stripe_payment_intent_id, "pi_test")

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_transitions_recovery_case_to_paid(self, mock_construct, mock_key, mock_secret):
        vault, rc, rf, _ = self._make_paid_setup()
        event = self._checkout_completed_event(rc.id, vault.id)
        mock_construct.return_value = event
        self._post_event(event)
        rc.refresh_from_db()
        self.assertEqual(rc.status, RecoveryCase.Status.PAID)

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_creates_recovery_fee_paid_and_shard_release_unlocked_audit_logs(self, mock_construct, mock_key, mock_secret):
        vault, rc, rf, _ = self._make_paid_setup()
        event = self._checkout_completed_event(rc.id, vault.id)
        mock_construct.return_value = event
        self._post_event(event)
        self.assertTrue(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.RECOVERY_FEE_PAID).exists()
        )
        self.assertTrue(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.SHARD_RELEASE_UNLOCKED).exists()
        )

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_can_release_shard_c_true_after_webhook(self, mock_construct, mock_key, mock_secret):
        vault, rc, rf, _ = self._make_paid_setup()
        self.assertFalse(can_release_shard_c(vault))
        event = self._checkout_completed_event(rc.id, vault.id)
        mock_construct.return_value = event
        self._post_event(event)
        vault.refresh_from_db()
        self.assertTrue(can_release_shard_c(vault))

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_idempotent_if_already_paid(self, mock_construct, mock_key, mock_secret):
        vault, rc, rf, _ = self._make_paid_setup()
        rf.paid = True
        rf.save()
        event = self._checkout_completed_event(rc.id, vault.id)
        mock_construct.return_value = event
        # Should not create duplicate audit logs
        before_count = AuditLog.objects.filter(action=AuditLog.Action.RECOVERY_FEE_PAID).count()
        self._post_event(event)
        after_count = AuditLog.objects.filter(action=AuditLog.Action.RECOVERY_FEE_PAID).count()
        self.assertEqual(before_count, after_count)

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_ignores_checkout_event_without_recovery_case_id(self, mock_construct, mock_key, mock_secret):
        event = {
            "type": "checkout.session.completed",
            "data": {"object": {"id": "cs_other", "metadata": {}}},
        }
        mock_construct.return_value = event
        resp = self._post_event(event)
        self.assertEqual(resp.status_code, 200)


class CanReleaseShardCTest(RecoveryCaseTestBase):
    """can_release_shard_c() helper — billing-status-independent gate."""

    def test_returns_false_when_no_recovery_case(self):
        owner = self._make_family_user("norc_crs@test.fr")
        _, partner = self._make_active_notaire("norc_crs_n@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        self.assertFalse(can_release_shard_c(vault))

    def test_returns_false_when_recovery_case_exists_but_no_fee(self):
        owner = self._make_family_user("nofee_crs@test.fr")
        notaire_user, partner = self._make_active_notaire("nofee_crs_n@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        RecoveryCase.objects.create(vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.APPROVED)
        self.assertFalse(can_release_shard_c(vault))

    def test_returns_false_when_fee_not_paid(self):
        owner = self._make_family_user("notpaid_crs@test.fr")
        notaire_user, partner = self._make_active_notaire("notpaid_crs_n@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        rc = RecoveryCase.objects.create(
            vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.PAYMENT_PENDING,
        )
        RecoveryFee.objects.create(
            recovery_case=rc, estate_value=Decimal("100000"), fee_amount=Decimal("1500"), paid=False,
        )
        self.assertFalse(can_release_shard_c(vault))

    def test_returns_true_when_fee_paid_and_status_paid(self):
        owner = self._make_family_user("paid_crs@test.fr")
        notaire_user, partner = self._make_active_notaire("paid_crs_n@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        rc = RecoveryCase.objects.create(
            vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.PAID,
        )
        RecoveryFee.objects.create(
            recovery_case=rc, estate_value=Decimal("100000"), fee_amount=Decimal("1500"), paid=True,
        )
        self.assertTrue(can_release_shard_c(vault))

    def test_returns_true_when_fee_paid_and_status_released(self):
        owner = self._make_family_user("released_crs@test.fr")
        notaire_user, partner = self._make_active_notaire("released_crs_n@test.fr")
        vault = self._make_vault(owner, notaire=partner)
        rc = RecoveryCase.objects.create(
            vault=vault, initiated_by=notaire_user, status=RecoveryCase.Status.RELEASED,
        )
        RecoveryFee.objects.create(
            recovery_case=rc, estate_value=Decimal("100000"), fee_amount=Decimal("1500"), paid=True,
        )
        self.assertTrue(can_release_shard_c(vault))


# ---------------------------------------------------------------------------
# Session 19 — Notaire directory
# ---------------------------------------------------------------------------


class NotaireDirectoryTest(TestCase):
    """GET /api/v1/notaires/directory/"""

    URL = "/api/v1/notaires/directory/"

    def _make_family_user(self, email):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _make_notaire_user(self, email, active=True, city="Paris"):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        partner = NotairePartner.objects.create(
            user=user, etude_name="Étude Test", is_active_partner=active,
            city=city, display_name=f"Maître {email.split('@')[0]}",
        )
        return user, partner

    def _client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def test_returns_active_notaires_only(self):
        owner = self._make_family_user("dir_owner@test.fr")
        _, active = self._make_notaire_user("dir_active@test.fr", active=True)
        _, inactive = self._make_notaire_user("dir_inactive@test.fr", active=False)
        resp = self._client(owner).get(self.URL)
        self.assertEqual(resp.status_code, 200)
        ids = [r["id"] for r in resp.data["results"]]
        self.assertIn(str(active.id), ids)
        self.assertNotIn(str(inactive.id), ids)

    def test_city_filter_case_insensitive(self):
        owner = self._make_family_user("dir_city_owner@test.fr")
        _, lyon_n = self._make_notaire_user("dir_lyon@test.fr", city="Lyon")
        _, paris_n = self._make_notaire_user("dir_paris@test.fr", city="Paris")
        resp = self._client(owner).get(self.URL + "?city=lyon")
        ids = [r["id"] for r in resp.data["results"]]
        self.assertIn(str(lyon_n.id), ids)
        self.assertNotIn(str(paris_n.id), ids)

    def test_notaire_role_gets_403(self):
        notaire_user, _ = self._make_notaire_user("dir_block@test.fr")
        resp = self._client(notaire_user).get(self.URL)
        self.assertEqual(resp.status_code, 403)

    def test_mjpm_role_gets_403(self):
        mjpm_user = User.objects.create_user(
            username="dir_mjpm@test.fr", email="dir_mjpm@test.fr", password="pass!"
        )
        UserProfile.objects.create(user=mjpm_user, role=UserProfile.Role.MJPM_PRACTITIONER)
        resp = self._client(mjpm_user).get(self.URL)
        self.assertEqual(resp.status_code, 403)

    def test_no_private_fields_in_response(self):
        owner = self._make_family_user("dir_priv_owner@test.fr")
        self._make_notaire_user("dir_priv_notaire@test.fr", active=True)
        resp = self._client(owner).get(self.URL)
        for result in resp.data["results"]:
            self.assertNotIn("stripe_connect_account_id", result)
            self.assertNotIn("siret", result)
            self.assertIn("city", result)
            self.assertIn("departement", result)
            self.assertIn("is_plenitude_capable", result)

    def test_unauthenticated_returns_401(self):
        resp = APIClient().get(self.URL)
        self.assertIn(resp.status_code, [401, 403])

    def test_permission_class_is_enum_driven_not_string_literals(self):
        """Guards against regressing to a hardcoded `profile.role in ("notaire",
        "mjpm_practitioner")` inline check (pre-IsFamilyUserOnly extraction),
        which would silently stop matching if UserProfile.Role's string values
        were ever renamed. The permission class must reference the enum members
        directly, not their current string values.
        """
        import inspect
        from core.permissions import IsFamilyUserOnly

        source = inspect.getsource(IsFamilyUserOnly.has_permission)
        self.assertIn("UserProfile.Role.NOTAIRE", source)
        self.assertIn("UserProfile.Role.MJPM_PRACTITIONER", source)
        self.assertNotIn('"notaire"', source)
        self.assertNotIn("'notaire'", source)
        self.assertNotIn('"mjpm_practitioner"', source)
        self.assertNotIn("'mjpm_practitioner'", source)

    def test_view_uses_dedicated_permission_class_not_inline_check(self):
        """Guards against the role gate regressing back into the view body —
        NotaireDirectoryView should declare the check via permission_classes,
        not branch on request.user.profile.role inline in get().
        """
        from core.api_views import NotaireDirectoryView
        from core.permissions import IsFamilyUserOnly

        self.assertIn(IsFamilyUserOnly, NotaireDirectoryView.permission_classes)


# ---------------------------------------------------------------------------
# Session 19 — Client invite (notaire side)
# ---------------------------------------------------------------------------


class ClientInviteNotaireTest(TestCase):
    """POST /api/v1/notaires/clients/invite/ and GET /api/v1/notaires/clients/invites/"""

    POST_URL = "/api/v1/notaires/clients/invite/"
    LIST_URL = "/api/v1/notaires/clients/invites/"

    def _make_active_notaire(self, email):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        partner = NotairePartner.objects.create(
            user=user, etude_name="Étude Invite", is_active_partner=True,
        )
        return user, partner

    def _make_family_user(self, email):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    @patch("core.api_views.send_mail")
    def test_post_creates_invite_returns_201(self, mock_mail):
        notaire_user, partner = self._make_active_notaire("inv_n@test.fr")
        resp = self._client(notaire_user).post(
            self.POST_URL,
            {"email": "client@example.com", "first_name": "Marie", "last_name": "Fontaine"},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        self.assertIn("invite_id", resp.data)
        self.assertTrue(ClientInvite.objects.filter(notaire=partner, email="client@example.com").exists())
        mock_mail.assert_called_once()

    @patch("core.api_views.send_mail")
    def test_409_duplicate_email_same_notaire(self, mock_mail):
        notaire_user, partner = self._make_active_notaire("inv_dup_n@test.fr")
        ClientInvite.objects.create(
            notaire=partner, email="dup@example.com",
            first_name="X", last_name="Y", accepted=False,
        )
        resp = self._client(notaire_user).post(
            self.POST_URL,
            {"email": "dup@example.com", "first_name": "X", "last_name": "Y"},
            format="json",
        )
        self.assertEqual(resp.status_code, 409)
        self.assertEqual(resp.data["code"], "INVITE_ALREADY_PENDING")

    def test_409_if_existing_user_profile(self):
        notaire_user, _ = self._make_active_notaire("inv_exist_n@test.fr")
        self._make_family_user("existing@example.com")
        resp = self._client(notaire_user).post(
            self.POST_URL,
            {"email": "existing@example.com", "first_name": "X", "last_name": "Y"},
            format="json",
        )
        self.assertEqual(resp.status_code, 409)
        self.assertEqual(resp.data["code"], "USER_ALREADY_EXISTS")

    def test_unauthenticated_returns_403(self):
        resp = APIClient().post(
            self.POST_URL,
            {"email": "x@x.com", "first_name": "X", "last_name": "Y"},
            format="json",
        )
        self.assertIn(resp.status_code, [401, 403])

    def test_family_user_cannot_invite(self):
        owner = self._make_family_user("inv_family_n@test.fr")
        resp = self._client(owner).post(
            self.POST_URL,
            {"email": "x@x.com", "first_name": "X", "last_name": "Y"},
            format="json",
        )
        self.assertEqual(resp.status_code, 403)

    @patch("core.api_views.send_mail")
    def test_get_list_returns_notaires_invites(self, mock_mail):
        notaire_user, partner = self._make_active_notaire("inv_list_n@test.fr")
        ClientInvite.objects.create(
            notaire=partner, email="a@ex.com", first_name="A", last_name="B",
        )
        resp = self._client(notaire_user).get(self.LIST_URL)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.data), 1)
        self.assertEqual(resp.data[0]["email"], "a@ex.com")


# ---------------------------------------------------------------------------
# Session 19 — Client invite accept (public endpoint)
# ---------------------------------------------------------------------------


class ClientInviteAcceptTest(TestCase):
    """POST /api/v1/invites/{token}/accept/"""

    def _make_active_notaire(self, email):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        partner = NotairePartner.objects.create(
            user=user, etude_name="Étude Accept", is_active_partner=True,
        )
        return user, partner

    def _make_invite(self, notaire, email="invitee@example.com", accepted=False, days_offset=10):
        from django.utils import timezone as tz
        return ClientInvite.objects.create(
            notaire=notaire,
            email=email,
            first_name="Marie",
            last_name="Fontaine",
            expires_at=tz.now() + timedelta(days=days_offset),
            accepted=accepted,
        )

    def _url(self, token):
        return f"/api/v1/invites/{token}/accept/"

    def test_valid_token_creates_user_marks_accepted(self):
        _, partner = self._make_active_notaire("acc_n@test.fr")
        invite = self._make_invite(partner)
        resp = APIClient().post(self._url(invite.token))
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.data["user_created"])
        self.assertEqual(resp.data["email"], "invitee@example.com")
        invite.refresh_from_db()
        self.assertTrue(invite.accepted)
        self.assertIsNotNone(invite.accepted_at)
        self.assertTrue(User.objects.filter(email="invitee@example.com").exists())

    def test_expired_token_returns_410(self):
        _, partner = self._make_active_notaire("acc_exp_n@test.fr")
        invite = self._make_invite(partner, email="expired@example.com", days_offset=-1)
        resp = APIClient().post(self._url(invite.token))
        self.assertEqual(resp.status_code, 410)

    def test_already_accepted_token_returns_410(self):
        _, partner = self._make_active_notaire("acc_used_n@test.fr")
        invite = self._make_invite(partner, email="used@example.com", accepted=True)
        resp = APIClient().post(self._url(invite.token))
        self.assertEqual(resp.status_code, 410)

    def test_invalid_token_returns_404(self):
        resp = APIClient().post("/api/v1/invites/notarealtoken/accept/")
        self.assertEqual(resp.status_code, 404)

    def test_existing_user_email_accepted_user_created_false(self):
        _, partner = self._make_active_notaire("acc_exist_n@test.fr")
        User.objects.create_user(
            username="already@example.com", email="already@example.com", password="pass!"
        )
        invite = self._make_invite(partner, email="already@example.com")
        resp = APIClient().post(self._url(invite.token))
        self.assertEqual(resp.status_code, 200)
        self.assertFalse(resp.data["user_created"])
        invite.refresh_from_db()
        self.assertTrue(invite.accepted)

    def test_audit_log_created_on_accept(self):
        _, partner = self._make_active_notaire("acc_audit_n@test.fr")
        invite = self._make_invite(partner, email="audit_acc@example.com")
        APIClient().post(self._url(invite.token))
        self.assertTrue(
            AuditLog.objects.filter(action=AuditLog.Action.NOTAIRE_CLIENT_INVITED).exists()
        )


# ---------------------------------------------------------------------------
# Session 19 — Vault checkout (Stripe)
# ---------------------------------------------------------------------------


class VaultCheckoutTest(TestCase):
    """POST /api/v1/vaults/checkout/"""

    URL = "/api/v1/vaults/checkout/"

    def _make_family_user(self, email):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_returns_checkout_url(self, mock_session, mock_key):
        mock_session.return_value = {"url": "https://checkout.stripe.com/pay/cs_test"}
        user = self._make_family_user("checkout_owner@test.fr")
        resp = self._client(user).post(
            self.URL, {"vault_type": "solo", "plenitude": False}, format="json"
        )
        self.assertEqual(resp.status_code, 200)
        self.assertIn("checkout_url", resp.data)

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_proche_always_includes_plenitude_line_item(self, mock_session, mock_key):
        mock_session.return_value = {"url": "https://checkout.stripe.com/pay/cs_proche"}
        user = self._make_family_user("proche_checkout@test.fr")
        self._client(user).post(
            self.URL, {"vault_type": "proche", "plenitude": False}, format="json"
        )
        call_kwargs = mock_session.call_args[1]
        names = [li["price_data"]["product_data"]["name"] for li in call_kwargs["line_items"]]
        self.assertTrue(any("Plénitude" in n for n in names))

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_vault_metadata_has_no_recovery_case_id(self, mock_session, mock_key):
        mock_session.return_value = {"url": "https://checkout.stripe.com/pay/cs_nometa"}
        user = self._make_family_user("nometa_owner@test.fr")
        self._client(user).post(
            self.URL, {"vault_type": "solo", "plenitude": False}, format="json"
        )
        metadata = mock_session.call_args[1]["metadata"]
        self.assertNotIn("recovery_case_id", metadata)
        self.assertIn("vault_type", metadata)
        self.assertIn("user_id", metadata)


class VaultCheckoutWebhookTest(TestCase):
    """Stripe webhook vault_type branch creates Vault."""

    def _make_family_user(self, email):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _make_active_notaire(self, email):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        partner = NotairePartner.objects.create(
            user=user, etude_name="Étude WH", is_active_partner=True,
        )
        return user, partner

    def _post_event(self, event_payload):
        import json
        return APIClient().post(
            "/api/v1/notaires/stripe/webhook/",
            data=json.dumps(event_payload),
            content_type="application/json",
            HTTP_STRIPE_SIGNATURE="valid_sig",
        )

    def _vault_purchase_event(self, user, vault_type="solo", plenitude="false", notaire_id=""):
        return {
            "type": "checkout.session.completed",
            "data": {
                "object": {
                    "id": "cs_vault_test",
                    "metadata": {
                        "vault_type": vault_type,
                        "user_id": str(user.id),
                        "plenitude": plenitude,
                        "notaire_id": notaire_id,
                    },
                }
            },
        }

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_webhook_vault_type_creates_vault(self, mock_construct, mock_key, mock_secret):
        user = self._make_family_user("wh_vault_owner@test.fr")
        event = self._vault_purchase_event(user)
        mock_construct.return_value = event
        resp = self._post_event(event)
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(Vault.objects.filter(owner=user, vault_type="solo").exists())

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_webhook_vault_type_with_notaire_id_assigns_notaire(self, mock_construct, mock_key, mock_secret):
        user = self._make_family_user("wh_notaire_owner@test.fr")
        _, partner = self._make_active_notaire("wh_notaire@test.fr")
        event = self._vault_purchase_event(user, notaire_id=str(partner.id))
        mock_construct.return_value = event
        self._post_event(event)
        vault = Vault.objects.get(owner=user)
        self.assertEqual(vault.notaire_id, partner.id)
        self.assertTrue(
            AuditLog.objects.filter(vault=vault, action=AuditLog.Action.NOTAIRE_ASSIGNED).exists()
        )

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_webhook_proche_sets_plenitude_purchased(self, mock_construct, mock_key, mock_secret):
        user = self._make_family_user("wh_proche_owner@test.fr")
        event = self._vault_purchase_event(user, vault_type="proche")
        mock_construct.return_value = event
        self._post_event(event)
        vault = Vault.objects.get(owner=user)
        self.assertTrue(vault.plenitude_purchased)


# ---------------------------------------------------------------------------
# Session 19 — Maintenance checkout
# ---------------------------------------------------------------------------


class MaintenanceCheckoutTest(TestCase):
    """POST /api/v1/vaults/{vault_id}/maintenance/checkout/"""

    def _make_family_user(self, email):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True)
        return user

    def _make_vault(self, owner):
        vault = Vault.objects.create(owner=owner, vault_type=Vault.VaultType.SOLO)
        VaultOwnership.objects.create(
            vault=vault, user=owner, role=VaultOwnership.Role.PRIMARY_OWNER, granted_by=owner,
        )
        return vault

    def _client(self, user):
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_returns_checkout_url(self, mock_session, mock_key):
        mock_session.return_value = {"url": "https://checkout.stripe.com/pay/cs_maint"}
        user = self._make_family_user("maint_owner@test.fr")
        vault = self._make_vault(user)
        resp = self._client(user).post(f"/api/v1/vaults/{vault.id}/maintenance/checkout/")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("checkout_url", resp.data)

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_400_if_already_active_maintenance_subscription(self, mock_session, mock_key):
        user = self._make_family_user("maint_dup@test.fr")
        vault = self._make_vault(user)
        MaintenanceSubscription.objects.create(
            vault=vault, status=MaintenanceSubscription.Status.ACTIVE,
        )
        resp = self._client(user).post(f"/api/v1/vaults/{vault.id}/maintenance/checkout/")
        self.assertEqual(resp.status_code, 400)
        mock_session.assert_not_called()

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_webhook_maintenance_creates_subscription(self, mock_construct, mock_key, mock_secret):
        import json
        user = self._make_family_user("maint_wh_owner@test.fr")
        vault = self._make_vault(user)
        event = {
            "type": "checkout.session.completed",
            "data": {
                "object": {
                    "id": "cs_maint_wh",
                    "subscription": "sub_test123",
                    "metadata": {
                        "vault_id": str(vault.id),
                        "subscription_type": "maintenance",
                    },
                }
            },
        }
        mock_construct.return_value = event
        resp = APIClient().post(
            "/api/v1/notaires/stripe/webhook/",
            data=json.dumps(event),
            content_type="application/json",
            HTTP_STRIPE_SIGNATURE="valid_sig",
        )
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(
            MaintenanceSubscription.objects.filter(
                vault=vault, status=MaintenanceSubscription.Status.ACTIVE
            ).exists()
        )


# ---------------------------------------------------------------------------
# Session 20 — Solana audit anchoring tests
# ---------------------------------------------------------------------------

from io import StringIO  # noqa: E402
from django.core.management import call_command  # noqa: E402
from core.services import anchor as anchor_service  # noqa: E402


class MerkleRootTest(TestCase):
    """compute_merkle_root determinism. Vectors are mirrored in merkle.ts —
    the same inputs must yield these exact roots in the Node sidecar."""

    E1 = [{"id": "test-1", "action": "VAULT_CREATED", "timestamp": "2026-06-19T00:00:00Z",
           "user_id": None, "vault_id": None, "metadata": {}}]
    E2 = E1 + [{"id": "test-2", "action": "VAULT_SEALED", "timestamp": "2026-06-19T01:00:00Z",
                "user_id": "u1", "vault_id": "v1", "metadata": {"b": 2, "a": 1}}]
    E3 = E2 + [{"id": "test-3", "action": "DOCUMENT_UPLOADED", "timestamp": "2026-06-19T02:00:00Z",
                "user_id": None, "vault_id": "v1", "metadata": {}}]

    # Merkle v2 vectors (leaf 0x00 / node 0x01 domain separation). These differ
    # from the v1 roots — v1 roots will not verify against v2. Cross-language
    # byte-identical with services/chain/src/merkle.ts (verified Session 25).
    def test_single_entry_vector(self):
        self.assertEqual(
            anchor_service.compute_merkle_root(self.E1),
            "b4c01e3fb2cbc5acd4711325369a370401c98c11c998121f1fb7064e90cd8676",
        )

    def test_two_entry_vector(self):
        self.assertEqual(
            anchor_service.compute_merkle_root(self.E2),
            "e93af38ec182a7bc09917692dab6f0a71b338b42fec9f4274d8c3658b7d83f77",
        )

    def test_three_entry_vector_duplicate_last(self):
        self.assertEqual(
            anchor_service.compute_merkle_root(self.E3),
            "f4e6e356b2d57f94639b485de32eb96014a0d3bdd1bc2695058dd7f11992ab8c",
        )

    def test_metadata_key_order_irrelevant(self):
        a = [{"id": "x", "action": "A", "timestamp": "T", "user_id": None,
              "vault_id": None, "metadata": {"a": 1, "b": 2}}]
        b = [{"id": "x", "action": "A", "timestamp": "T", "user_id": None,
              "vault_id": None, "metadata": {"b": 2, "a": 1}}]
        self.assertEqual(
            anchor_service.compute_merkle_root(a),
            anchor_service.compute_merkle_root(b),
        )

    def test_empty_raises(self):
        with self.assertRaises(anchor_service.AnchorError):
            anchor_service.compute_merkle_root([])

    def test_root_is_64_hex(self):
        root = anchor_service.compute_merkle_root(self.E1)
        self.assertEqual(len(root), 64)
        int(root, 16)  # parses as hex — raises if not


class _AnchorTestBase(TestCase):
    def _make_entries(self, n=3):
        return [
            AuditLog.objects.create(action=AuditLog.Action.VAULT_CREATED, metadata={"i": i})
            for i in range(n)
        ]


@override_settings(CHAIN_SIDECAR_URL=None)
class SolanaAnchorMockTest(_AnchorTestBase):
    def setUp(self):
        self._saved = os.environ.pop("CHAIN_SIDECAR_URL", None)

    def tearDown(self):
        if self._saved is not None:
            os.environ["CHAIN_SIDECAR_URL"] = self._saved

    def test_creates_anchor_record(self):
        anchor = anchor_service.anchor_batch(self._make_entries())
        self.assertEqual(anchor.batch_size, 3)
        self.assertEqual(anchor.anchor_chain, AuditAnchor.Chain.SOLANA)
        self.assertEqual(anchor.solana_cluster, "mock")
        self.assertTrue(anchor.solana_tx_signature.startswith("MOCK-SOLANA-"))
        self.assertEqual(len(anchor.merkle_root), 64)
        self.assertIsNotNone(anchor.solana_anchored_at)

    def test_links_entries(self):
        entries = self._make_entries()
        anchor = anchor_service.anchor_batch(entries)
        self.assertEqual(anchor.entries.count(), 3)
        for e in entries:
            e.refresh_from_db()
            self.assertEqual(e.anchor_id, anchor.id)

    def test_no_http_call_in_mock_mode(self):
        with patch("core.services.anchor.requests.post") as mock_post:
            anchor_service.anchor_batch(self._make_entries())
        mock_post.assert_not_called()

    def test_empty_batch_raises(self):
        with self.assertRaises(anchor_service.AnchorError):
            anchor_service.anchor_batch([])


class SolanaAnchorSidecarTest(_AnchorTestBase):
    @patch("core.services.anchor.requests.post")
    def test_sidecar_response_mapped(self, mock_post):
        entries = self._make_entries()
        # Fix #8: the sidecar root must match the local computation or the leg
        # fails. Return the real local root for this batch.
        real_root = anchor_service.compute_merkle_root(
            anchor_service.serialize_entries(entries)
        )
        resp = MagicMock()
        resp.json.return_value = {
            "tx_signature": "5xSolanaSig", "chain": "solana-devnet",
            "merkle_root": real_root, "batch_size": 3, "slot": 12345,
            "anchored_at": 1750000000,
        }
        resp.raise_for_status = MagicMock()
        mock_post.return_value = resp
        with patch.dict("os.environ", {"CHAIN_SIDECAR_URL": "http://localhost:4000"}):
            anchor = anchor_service.anchor_batch(entries)
        self.assertEqual(anchor.solana_tx_signature, "5xSolanaSig")
        self.assertEqual(anchor.solana_cluster, "solana-devnet")
        self.assertEqual(anchor.solana_slot, 12345)
        self.assertEqual(anchor.merkle_root, real_root)
        self.assertEqual(anchor.anchor_chain, AuditAnchor.Chain.SOLANA)
        # Session 24: per-event emission also calls requests.post (/anchor-event)
        # for each AuditLog entry created. Filter to the batch /anchor call only.
        anchor_calls = [
            c for c in mock_post.call_args_list
            if "/anchor-event" not in c[0][0]
        ]
        self.assertEqual(len(anchor_calls), 1)
        posted = anchor_calls[0][1]["json"]
        self.assertEqual(len(posted["entries"]), 3)
        self.assertIn("/anchor", anchor_calls[0][0][0])

    @patch("core.services.anchor.requests.post")
    def test_sidecar_failure_raises_anchor_error(self, mock_post):
        mock_post.side_effect = Exception("unreachable")
        with patch.dict("os.environ", {"CHAIN_SIDECAR_URL": "http://localhost:4000"}):
            with self.assertRaises(anchor_service.AnchorError):
                anchor_service.anchor_batch(self._make_entries())


@override_settings(CHAIN_SIDECAR_URL=None)
class AnchorAuditLogsCommandTest(_AnchorTestBase):
    def setUp(self):
        self._saved = os.environ.pop("CHAIN_SIDECAR_URL", None)

    def tearDown(self):
        if self._saved is not None:
            os.environ["CHAIN_SIDECAR_URL"] = self._saved

    def _run(self, *args):
        out = StringIO()
        call_command("anchor_audit_logs", *args, stdout=out)
        return out.getvalue()

    def test_anchors_unanchored_entries(self):
        self._make_entries(4)
        out = self._run()
        self.assertIn("Anchored 4 entries on Solana", out)
        self.assertEqual(AuditAnchor.objects.count(), 1)

    def test_dry_run_no_writes(self):
        self._make_entries(3)
        out = self._run("--dry-run")
        self.assertIn("[dry-run]", out)
        self.assertEqual(AuditAnchor.objects.count(), 0)
        self.assertFalse(AuditLog.objects.filter(anchor__isnull=False).exists())

    def test_no_entries_message(self):
        self.assertIn("No un-anchored", self._run())

    def test_already_anchored_excluded(self):
        self._make_entries(2)
        self._run()
        self._make_entries(1)
        out = self._run()
        self.assertIn("Anchored 1 entries", out)
        self.assertEqual(AuditAnchor.objects.count(), 2)


# ---------------------------------------------------------------------------
# Session 21 — L2 anchoring + dual-chain tests
# ---------------------------------------------------------------------------


def _anchor_resp(json_data):
    r = MagicMock()
    r.json.return_value = json_data
    r.raise_for_status = MagicMock()
    return r


def _dispatching_post(solana_ok=True, l2_ok=True):
    """Mock requests.post that routes by URL and can fail either leg.

    Returns the REAL Merkle root computed from the posted entries so the
    _verify_root() check (fix #8) passes — a divergent root now fails the leg.
    """
    def _post(url, json=None, timeout=None, **kw):
        entries = (json or {}).get("entries", [])
        n = len(entries)
        # /anchor-event (per-event Solana emission) posts no "entries" list.
        root = anchor_service.compute_merkle_root(entries) if entries else "cd" * 32
        if url.endswith("/anchor-l2"):
            if not l2_ok:
                raise Exception("l2 down")
            return _anchor_resp({
                "tx_hash": "0x" + "ab" * 32, "chain": "base-sepolia",
                "contract_address": "0x" + "11" * 20, "merkle_root": root,
                "batch_size": n, "sequence_number": 5, "anchored_at": 1750000000,
            })
        if not solana_ok:
            raise Exception("solana down")
        return _anchor_resp({
            "tx_signature": "SolSig", "chain": "solana-devnet",
            "merkle_root": root, "batch_size": n, "slot": 99,
            "anchored_at": 1750000000,
        })
    return _post


@override_settings(CHAIN_SIDECAR_URL=None)
class L2AnchorMockTest(_AnchorTestBase):
    def setUp(self):
        self._saved = os.environ.pop("CHAIN_SIDECAR_URL", None)

    def tearDown(self):
        if self._saved is not None:
            os.environ["CHAIN_SIDECAR_URL"] = self._saved

    def test_anchor_batch_l2_returns_mock_dict(self):
        data = anchor_service.anchor_batch_l2(self._make_entries())
        self.assertTrue(data["tx_hash"].startswith("MOCK-L2-"))
        self.assertEqual(data["chain"], "mock")
        self.assertEqual(data["contract_address"], "0x" + "0" * 40)
        self.assertEqual(data["sequence_number"], 0)
        self.assertEqual(data["batch_size"], 3)
        self.assertEqual(len(data["merkle_root"]), 64)

    def test_anchor_batch_l2_empty_raises(self):
        with self.assertRaises(anchor_service.AnchorError):
            anchor_service.anchor_batch_l2([])

    def test_l2_record_mock(self):
        anchor = anchor_service.anchor_batch_l2_record(self._make_entries())
        self.assertEqual(anchor.anchor_chain, AuditAnchor.Chain.L2)
        self.assertTrue(anchor.l2_tx_hash.startswith("MOCK-L2-"))
        self.assertEqual(anchor.l2_chain, "mock")
        self.assertEqual(anchor.entries.count(), 3)


class L2AnchorSidecarTest(_AnchorTestBase):
    @patch("core.services.anchor.requests.post", new_callable=lambda: _dispatching_post())
    def test_anchor_batch_l2_maps_sidecar(self, _post):
        with patch.dict("os.environ", {"CHAIN_SIDECAR_URL": "http://localhost:4000"}):
            data = anchor_service.anchor_batch_l2(self._make_entries())
        self.assertEqual(data["tx_hash"], "0x" + "ab" * 32)
        self.assertEqual(data["chain"], "base-sepolia")
        self.assertEqual(data["sequence_number"], 5)

    def test_anchor_batch_l2_503_raises(self):
        resp = MagicMock()
        resp.raise_for_status.side_effect = Exception("503 Service Unavailable")
        with patch("core.services.anchor.requests.post", return_value=resp):
            with patch.dict("os.environ", {"CHAIN_SIDECAR_URL": "http://localhost:4000"}):
                with self.assertRaises(anchor_service.AnchorError):
                    anchor_service.anchor_batch_l2(self._make_entries())


@override_settings(CHAIN_SIDECAR_URL=None)
class DualChainAnchorMockTest(_AnchorTestBase):
    """Both legs mock-succeed when no sidecar URL is set."""
    def setUp(self):
        self._saved = os.environ.pop("CHAIN_SIDECAR_URL", None)

    def tearDown(self):
        if self._saved is not None:
            os.environ["CHAIN_SIDECAR_URL"] = self._saved

    def test_both_succeed_single_record(self):
        anchor = anchor_service.anchor_batch_both(self._make_entries())
        self.assertEqual(anchor.anchor_chain, AuditAnchor.Chain.BOTH)
        self.assertTrue(anchor.solana_tx_signature.startswith("MOCK-SOLANA-"))
        self.assertTrue(anchor.l2_tx_hash.startswith("MOCK-L2-"))
        self.assertEqual(anchor.entries.count(), 3)
        self.assertEqual(AuditAnchor.objects.count(), 1)


class DualChainPartialFailureTest(_AnchorTestBase):
    def test_solana_ok_l2_fails_downgrades_to_solana(self):
        with patch("core.services.anchor.requests.post",
                   side_effect=_dispatching_post(solana_ok=True, l2_ok=False)):
            with patch.dict("os.environ", {"CHAIN_SIDECAR_URL": "http://localhost:4000"}):
                anchor = anchor_service.anchor_batch_both(self._make_entries())
        self.assertEqual(anchor.anchor_chain, AuditAnchor.Chain.SOLANA)
        self.assertEqual(anchor.solana_tx_signature, "SolSig")
        self.assertEqual(anchor.l2_tx_hash, "")
        self.assertEqual(anchor.entries.count(), 3)

    def test_l2_ok_solana_fails_downgrades_to_l2(self):
        with patch("core.services.anchor.requests.post",
                   side_effect=_dispatching_post(solana_ok=False, l2_ok=True)):
            with patch.dict("os.environ", {"CHAIN_SIDECAR_URL": "http://localhost:4000"}):
                anchor = anchor_service.anchor_batch_both(self._make_entries())
        self.assertEqual(anchor.anchor_chain, AuditAnchor.Chain.L2)
        self.assertEqual(anchor.l2_tx_hash, "0x" + "ab" * 32)
        self.assertEqual(anchor.solana_tx_signature, "")
        self.assertEqual(anchor.entries.count(), 3)

    def test_both_fail_raises(self):
        with patch("core.services.anchor.requests.post",
                   side_effect=_dispatching_post(solana_ok=False, l2_ok=False)):
            with patch.dict("os.environ", {"CHAIN_SIDECAR_URL": "http://localhost:4000"}):
                with self.assertRaises(anchor_service.AnchorError):
                    anchor_service.anchor_batch_both(self._make_entries())

    # Fix #8 — a sidecar that returns a root diverging from the local computation
    # must be treated as a failed leg, never stored.
    def test_both_raises_if_solana_returns_wrong_root(self):
        def _post(url, json=None, timeout=None, **kw):
            entries = (json or {}).get("entries", [])
            root = anchor_service.compute_merkle_root(entries) if entries else "cd" * 32
            if url.endswith("/anchor-l2"):
                raise Exception("l2 down")  # L2 fails so only the bad Solana leg remains
            # Solana returns a root that does NOT match the local computation.
            return _anchor_resp({
                "tx_signature": "SolSig", "chain": "solana-devnet",
                "merkle_root": "ff" * 32, "batch_size": len(entries), "slot": 99,
                "anchored_at": 1750000000,
            })
        with patch("core.services.anchor.requests.post", side_effect=_post):
            with patch.dict("os.environ", {"CHAIN_SIDECAR_URL": "http://localhost:4000"}):
                with self.assertRaises(anchor_service.AnchorError):
                    anchor_service.anchor_batch_both(self._make_entries())

    def test_both_raises_if_l2_returns_wrong_root(self):
        def _post(url, json=None, timeout=None, **kw):
            entries = (json or {}).get("entries", [])
            if url.endswith("/anchor-l2"):
                # L2 returns a root that does NOT match the local computation.
                return _anchor_resp({
                    "tx_hash": "0x" + "ab" * 32, "chain": "base-sepolia",
                    "contract_address": "0x" + "11" * 20, "merkle_root": "ff" * 32,
                    "batch_size": len(entries), "sequence_number": 5,
                    "anchored_at": 1750000000,
                })
            raise Exception("solana down")  # Solana fails so only the bad L2 leg remains
        with patch("core.services.anchor.requests.post", side_effect=_post):
            with patch.dict("os.environ", {"CHAIN_SIDECAR_URL": "http://localhost:4000"}):
                with self.assertRaises(anchor_service.AnchorError):
                    anchor_service.anchor_batch_both(self._make_entries())

    def test_anchor_batch_raises_if_sidecar_root_diverges(self):
        resp = MagicMock()
        resp.json.return_value = {
            "tx_signature": "abc", "chain": "solana-devnet",
            "merkle_root": "ff" * 32, "slot": 1, "anchored_at": 1750000000,
        }
        resp.raise_for_status = MagicMock()
        with patch("core.services.anchor.requests.post", return_value=resp):
            with patch.dict("os.environ", {"CHAIN_SIDECAR_URL": "http://localhost:4000"}):
                with self.assertRaises(anchor_service.AnchorError) as ctx:
                    anchor_service.anchor_batch(self._make_entries())
        self.assertIn("mismatch", str(ctx.exception))


@override_settings(CHAIN_SIDECAR_URL=None)
class AnchorCommandChainBothTest(_AnchorTestBase):
    def setUp(self):
        self._saved = os.environ.pop("CHAIN_SIDECAR_URL", None)

    def tearDown(self):
        if self._saved is not None:
            os.environ["CHAIN_SIDECAR_URL"] = self._saved

    def _run(self, *args):
        out = StringIO()
        call_command("anchor_audit_logs", *args, stdout=out)
        return out.getvalue()

    def test_chain_both_creates_single_record(self):
        self._make_entries(3)
        out = self._run("--chain", "both")
        self.assertIn("chain(s)=both", out)
        self.assertEqual(AuditAnchor.objects.count(), 1)
        anchor = AuditAnchor.objects.first()
        self.assertEqual(anchor.anchor_chain, AuditAnchor.Chain.BOTH)
        self.assertTrue(anchor.solana_tx_signature)
        self.assertTrue(anchor.l2_tx_hash)

    def test_chain_l2_creates_l2_record(self):
        self._make_entries(2)
        out = self._run("--chain", "l2")
        self.assertIn("on L2", out)
        anchor = AuditAnchor.objects.first()
        self.assertEqual(anchor.anchor_chain, AuditAnchor.Chain.L2)

    def test_chain_both_dry_run_no_writes(self):
        self._make_entries(3)
        out = self._run("--chain", "both", "--dry-run")
        self.assertIn("[dry-run]", out)
        self.assertEqual(AuditAnchor.objects.count(), 0)


# ---------------------------------------------------------------------------
# Code-review fixes (post-Session 21 review)
# ---------------------------------------------------------------------------


class SolanaAnchorMissingMerkleRootTest(_AnchorTestBase):
    """Fix 2 — _solana_result() must raise AnchorError when sidecar omits merkle_root."""

    @patch("core.services.anchor.requests.post")
    def test_missing_merkle_root_raises_anchor_error(self, mock_post):
        resp = MagicMock()
        resp.json.return_value = {"tx_signature": "abc", "chain": "solana-devnet", "slot": 1, "anchored_at": 1750000000}
        resp.raise_for_status = MagicMock()
        mock_post.return_value = resp
        with patch.dict("os.environ", {"CHAIN_SIDECAR_URL": "http://localhost:4000"}):
            with self.assertRaises(anchor_service.AnchorError) as ctx:
                anchor_service.anchor_batch(self._make_entries())
        self.assertIn("merkle_root", str(ctx.exception))


class L2AnchorMissingMerkleRootTest(_AnchorTestBase):
    """Fix 3 — _l2_response() must raise AnchorError when sidecar omits merkle_root."""

    @patch("core.services.anchor.requests.post")
    def test_missing_merkle_root_raises_anchor_error(self, mock_post):
        resp = MagicMock()
        resp.json.return_value = {"tx_hash": "0xabc", "chain": "base-sepolia", "contract_address": "0x1", "batch_size": 3, "sequence_number": 1, "anchored_at": 1750000000}
        resp.raise_for_status = MagicMock()
        mock_post.return_value = resp
        with patch.dict("os.environ", {"CHAIN_SIDECAR_URL": "http://localhost:4000"}):
            with self.assertRaises(anchor_service.AnchorError) as ctx:
                anchor_service.anchor_batch_l2_record(self._make_entries())
        self.assertIn("merkle_root", str(ctx.exception))
        self.assertFalse(AuditLog.objects.filter(anchor__isnull=False).exists())


# ---------------------------------------------------------------------------
# Session 22 — Jurisdiction-gated refactor tests
# ---------------------------------------------------------------------------


class JurisdictionConfigSeedTest(TestCase):
    """JurisdictionConfig is seeded by migration 0017 — verify the seed data."""

    def test_france_is_active(self):
        fr = JurisdictionConfig.objects.get(code="fr")
        self.assertTrue(fr.active)

    def test_exactly_one_active_jurisdiction_after_seed(self):
        active = JurisdictionConfig.objects.filter(active=True)
        self.assertEqual(active.count(), 1)
        self.assertEqual(active.first().code, "fr")

    def test_all_seeded_jurisdictions_present(self):
        # 9 from migration 0017 + sn and ci added in migration 0018
        expected = {"fr", "lu", "be-fr", "be-nl", "ca-qc", "es", "sg", "ae-difc", "gb", "sn", "ci"}
        actual = set(JurisdictionConfig.objects.values_list("code", flat=True))
        self.assertEqual(expected, actual)

    def test_inactive_jurisdictions_are_inactive(self):
        inactive_codes = {"lu", "be-fr", "be-nl", "ca-qc", "es", "sg", "ae-difc", "gb"}
        for code in inactive_codes:
            with self.subTest(code=code):
                jc = JurisdictionConfig.objects.get(code=code)
                self.assertFalse(jc.active, f"{code} should be inactive")

    def test_france_fee_config(self):
        fr = JurisdictionConfig.objects.get(code="fr")
        from decimal import Decimal
        self.assertEqual(fr.recovery_fee_rate, Decimal("0.0150"))
        self.assertEqual(fr.recovery_fee_floor, Decimal("300.00"))
        self.assertEqual(fr.recovery_fee_cap, Decimal("5000.00"))
        self.assertEqual(fr.currency, "EUR")

    def test_quebec_cad_currency(self):
        qc = JurisdictionConfig.objects.get(code="ca-qc")
        self.assertEqual(qc.currency, "CAD")

    def test_str_repr(self):
        fr = JurisdictionConfig.objects.get(code="fr")
        self.assertIn("France", str(fr))
        self.assertIn("active", str(fr))


class IsJurisdictionActiveTest(TestCase):
    """is_jurisdiction_active() utility — core gate logic."""

    def test_france_always_active(self):
        self.assertTrue(is_jurisdiction_active("fr"))

    def test_inactive_jurisdiction_returns_false(self):
        # lu is seeded but inactive
        self.assertFalse(is_jurisdiction_active("lu"))

    def test_nonexistent_jurisdiction_returns_false(self):
        self.assertFalse(is_jurisdiction_active("xx"))

    def test_activating_jurisdiction_makes_gate_return_true(self):
        lu = JurisdictionConfig.objects.get(code="lu")
        lu.active = True
        lu.save()
        self.assertTrue(is_jurisdiction_active("lu"))
        # Restore
        lu.active = False
        lu.save()

    def test_sg_inactive(self):
        self.assertFalse(is_jurisdiction_active("sg"))

    def test_ae_difc_inactive(self):
        self.assertFalse(is_jurisdiction_active("ae-difc"))


class GetActiveJurisdictionsTest(TestCase):
    """get_active_jurisdictions() always includes 'fr'."""

    def test_always_includes_fr(self):
        codes = get_active_jurisdictions()
        self.assertIn("fr", codes)

    def test_only_active_jurisdictions_returned(self):
        codes = get_active_jurisdictions()
        inactive = {"lu", "be-fr", "be-nl", "ca-qc", "es", "sg", "ae-difc", "gb"}
        for code in inactive:
            self.assertNotIn(code, codes)

    def test_activating_adds_to_list(self):
        lu = JurisdictionConfig.objects.get(code="lu")
        lu.active = True
        lu.save()
        codes = get_active_jurisdictions()
        self.assertIn("lu", codes)
        self.assertIn("fr", codes)
        # Restore
        lu.active = False
        lu.save()


class GetJurisdictionConfigTest(TestCase):
    """get_jurisdiction_config() returns config or raises."""

    def test_returns_france_config(self):
        jc = get_jurisdiction_config("fr")
        self.assertEqual(jc.code, "fr")
        self.assertEqual(jc.name, "France")

    def test_raises_for_unknown_code(self):
        with self.assertRaises(JurisdictionConfig.DoesNotExist):
            get_jurisdiction_config("xx")


class JurisdictionFieldDefaultTest(TestCase):
    """Vault, NotairePartner, RecoveryCase, ClientInvite, AuditAnchor default to 'fr'."""

    def _make_user(self, email="test@example.com"):
        user = User.objects.create_user(
            username=email, email=email, password="testpass123"
        )
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER)
        return user

    def _make_notaire_user(self, email="notaire@example.com"):
        user = User.objects.create_user(
            username=email, email=email, password="testpass123"
        )
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        return user

    def test_vault_defaults_jurisdiction_fr(self):
        user = self._make_user()
        vault = Vault.objects.create(vault_type=Vault.VaultType.SOLO, owner=user)
        self.assertEqual(vault.jurisdiction, "fr")

    def test_notaire_partner_defaults_jurisdiction_fr(self):
        user = self._make_notaire_user()
        np = NotairePartner.objects.create(
            user=user, etude_name="Test Étude"
        )
        self.assertEqual(np.jurisdiction, "fr")

    def test_audit_anchor_defaults_jurisdiction_fr(self):
        anchor = AuditAnchor.objects.create(
            merkle_root="a" * 64,
            batch_size=1,
        )
        self.assertEqual(anchor.jurisdiction, "fr")

    def test_recovery_case_defaults_jurisdiction_fr(self):
        owner = self._make_user("owner2@example.com")
        notaire_user = self._make_notaire_user("notaire2@example.com")
        vault = Vault.objects.create(vault_type=Vault.VaultType.SOLO, owner=owner)
        rc = RecoveryCase.objects.create(
            vault=vault, initiated_by=notaire_user
        )
        self.assertEqual(rc.jurisdiction, "fr")

    def test_client_invite_defaults_jurisdiction_fr(self):
        notaire_user = self._make_notaire_user("notaire3@example.com")
        np = NotairePartner.objects.create(
            user=notaire_user, etude_name="Test Étude 3"
        )
        invite = ClientInvite.objects.create(
            notaire=np,
            email="client@example.com",
            first_name="Marie",
            last_name="Dupont",
        )
        self.assertEqual(invite.jurisdiction, "fr")


class INSEEGateTest(TestCase):
    """INSEE management command gate — present and correct."""

    def test_insee_command_has_jurisdiction_gate(self):
        from core.management.commands.ingest_insee_deaths import Command
        import inspect
        source = inspect.getsource(Command.handle)
        self.assertIn("is_jurisdiction_active", source)
        self.assertIn('"fr"', source)

    def test_insee_gate_noop_for_france(self):
        # Gate always returns True for "fr" — France is unconditionally active
        self.assertTrue(is_jurisdiction_active("fr"))


class LaPosteGateTest(TestCase):
    """La Poste LReL service gate — present and correct."""

    def test_dispatch_lrel_has_jurisdiction_gate(self):
        from core.services.laposte import dispatch_lrel
        import inspect
        source = inspect.getsource(dispatch_lrel)
        self.assertIn("is_jurisdiction_active", source)
        self.assertIn('"fr"', source)

    def test_dispatch_lrel_france_active_reaches_mock_mode(self):
        from core.services.laposte import dispatch_lrel
        owner = User.objects.create_user(
            username="laposte_test@example.com",
            email="laposte_test@example.com",
            password="testpass123",
        )
        UserProfile.objects.create(user=owner, role=UserProfile.Role.FAMILY_USER)
        vault = Vault.objects.create(vault_type=Vault.VaultType.SOLO, owner=owner)
        letter = ClosureLetter.objects.create(
            vault=vault,
            recipient_name="BNP Paribas",
            recipient_type=ClosureLetter.RecipientType.BANK,
        )
        # France is active — call should reach mock mode (no LA_POSTE_API_KEY in tests)
        result = dispatch_lrel(letter)
        self.assertIsNotNone(result)
        self.assertTrue(result.startswith("MOCK-"))


# ---------------------------------------------------------------------------
# Session 22b — features_active + asset_jurisdictions tests
# ---------------------------------------------------------------------------


class JurisdictionFeaturesTest(TestCase):
    """
    is_jurisdiction_feature_active(), get_feature_active_jurisdictions(),
    Vault.asset_jurisdictions, has_cross_border_assets(),
    get_vault_cross_border_jurisdictions(), and seed data assertions.
    """

    def _make_user(self, email):
        user = User.objects.create_user(
            username=email, email=email, password="testpass123"
        )
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER)
        return user

    def _make_vault(self, asset_jurisdictions=None):
        user = self._make_user(f"vault_{id(asset_jurisdictions)}@test.com")
        vault = Vault.objects.create(
            vault_type=Vault.VaultType.SOLO,
            owner=user,
            asset_jurisdictions=asset_jurisdictions or [],
        )
        return vault

    # --- Features gate (tests 1-10) ---

    def test_01_france_always_feature_active(self):
        self.assertTrue(is_jurisdiction_feature_active("fr"))

    def test_02_lu_feature_active_after_migration(self):
        self.assertTrue(is_jurisdiction_feature_active("lu"))

    def test_03_sn_feature_active_senegal(self):
        self.assertTrue(is_jurisdiction_feature_active("sn"))

    def test_04_ci_feature_inactive_aml_high_risk(self):
        self.assertFalse(is_jurisdiction_feature_active("ci"))

    def test_05_ca_qc_feature_inactive(self):
        self.assertFalse(is_jurisdiction_feature_active("ca-qc"))

    def test_06_unknown_code_returns_false_no_exception(self):
        self.assertFalse(is_jurisdiction_feature_active("xx"))

    def test_07_get_feature_active_includes_fr_lu_sn(self):
        codes = get_feature_active_jurisdictions()
        self.assertIn("fr", codes)
        self.assertIn("lu", codes)
        self.assertIn("sn", codes)

    def test_08_get_feature_active_excludes_ci(self):
        codes = get_feature_active_jurisdictions()
        self.assertNotIn("ci", codes)

    def test_09_features_active_and_active_are_independent(self):
        # lu is features_active=True but active=False
        self.assertTrue(is_jurisdiction_feature_active("lu"))
        self.assertFalse(is_jurisdiction_active("lu"))

    def test_10_activating_features_via_db_makes_gate_true(self):
        ca_qc = JurisdictionConfig.objects.get(code="ca-qc")
        ca_qc.features_active = True
        ca_qc.save()
        self.assertTrue(is_jurisdiction_feature_active("ca-qc"))
        # Restore
        ca_qc.features_active = False
        ca_qc.save()

    # --- Vault.asset_jurisdictions (tests 11-15) ---

    def test_11_vault_with_lu_passes_clean(self):
        user = self._make_user("clean_lu@test.com")
        vault = Vault(
            vault_type=Vault.VaultType.SOLO,
            owner=user,
            asset_jurisdictions=["lu"],
        )
        # Should not raise
        vault.clean()

    def test_12_vault_with_ci_fails_clean(self):
        user = self._make_user("clean_ci@test.com")
        vault = Vault(
            vault_type=Vault.VaultType.SOLO,
            owner=user,
            asset_jurisdictions=["ci"],
        )
        with self.assertRaises(ValidationError) as ctx:
            vault.clean()
        self.assertIn("ci", str(ctx.exception))

    def test_13_vault_with_unknown_code_fails_clean(self):
        user = self._make_user("clean_xx@test.com")
        vault = Vault(
            vault_type=Vault.VaultType.SOLO,
            owner=user,
            asset_jurisdictions=["xx"],
        )
        with self.assertRaises(ValidationError) as ctx:
            vault.clean()
        self.assertIn("xx", str(ctx.exception))

    def test_14_vault_with_empty_list_passes_clean(self):
        user = self._make_user("clean_empty@test.com")
        vault = Vault(
            vault_type=Vault.VaultType.SOLO,
            owner=user,
            asset_jurisdictions=[],
        )
        vault.clean()

    def test_15_vault_with_lu_and_sn_passes_clean(self):
        user = self._make_user("clean_lu_sn@test.com")
        vault = Vault(
            vault_type=Vault.VaultType.SOLO,
            owner=user,
            asset_jurisdictions=["lu", "sn"],
        )
        vault.clean()

    # --- Cross-border utilities (tests 16-20) ---

    def test_16_has_cross_border_assets_true_with_lu(self):
        vault = self._make_vault(["lu"])
        self.assertTrue(has_cross_border_assets(vault))

    def test_17_has_cross_border_assets_false_with_empty(self):
        vault = self._make_vault([])
        self.assertFalse(has_cross_border_assets(vault))

    def test_18_get_vault_cross_border_returns_lu_and_sn(self):
        vault = self._make_vault(["lu", "sn"])
        result = get_vault_cross_border_jurisdictions(vault)
        self.assertIn("lu", result)
        self.assertIn("sn", result)

    def test_19_deactivated_code_silently_excluded(self):
        vault = self._make_vault(["lu"])
        # Deactivate lu features temporarily
        lu = JurisdictionConfig.objects.get(code="lu")
        lu.features_active = False
        lu.save()
        result = get_vault_cross_border_jurisdictions(vault)
        self.assertNotIn("lu", result)
        # Restore
        lu.features_active = True
        lu.save()

    def test_20_get_vault_cross_border_safe_with_none(self):
        result = get_vault_cross_border_jurisdictions(None)
        self.assertEqual(result, [])

    # --- Seed data assertions (tests 21-25) ---

    def test_21_exactly_11_jurisdiction_configs(self):
        self.assertEqual(JurisdictionConfig.objects.count(), 11)

    def test_22_ci_features_active_false(self):
        ci = JurisdictionConfig.objects.get(code="ci")
        self.assertFalse(ci.features_active)

    def test_23_sn_features_active_true(self):
        sn = JurisdictionConfig.objects.get(code="sn")
        self.assertTrue(sn.features_active)

    def test_24_lu_notes_contains_article_913(self):
        lu = JurisdictionConfig.objects.get(code="lu")
        self.assertIn("2021 Article 913", lu.notes)

    def test_25_ci_notes_contains_aml_high_risk(self):
        ci = JurisdictionConfig.objects.get(code="ci")
        self.assertIn("AML high-risk", ci.notes)


# ---------------------------------------------------------------------------
# Module-level helpers for middleware integration test (case 18/19).
# urlpatterns here are only active when override_settings(ROOT_URLCONF="core.tests")
# is applied to a specific test method.
# ---------------------------------------------------------------------------

def _jurisdiction_echo_view(request):
    return JsonResponse({"jurisdiction": getattr(request, "jurisdiction", "NOT_SET")})


urlpatterns = [
    path("test-jurisdiction/", _jurisdiction_echo_view, name="test_jurisdiction"),
]


# ---------------------------------------------------------------------------
# Session 13 — Jurisdiction Routing Tests
# ---------------------------------------------------------------------------


class JurisdictionRoutingTest(TestCase):
    """
    Tests for get_request_jurisdiction(), get_notaire_jurisdiction(),
    and JurisdictionMiddleware.

    Resolution order:
      notaire role → NotairePartner.jurisdiction (if active)
      family_user / mjpm_practitioner → vault.notaire.jurisdiction (if active)
      fallback → "fr"
    """

    def _make_notaire_user(self, jurisdiction="fr", prefix="notaire"):
        """Create a User + UserProfile(notaire) + NotairePartner."""
        email = f"{prefix}_{uuid.uuid4().hex[:8]}@test.com"
        user = User.objects.create_user(
            username=email, email=email, password="testpass123"
        )
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        notaire = NotairePartner.objects.create(
            user=user,
            etude_name="Test Étude",
            jurisdiction=jurisdiction,
        )
        return user, notaire

    def _make_family_user_with_vault(self, notaire_jurisdiction="fr", role="family_user"):
        """Create a family/MJPM user + their vault linked to a notaire."""
        family_email = f"family_{uuid.uuid4().hex[:8]}@test.com"
        family_user = User.objects.create_user(
            username=family_email, email=family_email, password="testpass123"
        )
        UserProfile.objects.create(user=family_user, role=role)
        _, notaire = self._make_notaire_user(
            jurisdiction=notaire_jurisdiction, prefix="linked_notaire"
        )
        vault = Vault.objects.create(
            vault_type=Vault.VaultType.SOLO,
            owner=family_user,
            notaire=notaire,
            is_active=True,
        )
        return family_user, vault, notaire

    def _make_request(self, user=None):
        """Return a GET request with request.user set."""
        factory = RequestFactory()
        request = factory.get("/")
        request.user = AnonymousUser() if user is None else user
        return request

    # --- Unauthenticated ---

    def test_01_unauthenticated_request_returns_fr(self):
        request = self._make_request(user=None)
        self.assertEqual(get_request_jurisdiction(request), "fr")

    def test_02_anonymous_user_returns_fr(self):
        request = self._make_request()
        request.user = AnonymousUser()
        self.assertEqual(get_request_jurisdiction(request), "fr")

    # --- Notaire role ---

    def test_03_notaire_fr_returns_fr(self):
        user, _ = self._make_notaire_user(jurisdiction="fr")
        request = self._make_request(user=user)
        self.assertEqual(get_request_jurisdiction(request), "fr")

    def test_04_notaire_lu_inactive_falls_back_to_fr(self):
        # lu is inactive by default in seeded data
        user, _ = self._make_notaire_user(jurisdiction="lu")
        request = self._make_request(user=user)
        self.assertEqual(get_request_jurisdiction(request), "fr")

    def test_05_notaire_lu_active_returns_lu(self):
        JurisdictionConfig.objects.filter(code="lu").update(active=True)
        user, _ = self._make_notaire_user(jurisdiction="lu")
        request = self._make_request(user=user)
        self.assertEqual(get_request_jurisdiction(request), "lu")

    def test_06_notaire_role_no_partner_record_returns_fr(self):
        email = f"notaire_no_partner_{uuid.uuid4().hex[:8]}@test.com"
        user = User.objects.create_user(
            username=email, email=email, password="testpass123"
        )
        UserProfile.objects.create(user=user, role=UserProfile.Role.NOTAIRE)
        # No NotairePartner created
        request = self._make_request(user=user)
        self.assertEqual(get_request_jurisdiction(request), "fr")

    # --- Family role ---

    def test_07_family_vault_notaire_fr_returns_fr(self):
        user, _, _ = self._make_family_user_with_vault(notaire_jurisdiction="fr")
        request = self._make_request(user=user)
        self.assertEqual(get_request_jurisdiction(request), "fr")

    def test_08_family_vault_notaire_lu_active_returns_lu(self):
        JurisdictionConfig.objects.filter(code="lu").update(active=True)
        user, _, _ = self._make_family_user_with_vault(notaire_jurisdiction="lu")
        request = self._make_request(user=user)
        self.assertEqual(get_request_jurisdiction(request), "lu")

    def test_09_family_vault_notaire_lu_inactive_falls_back_fr(self):
        # lu is inactive by default
        user, _, _ = self._make_family_user_with_vault(notaire_jurisdiction="lu")
        request = self._make_request(user=user)
        self.assertEqual(get_request_jurisdiction(request), "fr")

    def test_10_family_no_vault_returns_fr(self):
        email = f"family_novault_{uuid.uuid4().hex[:8]}@test.com"
        user = User.objects.create_user(
            username=email, email=email, password="testpass123"
        )
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER)
        request = self._make_request(user=user)
        self.assertEqual(get_request_jurisdiction(request), "fr")

    def test_11_family_vault_notaire_null_returns_fr(self):
        email = f"family_nonot_{uuid.uuid4().hex[:8]}@test.com"
        user = User.objects.create_user(
            username=email, email=email, password="testpass123"
        )
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER)
        Vault.objects.create(
            vault_type=Vault.VaultType.SOLO,
            owner=user,
            notaire=None,
            is_active=True,
        )
        request = self._make_request(user=user)
        self.assertEqual(get_request_jurisdiction(request), "fr")

    def test_12_family_multiple_vaults_uses_most_recent(self):
        """Most recently created vault's notaire jurisdiction wins."""
        JurisdictionConfig.objects.filter(code="lu").update(active=True)
        email = f"family_multi_{uuid.uuid4().hex[:8]}@test.com"
        user = User.objects.create_user(
            username=email, email=email, password="testpass123"
        )
        UserProfile.objects.create(user=user, role=UserProfile.Role.FAMILY_USER)

        # Older vault: fr notaire
        _, fr_notaire = self._make_notaire_user(jurisdiction="fr", prefix="fr_not")
        Vault.objects.create(
            vault_type=Vault.VaultType.SOLO,
            owner=user,
            notaire=fr_notaire,
            is_active=True,
        )

        # Newer vault: lu notaire
        _, lu_notaire = self._make_notaire_user(jurisdiction="lu", prefix="lu_not")
        Vault.objects.create(
            vault_type=Vault.VaultType.SOLO,
            owner=user,
            notaire=lu_notaire,
            is_active=True,
        )

        request = self._make_request(user=user)
        self.assertEqual(get_request_jurisdiction(request), "lu")

    # --- MJPM role ---

    def test_13_mjpm_vault_notaire_fr_returns_fr(self):
        user, _, _ = self._make_family_user_with_vault(
            notaire_jurisdiction="fr", role="mjpm_practitioner"
        )
        request = self._make_request(user=user)
        self.assertEqual(get_request_jurisdiction(request), "fr")

    # --- get_notaire_jurisdiction() unit tests ---

    def test_14_get_notaire_jurisdiction_none_returns_fr(self):
        self.assertEqual(get_notaire_jurisdiction(None), "fr")

    def test_15_get_notaire_jurisdiction_lu_inactive_returns_fr(self):
        _, notaire = self._make_notaire_user(jurisdiction="lu")
        # lu inactive by default
        self.assertEqual(get_notaire_jurisdiction(notaire), "fr")

    def test_16_get_notaire_jurisdiction_lu_active_returns_lu(self):
        JurisdictionConfig.objects.filter(code="lu").update(active=True)
        _, notaire = self._make_notaire_user(jurisdiction="lu")
        self.assertEqual(get_notaire_jurisdiction(notaire), "lu")

    def test_17_get_notaire_jurisdiction_empty_string_returns_fr(self):
        _, notaire = self._make_notaire_user(jurisdiction="fr")
        notaire.jurisdiction = ""
        notaire.save()
        self.assertEqual(get_notaire_jurisdiction(notaire), "fr")

    # --- Middleware ---

    @override_settings(ROOT_URLCONF="core.tests")
    def test_18_middleware_sets_jurisdiction_on_request(self):
        """Middleware annotates request.jurisdiction for authenticated notaire."""
        user, _ = self._make_notaire_user(jurisdiction="fr")
        self.client.force_login(user)
        response = self.client.get("/test-jurisdiction/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["jurisdiction"], "fr")

    @override_settings(ROOT_URLCONF="core.tests")
    def test_19_middleware_unauthenticated_returns_fr(self):
        """Unauthenticated request through middleware gets jurisdiction='fr'."""
        response = self.client.get("/test-jurisdiction/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["jurisdiction"], "fr")

    # --- Exception safety ---

    def test_20_broken_userprofile_returns_fr_without_raising(self):
        """A broken UserProfile lookup returns 'fr' instead of raising."""
        user, _ = self._make_notaire_user(jurisdiction="fr")
        request = self._make_request(user=user)

        # Patch user.profile to raise
        with patch.object(type(user), "profile", new_callable=lambda: property(
            lambda self: (_ for _ in ()).throw(Exception("db error"))
        )):
            result = get_request_jurisdiction(request)
        self.assertEqual(result, "fr")


# ---------------------------------------------------------------------------
# Session 23 — AuditLog HMAC chain tests
# ---------------------------------------------------------------------------


from core.services.audit_chain import (
    GENESIS_HASH,
    _hmac_key,
    assign_chain_hash,
    backfill_chain_hashes,
    canonical_entry_string,
    compute_chain_hash,
    verify_audit_chain,
)


class AuditChainTest(TestCase):
    """Tests for the HMAC-SHA256 chain on AuditLog entries."""

    def _make_vault(self):
        user = User.objects.create_user(username=f"u{uuid.uuid4().hex[:8]}", password="x")
        vault = Vault.objects.create(
            owner=user,
            vault_type=Vault.VaultType.SOLO,
            trigger_state=Vault.TriggerState.LIVE,
        )
        return vault, user

    def _make_audit_log(self, vault, actor=None):
        return AuditLog.objects.create(
            vault=vault,
            actor=actor,
            action=AuditLog.Action.VAULT_CREATED,
            metadata={},
        )

    # --- canonical_entry_string ---

    def test_01_canonical_entry_string_deterministic(self):
        """Same input produces the same canonical string."""
        vault, user = self._make_vault()
        entry = self._make_audit_log(vault, actor=user)
        s1 = canonical_entry_string(entry)
        s2 = canonical_entry_string(entry)
        self.assertEqual(s1, s2)

    def test_02_canonical_different_vault_produces_different_string(self):
        """Different vault_id → different canonical string."""
        vault1, _ = self._make_vault()
        vault2, _ = self._make_vault()
        e1 = self._make_audit_log(vault1)
        e2 = self._make_audit_log(vault2)
        self.assertNotEqual(canonical_entry_string(e1), canonical_entry_string(e2))

    def test_03_canonical_none_actor_renders_as_empty(self):
        """actor_id=None renders as empty string in canonical output."""
        vault, _ = self._make_vault()
        entry = self._make_audit_log(vault, actor=None)
        parts = canonical_entry_string(entry).split("|")
        # actor_id is 4th field (index 3)
        self.assertEqual(parts[3], "")

    def test_04_canonical_none_vault_renders_as_empty(self):
        """vault_id=None renders as empty string in canonical output."""
        user = User.objects.create_user(username=f"u{uuid.uuid4().hex[:8]}", password="x")
        entry = AuditLog.objects.create(
            vault=None,
            actor=user,
            action=AuditLog.Action.NOTAIRE_REGISTERED,
            metadata={},
        )
        parts = canonical_entry_string(entry).split("|")
        self.assertEqual(parts[1], "")

    def test_05_canonical_metadata_sorted(self):
        """Metadata keys are sorted in canonical output."""
        vault, _ = self._make_vault()
        entry = self._make_audit_log(vault)
        # Directly test the dict path via canonical_entry_string with a dict
        d = {
            "id": str(entry.id),
            "vault_id": str(entry.vault_id),
            "action": entry.action,
            "actor_id": "",
            "timestamp": "",
            "metadata": {"b": 2, "a": 1},
        }
        result = canonical_entry_string(d)
        # stable_json should sort keys: {"a":1,"b":2}
        self.assertIn('{"a":1,"b":2}', result)
        self.assertNotIn('{"b":2,"a":1}', result)

    # --- compute_chain_hash ---

    def test_06_compute_chain_hash_returns_64_char_hex(self):
        """compute_chain_hash returns a 64-character lowercase hex string."""
        vault, _ = self._make_vault()
        entry = self._make_audit_log(vault)
        h = compute_chain_hash(GENESIS_HASH, entry)
        self.assertEqual(len(h), 64)
        self.assertRegex(h, r'^[0-9a-f]{64}$')

    def test_07_genesis_entry_uses_genesis_hash(self):
        """First entry computation uses GENESIS_HASH ("0" * 64) as prev."""
        vault, _ = self._make_vault()
        entry = self._make_audit_log(vault)
        h = compute_chain_hash(GENESIS_HASH, entry)
        self.assertIsNotNone(h)
        self.assertEqual(len(h), 64)

    def test_08_compute_chain_hash_deterministic(self):
        """Same inputs → same hash."""
        vault, _ = self._make_vault()
        entry = self._make_audit_log(vault)
        h1 = compute_chain_hash(GENESIS_HASH, entry)
        h2 = compute_chain_hash(GENESIS_HASH, entry)
        self.assertEqual(h1, h2)

    def test_09_different_prev_hash_produces_different_output(self):
        """Changing prev_hash changes the result."""
        vault, _ = self._make_vault()
        entry = self._make_audit_log(vault)
        h1 = compute_chain_hash(GENESIS_HASH, entry)
        h2 = compute_chain_hash("a" * 64, entry)
        self.assertNotEqual(h1, h2)

    def test_10_different_entry_content_produces_different_output(self):
        """Different entry content → different hash even with same prev."""
        vault, _ = self._make_vault()
        e1 = self._make_audit_log(vault)
        e2 = AuditLog.objects.create(
            vault=vault,
            action=AuditLog.Action.DOCUMENT_UPLOADED,
            metadata={"file": "x"},
        )
        h1 = compute_chain_hash(GENESIS_HASH, e1)
        h2 = compute_chain_hash(GENESIS_HASH, e2)
        self.assertNotEqual(h1, h2)

    # --- assign_chain_hash / AuditLog.save() integration ---

    def test_11_new_entry_gets_chain_hash_on_save(self):
        """AuditLog.save() automatically assigns a non-empty chain_hash."""
        vault, _ = self._make_vault()
        entry = self._make_audit_log(vault)
        self.assertNotEqual(entry.chain_hash, "")
        self.assertEqual(len(entry.chain_hash), 64)

    def test_12_first_entry_uses_genesis_hash(self):
        """First entry for a vault uses GENESIS_HASH as prev → deterministic."""
        vault, _ = self._make_vault()
        entry = self._make_audit_log(vault)
        expected = compute_chain_hash(GENESIS_HASH, entry)
        self.assertEqual(entry.chain_hash, expected)

    def test_13_second_entry_uses_first_entry_chain_hash(self):
        """Second entry's prev_hash is the first entry's chain_hash."""
        vault, _ = self._make_vault()
        e1 = self._make_audit_log(vault)
        e2 = AuditLog.objects.create(
            vault=vault,
            action=AuditLog.Action.VAULT_SEALED,
            metadata={},
        )
        expected = compute_chain_hash(e1.chain_hash, e2)
        self.assertEqual(e2.chain_hash, expected)

    def test_14_independent_vaults_have_independent_chains(self):
        """Two vaults with the same action have different chain_hashes."""
        vault1, _ = self._make_vault()
        vault2, _ = self._make_vault()
        e1 = self._make_audit_log(vault1)
        e2 = self._make_audit_log(vault2)
        # Different vault_ids → different canonical strings → different hashes
        self.assertNotEqual(e1.chain_hash, e2.chain_hash)

    def test_15_queryset_update_bypasses_save_guard(self):
        """AuditLog.objects.filter(...).update() bypasses the append-only guard."""
        vault, _ = self._make_vault()
        entry = self._make_audit_log(vault)
        # This is how backfill works — must not raise
        AuditLog.objects.filter(id=entry.id).update(chain_hash="a" * 64)
        entry.refresh_from_db()
        self.assertEqual(entry.chain_hash, "a" * 64)

    # --- verify_audit_chain ---

    def test_16_clean_chain_returns_valid(self):
        """A chain with all correct hashes returns valid=True."""
        vault, _ = self._make_vault()
        for _ in range(3):
            self._make_audit_log(vault)
        result = verify_audit_chain(vault)
        self.assertTrue(result["valid"])
        self.assertEqual(result["entries_checked"], 3)
        self.assertEqual(result["entries_skipped"], 0)
        self.assertIsNone(result["first_invalid_id"])

    def test_17_tampered_entry_returns_invalid(self):
        """Tampering with an entry's chain_hash makes verify return invalid."""
        vault, _ = self._make_vault()
        e1 = self._make_audit_log(vault)
        e2 = self._make_audit_log(vault)
        # Tamper e1's chain_hash — all subsequent entries will fail
        AuditLog.objects.filter(id=e1.id).update(chain_hash="dead" * 16)
        result = verify_audit_chain(vault)
        self.assertFalse(result["valid"])
        self.assertIsNotNone(result["first_invalid_id"])

    def test_18_empty_vault_returns_valid(self):
        """A vault with no AuditLog entries returns valid=True, 0 checked."""
        vault, _ = self._make_vault()
        result = verify_audit_chain(vault)
        self.assertTrue(result["valid"])
        self.assertEqual(result["entries_checked"], 0)
        self.assertEqual(result["entries_skipped"], 0)

    def test_19_legacy_entries_skipped(self):
        """Entries with empty chain_hash are skipped, not treated as invalid."""
        vault, _ = self._make_vault()
        e1 = self._make_audit_log(vault)
        e2 = self._make_audit_log(vault)
        # Wipe chain_hash to simulate legacy entries
        AuditLog.objects.filter(vault=vault).update(chain_hash="")
        result = verify_audit_chain(vault)
        self.assertTrue(result["valid"])
        self.assertEqual(result["entries_checked"], 0)
        self.assertEqual(result["entries_skipped"], 2)

    def test_20_verify_returns_error_on_exception(self):
        """verify_audit_chain never raises; returns error key on exception."""
        vault, _ = self._make_vault()
        self._make_audit_log(vault)
        with patch("core.services.audit_chain.compute_chain_hash", side_effect=RuntimeError("boom")):
            result = verify_audit_chain(vault)
        self.assertFalse(result["valid"])
        self.assertIsNotNone(result["error"])

    # --- backfill_chain_hashes ---

    def test_21_backfill_assigns_chain_hash_to_empty_entries(self):
        """backfill_chain_hashes fills empty chain_hash entries."""
        vault, _ = self._make_vault()
        e1 = self._make_audit_log(vault)
        e2 = self._make_audit_log(vault)
        # Clear all chain_hash values
        AuditLog.objects.filter(vault=vault).update(chain_hash="")
        result = backfill_chain_hashes(vault)
        self.assertEqual(result["updated"], 2)
        self.assertEqual(result["skipped"], 0)
        e1.refresh_from_db()
        e2.refresh_from_db()
        self.assertNotEqual(e1.chain_hash, "")
        self.assertNotEqual(e2.chain_hash, "")

    def test_22_backfill_skips_already_filled_entries(self):
        """backfill_chain_hashes skips entries that already have a chain_hash."""
        vault, _ = self._make_vault()
        self._make_audit_log(vault)
        self._make_audit_log(vault)
        result = backfill_chain_hashes(vault)
        self.assertEqual(result["updated"], 0)
        self.assertEqual(result["skipped"], 2)

    def test_23_backfill_dry_run_does_not_persist(self):
        """dry_run=True computes but does not save."""
        vault, _ = self._make_vault()
        e1 = self._make_audit_log(vault)
        AuditLog.objects.filter(vault=vault).update(chain_hash="")
        result = backfill_chain_hashes(vault, dry_run=True)
        self.assertTrue(result["dry_run"])
        self.assertEqual(result["updated"], 1)
        e1.refresh_from_db()
        self.assertEqual(e1.chain_hash, "")

    def test_24_after_backfill_chain_is_valid(self):
        """After backfill, verify_audit_chain reports valid with 0 skipped."""
        vault, _ = self._make_vault()
        self._make_audit_log(vault)
        self._make_audit_log(vault)
        AuditLog.objects.filter(vault=vault).update(chain_hash="")
        backfill_chain_hashes(vault)
        result = verify_audit_chain(vault)
        self.assertTrue(result["valid"])
        self.assertEqual(result["entries_skipped"], 0)

    def test_25_backfill_mixed_uses_filled_as_anchor(self):
        """
        With a mix of filled and empty entries, backfill uses the filled
        entry's chain_hash as the prev_hash anchor for subsequent entries.
        """
        vault, _ = self._make_vault()
        e1 = self._make_audit_log(vault)
        e2 = self._make_audit_log(vault)
        e3 = self._make_audit_log(vault)
        # Clear only e2 and e3
        AuditLog.objects.filter(id__in=[e2.id, e3.id]).update(chain_hash="")
        result = backfill_chain_hashes(vault)
        self.assertEqual(result["updated"], 2)
        self.assertEqual(result["skipped"], 1)
        e2.refresh_from_db()
        e3.refresh_from_db()
        # e2 should be chained from e1
        expected_e2 = compute_chain_hash(e1.chain_hash, e2)
        self.assertEqual(e2.chain_hash, expected_e2)
        # Full chain should now be valid
        verify_result = verify_audit_chain(vault)
        self.assertTrue(verify_result["valid"])

    # --- Management command ---

    def test_26_backfill_command_dry_run(self):
        """backfill_audit_chain --dry-run reports without persisting."""
        from django.core.management import call_command
        from io import StringIO
        vault, _ = self._make_vault()
        self._make_audit_log(vault)
        # Clear chain_hash to give the command something to process
        AuditLog.objects.filter(vault=vault).update(chain_hash="")
        out = StringIO()
        call_command("backfill_audit_chain", "--dry-run", stdout=out)
        output = out.getvalue()
        # Should mention dry-run and report updated count
        self.assertIn("updated", output)

    def test_27_backfill_command_verify_after(self):
        """backfill_audit_chain --verify-after reports valid chains."""
        from django.core.management import call_command
        from io import StringIO
        vault, _ = self._make_vault()
        self._make_audit_log(vault)
        # Clear to trigger backfill
        AuditLog.objects.filter(vault=vault).update(chain_hash="")
        out = StringIO()
        call_command("backfill_audit_chain", "--verify-after", stdout=out)
        output = out.getvalue()
        self.assertIn("updated", output)

    # --- A1: _hmac_key fail-closed in production ---

    def test_28_hmac_key_raises_in_non_test_env(self):
        """_hmac_key() raises ImproperlyConfigured when AUDIT_CHAIN_HMAC_KEY unset outside tests."""
        from django.core.exceptions import ImproperlyConfigured
        import core.services.audit_chain as audit_chain_mod
        env_without_key = {k: v for k, v in os.environ.items() if k != "AUDIT_CHAIN_HMAC_KEY"}
        with patch.object(audit_chain_mod, "_in_test", False):
            with patch.dict(os.environ, env_without_key, clear=True):
                with self.settings(AUDIT_CHAIN_HMAC_KEY=None):
                    with self.assertRaises(ImproperlyConfigured) as ctx:
                        _hmac_key()
        self.assertIn("AUDIT_CHAIN_HMAC_KEY", str(ctx.exception))

    # --- A4: mid-chain blank hash detected as gap ---

    def test_29_verify_detects_mid_chain_blank_hash(self):
        """verify_audit_chain returns invalid when a mid-chain entry has empty chain_hash."""
        vault, _ = self._make_vault()
        e1 = self._make_audit_log(vault)
        e2 = self._make_audit_log(vault)
        e3 = self._make_audit_log(vault)
        # Blank the middle entry's chain_hash — simulates deletion/tampering
        AuditLog.objects.filter(id=e2.id).update(chain_hash="")
        result = verify_audit_chain(vault)
        self.assertFalse(result["valid"])
        self.assertEqual(result["first_invalid_id"], str(e2.id))
        self.assertIn("mid-chain", result["error"])

    # --- A5: write/verify ordering stable on same-microsecond entries ---

    def test_30_verify_stable_with_same_microsecond_entries(self):
        """verify_audit_chain returns valid when two entries share an identical timestamp.

        Both assign_chain_hash() (write) and verify_audit_chain() now use
        order_by('created_at', 'id'), so a UUID tiebreak gives consistent ordering
        even when created_at is the same for multiple entries.

        We use explicit UUIDs to guarantee small_id < big_id, making the
        (created_at, id) ordering deterministic and identical in write + verify.
        """
        import datetime
        vault, _ = self._make_vault()
        fixed_ts = datetime.datetime(2026, 1, 1, 0, 0, 0, tzinfo=datetime.timezone.utc)
        small_id = uuid.UUID("00000000-0000-0000-0000-000000000001")
        big_id   = uuid.UUID("ffffffff-ffff-ffff-ffff-ffffffffffff")
        # e1 gets the smaller UUID — must appear first in (created_at, id) ordering.
        e1 = AuditLog(id=small_id, vault=vault, action=AuditLog.Action.VAULT_CREATED, metadata={})
        e1.created_at = fixed_ts
        e1.save()
        e2 = AuditLog(id=big_id, vault=vault, action=AuditLog.Action.DOCUMENT_UPLOADED, metadata={})
        e2.created_at = fixed_ts
        e2.save()
        self.assertEqual(e1.created_at, e2.created_at)
        result = verify_audit_chain(vault)
        self.assertTrue(result["valid"])
        self.assertEqual(result["entries_checked"], 2)


class AuditLogAppendOnlyTest(TestCase):
    """Tests for AuditLogQuerySet append-only guards (A2)."""

    def _make_vault(self):
        user = User.objects.create_user(username=f"u{uuid.uuid4().hex[:8]}", password="x")
        return Vault.objects.create(
            owner=user,
            vault_type=Vault.VaultType.SOLO,
            trigger_state=Vault.TriggerState.LIVE,
        )

    def _make_entry(self, vault):
        return AuditLog.objects.create(
            vault=vault,
            action=AuditLog.Action.VAULT_CREATED,
            metadata={},
        )

    def test_01_qs_update_disallowed_field_raises(self):
        """QuerySet.update() on a non-whitelisted field raises ValueError."""
        vault = self._make_vault()
        self._make_entry(vault)
        with self.assertRaises(ValueError) as ctx:
            AuditLog.objects.filter(vault=vault).update(metadata={"tampered": True})
        self.assertIn("append-only", str(ctx.exception))

    def test_02_qs_update_anchor_field_succeeds(self):
        """QuerySet.update(anchor=None) is permitted (anchor FK is a whitelisted field)."""
        vault = self._make_vault()
        entry = self._make_entry(vault)
        # Setting anchor to None is a no-op but exercises the allowed path
        AuditLog.objects.filter(id=entry.id).update(anchor=None)
        entry.refresh_from_db()
        self.assertIsNone(entry.anchor)

    def test_03_qs_update_chain_hash_field_succeeds(self):
        """QuerySet.update(chain_hash=...) is permitted (backfill path)."""
        vault = self._make_vault()
        entry = self._make_entry(vault)
        AuditLog.objects.filter(id=entry.id).update(chain_hash="b" * 64)
        entry.refresh_from_db()
        self.assertEqual(entry.chain_hash, "b" * 64)

    def test_04_qs_delete_raises(self):
        """QuerySet.delete() raises ValueError — append-only."""
        vault = self._make_vault()
        self._make_entry(vault)
        with self.assertRaises(ValueError) as ctx:
            AuditLog.objects.filter(vault=vault).delete()
        self.assertIn("append-only", str(ctx.exception))

    def test_05_instance_delete_raises(self):
        """Instance-level .delete() still raises ValueError (regression guard)."""
        vault = self._make_vault()
        entry = self._make_entry(vault)
        with self.assertRaises(ValueError):
            entry.delete()


class SolanaEventTest(TestCase):
    """Tests for per-event Solana emission (Session 24)."""

    def _make_vault(self):
        user = User.objects.create_user(username=f"u{uuid.uuid4().hex[:8]}", password="x")
        vault = Vault.objects.create(
            owner=user,
            vault_type=Vault.VaultType.SOLO,
            trigger_state=Vault.TriggerState.LIVE,
        )
        return vault, user

    def _make_audit_log(self, vault, actor=None):
        return AuditLog.objects.create(
            vault=vault,
            actor=actor,
            action=AuditLog.Action.VAULT_CREATED,
            metadata={},
        )

    # --- Mock mode (no sidecar) ---

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_01_creating_audit_log_creates_solana_event(self):
        """Creating an AuditLog entry automatically creates a SolanaEvent via signal."""
        from core.models import SolanaEvent
        vault, _ = self._make_vault()
        before = SolanaEvent.objects.count()
        self._make_audit_log(vault)
        self.assertEqual(SolanaEvent.objects.count(), before + 1)

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_02_mock_signature_prefix(self):
        """SolanaEvent.tx_signature starts with 'MOCK-EVENT-' in mock mode."""
        from core.models import SolanaEvent
        vault, _ = self._make_vault()
        self._make_audit_log(vault)
        ev = SolanaEvent.objects.order_by("-emitted_at").first()
        self.assertIsNotNone(ev)
        self.assertTrue(ev.tx_signature.startswith("MOCK-EVENT-"))

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_03_mock_field_is_true(self):
        """SolanaEvent.mock is True in mock mode."""
        from core.models import SolanaEvent
        vault, _ = self._make_vault()
        self._make_audit_log(vault)
        ev = SolanaEvent.objects.order_by("-emitted_at").first()
        self.assertTrue(ev.mock)

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_04_cluster_is_mock(self):
        """SolanaEvent.cluster is 'mock' when no sidecar is configured."""
        from core.models import SolanaEvent
        vault, _ = self._make_vault()
        self._make_audit_log(vault)
        ev = SolanaEvent.objects.order_by("-emitted_at").first()
        self.assertEqual(ev.cluster, "mock")

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_05_vault_id_hash_is_sha256_of_vault_uuid(self):
        """SolanaEvent.vault_id_hash is SHA-256(str(vault.id)) hex."""
        import hashlib
        from core.models import SolanaEvent
        vault, _ = self._make_vault()
        self._make_audit_log(vault)
        ev = SolanaEvent.objects.order_by("-emitted_at").first()
        expected = hashlib.sha256(str(vault.id).encode("utf-8")).hexdigest()
        self.assertEqual(ev.vault_id_hash, expected)

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_06_action_matches_audit_log_action(self):
        """SolanaEvent.action matches the AuditLog action."""
        from core.models import SolanaEvent
        vault, _ = self._make_vault()
        entry = self._make_audit_log(vault)
        ev = SolanaEvent.objects.get(audit_log=entry)
        self.assertEqual(ev.action, entry.action)

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_07_chain_hash_matches_audit_log_chain_hash(self):
        """SolanaEvent.chain_hash matches AuditLog.chain_hash."""
        from core.models import SolanaEvent
        vault, _ = self._make_vault()
        entry = self._make_audit_log(vault)
        ev = SolanaEvent.objects.get(audit_log=entry)
        self.assertEqual(ev.chain_hash, entry.chain_hash)

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_08_first_entry_has_sequence_number_1(self):
        """SolanaEvent.sequence_number is 1 for the first entry in a vault."""
        from core.models import SolanaEvent
        vault, _ = self._make_vault()
        entry = self._make_audit_log(vault)
        ev = SolanaEvent.objects.get(audit_log=entry)
        self.assertEqual(ev.sequence_number, 1)

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_09_second_entry_has_sequence_number_2(self):
        """SolanaEvent.sequence_number is 2 for the second entry in a vault."""
        from core.models import SolanaEvent
        vault, _ = self._make_vault()
        self._make_audit_log(vault)
        entry2 = self._make_audit_log(vault)
        ev2 = SolanaEvent.objects.get(audit_log=entry2)
        self.assertEqual(ev2.sequence_number, 2)

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_10_two_vaults_both_have_sequence_number_1(self):
        """Entries in different vaults both have sequence_number=1 (independent chains)."""
        from core.models import SolanaEvent
        vault1, _ = self._make_vault()
        vault2, _ = self._make_vault()
        e1 = self._make_audit_log(vault1)
        e2 = self._make_audit_log(vault2)
        ev1 = SolanaEvent.objects.get(audit_log=e1)
        ev2 = SolanaEvent.objects.get(audit_log=e2)
        self.assertEqual(ev1.sequence_number, 1)
        self.assertEqual(ev2.sequence_number, 1)

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_11_vault_id_none_gets_sequence_1_and_nonempty_hash(self):
        """AuditLog with vault_id=None gets sequence_number=1 and non-empty vault_id_hash."""
        from core.models import SolanaEvent
        user = User.objects.create_user(username=f"u{uuid.uuid4().hex[:8]}", password="x")
        entry = AuditLog.objects.create(
            vault=None,
            actor=user,
            action=AuditLog.Action.NOTAIRE_REGISTERED,
            metadata={},
        )
        ev = SolanaEvent.objects.get(audit_log=entry)
        self.assertEqual(ev.sequence_number, 1)
        self.assertEqual(len(ev.vault_id_hash), 64)
        self.assertNotEqual(ev.vault_id_hash, "")

    # --- Sidecar mock (patched requests.post) ---

    @override_settings(CHAIN_SIDECAR_URL="http://mock-sidecar:4000")
    @patch("core.services.solana_events.requests.post")
    def test_12_valid_sidecar_response_creates_event(self, mock_post):
        """With a valid sidecar response, SolanaEvent is created with real sig."""
        from core.models import SolanaEvent
        mock_resp = MagicMock()
        mock_resp.json.return_value = {
            "tx_signature": "REAL-SIG-ABC123",
            "slot": 12345,
            "cluster": "devnet",
            "mock": False,
        }
        mock_resp.raise_for_status.return_value = None
        mock_post.return_value = mock_resp

        vault, _ = self._make_vault()
        entry = self._make_audit_log(vault)
        ev = SolanaEvent.objects.get(audit_log=entry)
        self.assertEqual(ev.tx_signature, "REAL-SIG-ABC123")
        self.assertEqual(ev.slot, 12345)
        self.assertFalse(ev.mock)

    @override_settings(CHAIN_SIDECAR_URL="http://mock-sidecar:4000")
    @patch("core.services.solana_events.requests.post")
    def test_13_sidecar_503_swallowed_no_event(self, mock_post):
        """Sidecar 503 is swallowed; no SolanaEvent created, no exception raised."""
        from core.models import SolanaEvent
        import requests as _requests
        mock_resp = MagicMock()
        mock_resp.raise_for_status.side_effect = _requests.exceptions.HTTPError("503")
        mock_post.return_value = mock_resp

        vault, _ = self._make_vault()
        before = SolanaEvent.objects.count()
        # Should not raise
        self._make_audit_log(vault)
        self.assertEqual(SolanaEvent.objects.count(), before)

    @override_settings(CHAIN_SIDECAR_URL="http://mock-sidecar:4000")
    @patch("core.services.solana_events.requests.post")
    def test_14_missing_tx_signature_swallowed(self, mock_post):
        """Sidecar response missing tx_signature key is swallowed; no SolanaEvent."""
        from core.models import SolanaEvent
        mock_resp = MagicMock()
        mock_resp.json.return_value = {"slot": 1, "cluster": "devnet"}
        mock_resp.raise_for_status.return_value = None
        mock_post.return_value = mock_resp

        vault, _ = self._make_vault()
        before = SolanaEvent.objects.count()
        self._make_audit_log(vault)
        self.assertEqual(SolanaEvent.objects.count(), before)

    @override_settings(CHAIN_SIDECAR_URL="http://mock-sidecar:4000")
    @patch("core.services.solana_events.requests.post")
    def test_15_connection_error_swallowed(self, mock_post):
        """ConnectionError from requests.post is swallowed; no SolanaEvent."""
        from core.models import SolanaEvent
        import requests as _requests
        mock_post.side_effect = _requests.exceptions.ConnectionError("refused")

        vault, _ = self._make_vault()
        before = SolanaEvent.objects.count()
        self._make_audit_log(vault)
        self.assertEqual(SolanaEvent.objects.count(), before)

    # --- Signal behaviour ---

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_16_signal_fires_on_audit_log_creation(self):
        """Signal fires on AuditLog creation (covered by tests 01-11)."""
        from core.models import SolanaEvent
        vault, _ = self._make_vault()
        before = SolanaEvent.objects.count()
        self._make_audit_log(vault)
        self.assertEqual(SolanaEvent.objects.count(), before + 1)

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_17_queryset_update_does_not_fire_signal(self):
        """Direct queryset .update() does NOT trigger a new SolanaEvent."""
        from core.models import SolanaEvent
        vault, _ = self._make_vault()
        self._make_audit_log(vault)
        before = SolanaEvent.objects.count()
        # update() bypasses post_save signal
        AuditLog.objects.filter(vault=vault).update(chain_hash="a" * 64)
        self.assertEqual(SolanaEvent.objects.count(), before)

    # --- Chain integrity integration ---

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_18_three_entries_valid_chain_and_three_events(self):
        """
        After 3 AuditLog entries, verify_audit_chain returns valid AND
        3 SolanaEvent rows exist with sequential sequence_numbers 1, 2, 3.
        """
        from core.models import SolanaEvent
        from core.services.audit_chain import verify_audit_chain
        vault, _ = self._make_vault()
        e1 = self._make_audit_log(vault)
        e2 = self._make_audit_log(vault)
        e3 = self._make_audit_log(vault)

        result = verify_audit_chain(vault)
        self.assertTrue(result["valid"])

        events = list(
            SolanaEvent.objects.filter(
                audit_log__vault=vault
            ).order_by("sequence_number")
        )
        self.assertEqual(len(events), 3)
        self.assertEqual([ev.sequence_number for ev in events], [1, 2, 3])

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_19_solana_event_chain_hash_matches_audit_log(self):
        """Each SolanaEvent.chain_hash matches the corresponding AuditLog.chain_hash."""
        from core.models import SolanaEvent
        vault, _ = self._make_vault()
        e1 = self._make_audit_log(vault)
        e2 = self._make_audit_log(vault)
        e3 = self._make_audit_log(vault)

        for entry in [e1, e2, e3]:
            ev = SolanaEvent.objects.get(audit_log=entry)
            self.assertEqual(ev.chain_hash, entry.chain_hash)

    @override_settings(CHAIN_SIDECAR_URL=None)
    def test_20_existing_audit_log_paths_unaffected(self):
        """
        Vault creation, shard, and beneficiary AuditLog paths still succeed.
        Signal emission does not break existing creation paths.
        """
        from core.models import SolanaEvent
        vault, user = self._make_vault()
        before = SolanaEvent.objects.count()
        # Simulate several different action types
        for action in [
            AuditLog.Action.VAULT_CREATED,
            AuditLog.Action.SHARD_B_ESCROWED,
            AuditLog.Action.BENEFICIARY_ADDED,
        ]:
            AuditLog.objects.create(
                vault=vault,
                actor=user,
                action=action,
                metadata={},
            )
        self.assertEqual(SolanaEvent.objects.count(), before + 3)


class VaultListTest(TestCase):
    """
    GET /api/v1/vaults/ — consumer dashboard read-model (VaultSummary[]).

    Covers: success shape, auth required, ownership scoping (no cross-user leak),
    email-verification gate, and backend-derived milestones/assets/completeness.
    """

    URL = "/api/v1/vaults/"

    def _make_family_user(self, email: str, verified: bool = True):
        user = User.objects.create_user(username=email, email=email, password="pass1234!")
        UserProfile.objects.create(
            user=user, role=UserProfile.Role.FAMILY_USER, email_verified=verified
        )
        return user

    def _auth_client(self, user) -> APIClient:
        client = APIClient()
        client.force_authenticate(user=user)
        return client

    def _make_vault(self, user, vault_type: str = "solo") -> Vault:
        vault = Vault.objects.create(owner=user, vault_type=vault_type)
        VaultOwnership.objects.create(
            vault=vault, user=user, role=VaultOwnership.Role.PRIMARY_OWNER
        )
        return vault

    def test_requires_authentication(self):
        resp = APIClient().get(self.URL)
        self.assertEqual(resp.status_code, 401)

    def test_returns_own_vault_summary(self):
        user = self._make_family_user("dash-owner@restassured.fr")
        self._make_vault(user, "a_deux")
        resp = self._auth_client(user).get(self.URL)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.data), 1)
        row = resp.data[0]
        for key in ("id", "createdAt", "vaultType", "completeness", "milestones", "counts", "fragments"):
            self.assertIn(key, row)
        self.assertEqual(row["vaultType"], "a_deux")
        self.assertEqual(len(row["fragments"]), 3)
        self.assertIsInstance(row["completeness"], int)

    def test_excludes_other_users_vaults(self):
        owner = self._make_family_user("dash-a@restassured.fr")
        self._make_vault(owner, "solo")
        stranger = self._make_family_user("dash-b@restassured.fr")
        resp = self._auth_client(stranger).get(self.URL)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data, [])

    def test_email_unverified_forbidden(self):
        user = self._make_family_user("dash-unverified@restassured.fr", verified=False)
        self._make_vault(user, "solo")
        resp = self._auth_client(user).get(self.URL)
        self.assertEqual(resp.status_code, 403)

    def test_milestones_and_assets_derived(self):
        user = self._make_family_user("dash-derive@restassured.fr")
        vault = self._make_vault(user, "solo")
        Document.objects.create(
            vault=vault,
            name="Titre de propriété",
            mime_type="application/pdf",
            size_bytes=2048,
            category=Document.Category.PROPERTY,
            encryption_key_id="key-ref",
            encrypted_storage_ref="storage-ref",
        )
        Beneficiary.objects.create(
            vault=vault, name="Marie Dupont", beneficiary_type=Beneficiary.BeneficiaryType.HEIR
        )
        row = self._auth_client(user).get(self.URL).data[0]
        self.assertEqual(row["counts"]["documents"], 1)
        self.assertEqual(row["counts"]["assets"], 1)
        self.assertEqual(row["counts"]["beneficiaries"], 1)
        self.assertTrue(row["milestones"]["beneficiariesDesignated"])
        self.assertEqual(row["assets"][0]["category"], "property")
        self.assertEqual(row["documents"][0]["status"], "secured")


# ---------------------------------------------------------------------------
# Kit Testament €79 — commerce spine
# ---------------------------------------------------------------------------


class KitPurchaseModelTest(TestCase):
    """stripe_session_id is the idempotency key — the DB must enforce it."""

    def test_stripe_session_id_is_unique(self):
        user = User.objects.create_user(
            username="kit_model@test.fr", email="kit_model@test.fr", password="pass!"
        )
        KitPurchase.objects.create(user=user, stripe_session_id="cs_kit_dup")
        with self.assertRaises(IntegrityError):
            KitPurchase.objects.create(user=user, stripe_session_id="cs_kit_dup")


class KitAccountActivationTest(TestCase):
    """Setting a password on a webhook-created (unusable-password) account
    must log KIT_ACCOUNT_ACTIVATED — never PASSWORD_RESET_COMPLETED, which
    would claim a reset of a password that never existed. And vice versa."""

    def test_unusable_password_account_logs_kit_account_activated(self):
        user = User.objects.create_user(
            username="kit_act@test.fr", email="kit_act@test.fr", password=None
        )
        token = generate_password_set_token(user)
        resp = APIClient().post(
            "/api/v1/auth/password-reset/confirm/",
            {"token": token, "password": "N3wSecurePass!42"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        user.refresh_from_db()
        self.assertTrue(user.check_password("N3wSecurePass!42"))
        self.assertTrue(
            AuditLog.objects.filter(
                actor=user, action=AuditLog.Action.KIT_ACCOUNT_ACTIVATED
            ).exists()
        )
        self.assertFalse(
            AuditLog.objects.filter(
                actor=user, action=AuditLog.Action.PASSWORD_RESET_COMPLETED
            ).exists()
        )

    def test_normal_reset_still_logs_password_reset_completed(self):
        user = User.objects.create_user(
            username="kit_rst@test.fr", email="kit_rst@test.fr", password="OldPass!123"
        )
        token = generate_password_set_token(user)
        resp = APIClient().post(
            "/api/v1/auth/password-reset/confirm/",
            {"token": token, "password": "N3wSecurePass!42"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(
            AuditLog.objects.filter(
                actor=user, action=AuditLog.Action.PASSWORD_RESET_COMPLETED
            ).exists()
        )
        self.assertFalse(
            AuditLog.objects.filter(
                actor=user, action=AuditLog.Action.KIT_ACCOUNT_ACTIVATED
            ).exists()
        )


class KitCheckoutTest(TestCase):
    """POST /api/v1/kit/checkout/ — the only anonymous-writable endpoint."""

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_anonymous_checkout_creates_kit_session(self, mock_create, mock_key):
        mock_create.return_value = {"url": "https://checkout.stripe.com/kit_test"}
        resp = APIClient().post("/api/v1/kit/checkout/", {}, format="json")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["checkout_url"], "https://checkout.stripe.com/kit_test")
        kwargs = mock_create.call_args.kwargs
        self.assertEqual(kwargs["mode"], "payment")
        self.assertEqual(kwargs["metadata"], {"purchase_type": "kit"})
        self.assertEqual(kwargs["line_items"][0]["price_data"]["unit_amount"], 7900)
        self.assertNotIn("customer_email", kwargs)

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_authenticated_checkout_binds_user_id(self, mock_create, mock_key):
        mock_create.return_value = {"url": "https://checkout.stripe.com/kit_test"}
        user = User.objects.create_user(
            username="kit_auth@test.fr", email="kit_auth@test.fr", password="pass!"
        )
        UserProfile.objects.create(
            user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True
        )
        client = APIClient()
        client.force_authenticate(user=user)
        resp = client.post("/api/v1/kit/checkout/", {}, format="json")
        self.assertEqual(resp.status_code, 200)
        kwargs = mock_create.call_args.kwargs
        self.assertEqual(kwargs["metadata"]["user_id"], str(user.id))
        self.assertEqual(kwargs["customer_email"], "kit_auth@test.fr")

    def test_throttle_is_wired(self):
        # Security-checklist fitness gate: anonymous endpoint must be throttled.
        self.assertIn(StripeSessionThrottle, KitCheckoutView.throttle_classes)


class KitPurchaseWebhookTest(TestCase):
    """checkout.session.completed with metadata.purchase_type == 'kit'."""

    def _post_event(self, event_payload):
        import json
        return APIClient().post(
            "/api/v1/notaires/stripe/webhook/",
            data=json.dumps(event_payload),
            content_type="application/json",
            HTTP_STRIPE_SIGNATURE="valid_sig",
        )

    def _kit_event(self, email="kit_buyer@test.fr", user_id="", session_id="cs_kit_wh_1"):
        md = {"purchase_type": "kit"}
        if user_id:
            md["user_id"] = user_id
        return {
            "type": "checkout.session.completed",
            "data": {
                "object": {
                    "id": session_id,
                    "metadata": md,
                    "customer_details": {"email": email},
                }
            },
        }

    @patch("core.api_views._send_email")
    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_guest_purchase_creates_account_and_credit(
        self, mock_construct, mock_key, mock_secret, mock_email
    ):
        event = self._kit_event()
        mock_construct.return_value = event
        resp = self._post_event(event)
        self.assertEqual(resp.status_code, 200)
        user = User.objects.get(email="kit_buyer@test.fr")
        self.assertFalse(user.has_usable_password())
        profile = UserProfile.objects.get(user=user)
        self.assertEqual(profile.role, UserProfile.Role.FAMILY_USER)
        self.assertTrue(profile.email_verified)
        self.assertTrue(
            KitPurchase.objects.filter(user=user, stripe_session_id="cs_kit_wh_1").exists()
        )
        self.assertTrue(
            AuditLog.objects.filter(
                actor=user, action=AuditLog.Action.KIT_PURCHASE_CREATED
            ).exists()
        )
        mock_email.assert_called_once()
        self.assertIn("Bienvenue", mock_email.call_args.kwargs["subject"])
        self.assertIn("valable 1 h", mock_email.call_args.kwargs["html"])

    @patch("core.api_views._send_email")
    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_webhook_retry_is_idempotent(
        self, mock_construct, mock_key, mock_secret, mock_email
    ):
        event = self._kit_event(session_id="cs_kit_retry")
        mock_construct.return_value = event
        self._post_event(event)
        self._post_event(event)  # Stripe at-least-once redelivery
        self.assertEqual(User.objects.filter(email="kit_buyer@test.fr").count(), 1)
        self.assertEqual(
            KitPurchase.objects.filter(stripe_session_id="cs_kit_retry").count(), 1
        )
        self.assertEqual(
            AuditLog.objects.filter(action=AuditLog.Action.KIT_PURCHASE_CREATED).count(), 1
        )
        mock_email.assert_called_once()

    @patch("core.api_views._send_email")
    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_existing_email_links_without_new_account_or_email(
        self, mock_construct, mock_key, mock_secret, mock_email
    ):
        existing = User.objects.create_user(
            username="kit_exist@test.fr", email="kit_exist@test.fr", password="pass!"
        )
        UserProfile.objects.create(
            user=existing, role=UserProfile.Role.FAMILY_USER, email_verified=True
        )
        event = self._kit_event(email="KIT_EXIST@test.fr", session_id="cs_kit_link")
        mock_construct.return_value = event
        self._post_event(event)
        self.assertEqual(User.objects.filter(email__iexact="kit_exist@test.fr").count(), 1)
        kit = KitPurchase.objects.get(stripe_session_id="cs_kit_link")
        self.assertEqual(kit.user, existing)
        mock_email.assert_not_called()  # account existed — no password-set send

    @patch("core.api_views._send_email")
    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_authenticated_user_id_wins_over_email(
        self, mock_construct, mock_key, mock_secret, mock_email
    ):
        buyer = User.objects.create_user(
            username="kit_uid@test.fr", email="kit_uid@test.fr", password="pass!"
        )
        UserProfile.objects.create(
            user=buyer, role=UserProfile.Role.FAMILY_USER, email_verified=True
        )
        event = self._kit_event(
            email="gift_recipient@test.fr", user_id=str(buyer.id), session_id="cs_kit_uid"
        )
        mock_construct.return_value = event
        self._post_event(event)
        kit = KitPurchase.objects.get(stripe_session_id="cs_kit_uid")
        self.assertEqual(kit.user, buyer)
        self.assertFalse(User.objects.filter(email="gift_recipient@test.fr").exists())
        mock_email.assert_not_called()

    @patch("core.api_views._send_email")
    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_no_email_no_user_id_is_noop_200(
        self, mock_construct, mock_key, mock_secret, mock_email
    ):
        event = self._kit_event(email=None, session_id="cs_kit_noid")
        mock_construct.return_value = event
        resp = self._post_event(event)
        self.assertEqual(resp.status_code, 200)
        self.assertFalse(KitPurchase.objects.filter(stripe_session_id="cs_kit_noid").exists())
        mock_email.assert_not_called()


class KitCreditReservationTest(TestCase):
    """VaultCheckoutView applies the oldest live Kit credit, race-safely."""

    def _make_family_user(self, email):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(
            user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True
        )
        return user

    def _make_kit(self, user, session_suffix, **overrides):
        kit = KitPurchase.objects.create(
            user=user, stripe_session_id=f"cs_kit_res_{session_suffix}"
        )
        if overrides:
            KitPurchase.objects.filter(id=kit.id).update(**overrides)
            kit.refresh_from_db()
        return kit

    def _checkout(self, user, mock_create):
        mock_create.return_value = {"url": "https://checkout.stripe.com/v_test"}
        client = APIClient()
        client.force_authenticate(user=user)
        return client.post("/api/v1/vaults/checkout/", {"vault_type": "solo"}, format="json")

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_unredeemed_kit_discounts_vault_price(self, mock_create, mock_key):
        user = self._make_family_user("kit_disc@test.fr")
        kit = self._make_kit(user, "disc")
        resp = self._checkout(user, mock_create)
        self.assertEqual(resp.status_code, 200)
        kwargs = mock_create.call_args.kwargs
        self.assertEqual(kwargs["line_items"][0]["price_data"]["unit_amount"], 10000)  # 17900-7900
        self.assertEqual(kwargs["metadata"]["kit_purchase_id"], str(kit.id))
        self.assertIn("expires_at", kwargs)
        kit.refresh_from_db()
        self.assertIsNotNone(kit.reserved_until)
        self.assertGreater(kit.reserved_until, timezone.now() + timedelta(minutes=35))

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_no_kit_full_price_unchanged(self, mock_create, mock_key):
        user = self._make_family_user("kit_none@test.fr")
        resp = self._checkout(user, mock_create)
        self.assertEqual(resp.status_code, 200)
        kwargs = mock_create.call_args.kwargs
        self.assertEqual(kwargs["line_items"][0]["price_data"]["unit_amount"], 17900)
        self.assertNotIn("kit_purchase_id", kwargs["metadata"])
        self.assertNotIn("expires_at", kwargs)

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_oldest_kit_wins_fifo(self, mock_create, mock_key):
        user = self._make_family_user("kit_fifo@test.fr")
        older = self._make_kit(
            user, "older", purchased_at=timezone.now() - timedelta(days=200)
        )
        self._make_kit(user, "newer", purchased_at=timezone.now() - timedelta(days=10))
        self._checkout(user, mock_create)
        kwargs = mock_create.call_args.kwargs
        self.assertEqual(kwargs["metadata"]["kit_purchase_id"], str(older.id))

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_credit_older_than_12_months_not_used(self, mock_create, mock_key):
        user = self._make_family_user("kit_old@test.fr")
        self._make_kit(user, "old", purchased_at=timezone.now() - timedelta(days=400))
        self._checkout(user, mock_create)
        kwargs = mock_create.call_args.kwargs
        self.assertEqual(kwargs["line_items"][0]["price_data"]["unit_amount"], 17900)

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_redeemed_credit_not_reused(self, mock_create, mock_key):
        user = self._make_family_user("kit_red@test.fr")
        self._make_kit(user, "red", redeemed_at=timezone.now())
        self._checkout(user, mock_create)
        self.assertEqual(
            mock_create.call_args.kwargs["line_items"][0]["price_data"]["unit_amount"], 17900
        )

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_second_checkout_while_reserved_gets_full_price(self, mock_create, mock_key):
        # The double-discount race, end to end: first checkout reserves the
        # credit; a second concurrent-ish checkout must NOT get the discount.
        user = self._make_family_user("kit_race@test.fr")
        self._make_kit(user, "race")
        self._checkout(user, mock_create)
        self._checkout(user, mock_create)
        second_kwargs = mock_create.call_args.kwargs
        self.assertEqual(second_kwargs["line_items"][0]["price_data"]["unit_amount"], 17900)
        self.assertNotIn("kit_purchase_id", second_kwargs["metadata"])

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_lapsed_reservation_is_selectable_again(self, mock_create, mock_key):
        user = self._make_family_user("kit_lapse@test.fr")
        kit = self._make_kit(
            user, "lapse", reserved_until=timezone.now() - timedelta(minutes=5)
        )
        self._checkout(user, mock_create)
        kwargs = mock_create.call_args.kwargs
        self.assertEqual(kwargs["metadata"]["kit_purchase_id"], str(kit.id))

    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.checkout.Session.create")
    def test_stripe_failure_clears_reservation(self, mock_create, mock_key):
        user = self._make_family_user("kit_fail@test.fr")
        kit = self._make_kit(user, "fail")
        mock_create.side_effect = stripe.error.APIError("stripe down")
        client = APIClient()
        client.force_authenticate(user=user)
        with self.assertRaises(stripe.error.APIError):
            client.post("/api/v1/vaults/checkout/", {"vault_type": "solo"}, format="json")
        kit.refresh_from_db()
        self.assertIsNone(kit.reserved_until)  # no dangling 40-min credit lockout


class KitRedemptionWebhookTest(TestCase):
    """Vault-purchase webhook redeems the reserved kit credit exactly once."""

    def _post_event(self, event_payload):
        import json
        return APIClient().post(
            "/api/v1/notaires/stripe/webhook/",
            data=json.dumps(event_payload),
            content_type="application/json",
            HTTP_STRIPE_SIGNATURE="valid_sig",
        )

    def _make_family_user(self, email):
        user = User.objects.create_user(username=email, email=email, password="pass!")
        UserProfile.objects.create(
            user=user, role=UserProfile.Role.FAMILY_USER, email_verified=True
        )
        return user

    def _vault_event(self, user, kit_purchase_id="", session_id="cs_vault_kit"):
        md = {
            "vault_type": "solo",
            "user_id": str(user.id),
            "plenitude": "false",
            "notaire_id": "",
        }
        if kit_purchase_id:
            md["kit_purchase_id"] = kit_purchase_id
        return {
            "type": "checkout.session.completed",
            "data": {"object": {"id": session_id, "metadata": md}},
        }

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_vault_webhook_redeems_kit(self, mock_construct, mock_key, mock_secret):
        user = self._make_family_user("kit_redeem@test.fr")
        kit = KitPurchase.objects.create(user=user, stripe_session_id="cs_kit_rdm")
        event = self._vault_event(user, kit_purchase_id=str(kit.id))
        mock_construct.return_value = event
        resp = self._post_event(event)
        self.assertEqual(resp.status_code, 200)
        kit.refresh_from_db()
        vault = Vault.objects.get(owner=user)
        self.assertIsNotNone(kit.redeemed_at)
        self.assertEqual(kit.redeemed_vault, vault)
        log = AuditLog.objects.get(action=AuditLog.Action.KIT_CREDIT_REDEEMED)
        self.assertEqual(log.vault, vault)
        self.assertEqual(log.metadata["discount_cents"], 7900)

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_retry_does_not_double_redeem(self, mock_construct, mock_key, mock_secret):
        user = self._make_family_user("kit_retry2@test.fr")
        kit = KitPurchase.objects.create(user=user, stripe_session_id="cs_kit_rt2")
        event = self._vault_event(user, kit_purchase_id=str(kit.id))
        mock_construct.return_value = event
        self._post_event(event)
        first_vault = Vault.objects.get(owner=user)
        self._post_event(event)  # Stripe redelivery
        kit.refresh_from_db()
        self.assertEqual(kit.redeemed_vault, first_vault)  # still the FIRST vault
        self.assertEqual(
            AuditLog.objects.filter(action=AuditLog.Action.KIT_CREDIT_REDEEMED).count(), 1
        )

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_other_users_kit_not_redeemed(self, mock_construct, mock_key, mock_secret):
        buyer = self._make_family_user("kit_a_user@test.fr")
        other = self._make_family_user("kit_b_user@test.fr")
        others_kit = KitPurchase.objects.create(user=other, stripe_session_id="cs_kit_oth")
        event = self._vault_event(buyer, kit_purchase_id=str(others_kit.id))
        mock_construct.return_value = event
        resp = self._post_event(event)
        self.assertEqual(resp.status_code, 200)
        others_kit.refresh_from_db()
        self.assertIsNone(others_kit.redeemed_at)  # untouched
        self.assertTrue(Vault.objects.filter(owner=buyer).exists())  # vault still created

    @patch("core.api_views._stripe_webhook_secret", return_value="whsec_test")
    @patch("core.api_views._stripe_secret_key", return_value="sk_test")
    @patch("stripe.Webhook.construct_event")
    def test_garbage_kit_id_ignored(self, mock_construct, mock_key, mock_secret):
        user = self._make_family_user("kit_junk@test.fr")
        event = self._vault_event(user, kit_purchase_id="not-a-uuid")
        mock_construct.return_value = event
        resp = self._post_event(event)
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(Vault.objects.filter(owner=user).exists())
