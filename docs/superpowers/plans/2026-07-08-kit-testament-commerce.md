# Kit Testament €79 — Commerce Spine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the purchasable Kit Testament €79 backend — guest Stripe checkout, webhook-driven account + credit creation, and the race-safe 12-month credit toward any Coffre purchase.

**Architecture:** One new Django model (`KitPurchase`), one new anonymous-writable DRF view (`KitCheckoutView`), one new webhook handler branch, and two surgical modifications to existing money paths (`VaultCheckoutView` gains credit reservation; `_handle_vault_purchase_webhook` gains credit redemption). Everything else reuses existing primitives: `_send_email`, the `TimestampSigner` password-reset token, `StripeSessionThrottle`, and the `AuditLog` convention.

**Tech Stack:** Django 5 + DRF, Stripe Checkout Sessions (`payment` mode), Resend (email), SQLite (tests) / Postgres (prod).

**Spec:** `docs/superpowers/specs/2026-07-08-kit-testament-design.md` (final, 12 review-round commits). The questionnaire wizard + PDF delivery page are a **separate follow-on plan** — the spec explicitly defers their content decisions. This plan produces a complete, testable commerce flow on its own.

## Global Constraints

- **Branch:** all work on `kit-testament-billing`, forked from `feat/mjpm-page` (Task 1 creates it). Separate CAUTION-tier surface = separate branch, per this repo's standing convention.
- **Python:** the s2 worktree has NO `api/.venv`. Always use the main worktree's interpreter: `/home/grit/code/restassured/api/.venv/bin/python`. All test commands below assume `cd /home/grit/code/restassured-s2/api` first.
- **Test command shape:** `/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests.<ClassName> -v 2`
- **Prices (cents):** Kit = `7900`. Vault tiers: solo `17900`, a_deux `29900`, proche `34900` (`_VAULT_PRICES`, `api_views.py:2376`). Discounted solo = `10000`. Never let a discounted `unit_amount` go ≤ 0 (impossible with current prices; the constant guard is the price table itself).
- **Reservation windows:** `reserved_until = now + 40 minutes`; Stripe `expires_at = now + 35 minutes`. Reservation must always outlast the Stripe session — never narrow the 5-minute margin. Stripe rejects `expires_at` under 30 minutes.
- **Token:** salt `"password-reset"`, 1 h expiry (accepted by the existing `PasswordResetConfirmView`). The welcome email copy MUST say "valable 1 h" and name « Mot de passe oublié » as the fallback.
- **Audit actions (exact strings):** `kit_purchase_created`, `kit_account_activated`, `kit_credit_redeemed`.
- **Webhook semantics:** every handler returns HTTP 200 even on no-op (Stripe retry semantics); Stripe delivery is at-least-once — every creation keyed on `stripe_session_id` idempotency.
- **`KitPurchase.stripe_session_id` is immutable** — it is the Kit's own purchase session and the idempotency key. Never write a vault-checkout session id into it (see spec §3 for the bug this prevents). Vault-checkout binding goes through Stripe session `metadata.kit_purchase_id` only.
- **Migration numbering:** this branch generates `0028_kitpurchase`. PR #4 (`mjpm-billing-subscription`) already has a different `0028` on its branch. Whichever merges second renumbers then — do NOT pre-solve here.
- **Naming firewall:** the word "kit" never appears in vault/Coffre page copy. Backend identifiers and the Kit's own Stripe `product_data` are fine.
- **No new dependencies.** Django model checklist applies: `Meta`, `__str__`, readonly timestamps.
- **French copy register:** all user-facing strings in French, matching the existing email style in `serializers.py`.

---

### Task 1: Branch, `KitPurchase` model, audit actions, migration, admin

**Files:**
- Modify: `api/core/models.py` (model after `MaintenanceSubscription` ~line 726; audit actions after line 1005)
- Create: `api/core/migrations/0028_kitpurchase.py` (generated)
- Modify: `api/core/admin.py`
- Test: `api/core/tests.py`

**Interfaces:**
- Consumes: existing `Vault`, `get_user_model()`, `AuditLog.Action` enum.
- Produces: `KitPurchase` model with fields `id, user (FK PROTECT, related_name="kit_purchases"), stripe_session_id (unique), purchased_at, reserved_until, redeemed_at, redeemed_vault (FK PROTECT, related_name="kit_redemptions"), updated_at`. `AuditLog.Action.KIT_PURCHASE_CREATED / KIT_ACCOUNT_ACTIVATED / KIT_CREDIT_REDEEMED`. All later tasks import `KitPurchase` from `core.models`.

- [ ] **Step 1: Create the branch**

```bash
cd /home/grit/code/restassured-s2
git checkout feat/mjpm-page && git checkout -b kit-testament-billing
```

- [ ] **Step 2: Write the failing test**

In `api/core/tests.py`: add `KitPurchase` to the single-line `from core.models import ...` block (alphabetical — between `JurisdictionConfig` and `MaintenanceSubscription`). Add `from django.db import IntegrityError` below the existing `from django.core.exceptions import ...` line if not already imported. Then append at the end of the file:

```python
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
```

(`User` is already defined at module level in `tests.py`; `TestCase` already imported.)

- [ ] **Step 3: Run test to verify it fails**

```bash
cd /home/grit/code/restassured-s2/api
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests.KitPurchaseModelTest -v 2
```
Expected: FAIL — `ImportError: cannot import name 'KitPurchase'`.

- [ ] **Step 4: Write the model + audit actions**

In `api/core/models.py`, directly after `MaintenanceSubscription.__str__` (before the `# Session 5 — Document` banner, ~line 727):

```python
# ---------------------------------------------------------------------------
# Kit Testament €79 — standalone entry product + Coffre credit
# ---------------------------------------------------------------------------


class KitPurchase(models.Model):
    """
    Kit Testament €79 one-time purchase (Stripe checkout mode: "payment").

    Fully creditable toward any Coffre within 12 months of purchased_at.
    reserved_until marks a live vault-checkout reservation (Stripe session
    expires_at + 5 min margin); redeemed_at/redeemed_vault are set exactly
    once by the vault-purchase webhook.

    stripe_session_id is the Kit's OWN checkout session — immutable, and the
    idempotency key against Stripe's at-least-once webhook delivery. Vault
    checkout binds to this row via Stripe session metadata.kit_purchase_id,
    never by overwriting this field.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        get_user_model(),
        on_delete=models.PROTECT,
        related_name="kit_purchases",
    )
    stripe_session_id = models.CharField(max_length=100, unique=True)
    purchased_at = models.DateTimeField(auto_now_add=True)
    reserved_until = models.DateTimeField(null=True, blank=True)
    redeemed_at = models.DateTimeField(null=True, blank=True)
    redeemed_vault = models.ForeignKey(
        Vault,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="kit_redemptions",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Kit Testament Purchase"
        verbose_name_plural = "Kit Testament Purchases"

    def __str__(self) -> str:
        state = "redeemed" if self.redeemed_at else "credit available"
        return f"Kit €79 — {self.user} ({state})"
```

(`purchased_at` with `auto_now_add` IS the creation timestamp — a separate `created_at` would duplicate it; `updated_at` satisfies the project timestamp rule.)

In the `AuditLog.Action` choices, directly after `MAINTENANCE_SUBSCRIPTION_CREATED` (line 1005):

```python
        # Kit Testament €79 (spec 2026-07-08)
        KIT_PURCHASE_CREATED = "kit_purchase_created", "Kit Testament acheté (Stripe)"
        KIT_ACCOUNT_ACTIVATED = "kit_account_activated", "Compte Kit activé (mot de passe défini)"
        KIT_CREDIT_REDEEMED = "kit_credit_redeemed", "Crédit Kit déduit d'un achat de coffre"
```

- [ ] **Step 5: Generate the migration (same commit as the model — repo rule)**

```bash
cd /home/grit/code/restassured-s2/api
/home/grit/code/restassured/api/.venv/bin/python manage.py makemigrations core --name kitpurchase
/home/grit/code/restassured/api/.venv/bin/python manage.py check
```
Expected: creates `core/migrations/0028_kitpurchase.py` containing `CreateModel KitPurchase` AND `AlterField auditlog.action`; check passes with no issues.

- [ ] **Step 6: Register the admin**

In `api/core/admin.py`: add `KitPurchase` to the existing `from core.models import ...` (or `from .models import ...`) block — match the form already there. After `MaintenanceSubscriptionAdmin` (~line 163):

```python
@admin.register(KitPurchase)
class KitPurchaseAdmin(admin.ModelAdmin):
    list_display = ("user", "purchased_at", "reserved_until", "redeemed_at", "redeemed_vault")
    list_filter = (("redeemed_at", admin.EmptyFieldListFilter),)
    search_fields = ("user__email", "stripe_session_id")
    readonly_fields = ("stripe_session_id", "purchased_at", "updated_at")
```

- [ ] **Step 7: Run test to verify it passes**

```bash
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests.KitPurchaseModelTest -v 2
```
Expected: PASS (1 test).

- [ ] **Step 8: Commit**

```bash
cd /home/grit/code/restassured-s2
git add api/core/models.py api/core/migrations/0028_kitpurchase.py api/core/admin.py api/core/tests.py
git commit -m "feat(api): KitPurchase model + kit audit actions

Kit Testament €79 spec (docs/superpowers/specs/2026-07-08-kit-testament-design.md).
stripe_session_id unique = webhook idempotency key. PROTECT on both FKs per
billing-record convention. Migration 0028 collides with PR #4's 0028 — renumber
at merge time."
```

---

### Task 2: `generate_password_set_token` extraction + `KIT_ACCOUNT_ACTIVATED` branch

**Files:**
- Modify: `api/core/serializers.py` (helper above `PasswordResetRequestSerializer` ~line 796; two-line replacement inside its `save()` ~lines 817–818; branch in `PasswordResetConfirmSerializer.save()` ~lines 870–879)
- Test: `api/core/tests.py`

**Interfaces:**
- Consumes: `signing.TimestampSigner` (already imported in `serializers.py`), `AuditLog.Action.KIT_ACCOUNT_ACTIVATED` (Task 1).
- Produces: `generate_password_set_token(user) -> str` in `core.serializers` — Task 4's webhook handler calls it. `PasswordResetConfirmSerializer` now logs `KIT_ACCOUNT_ACTIVATED` when the account had no usable password, `PASSWORD_RESET_COMPLETED` otherwise.

- [ ] **Step 1: Write the failing tests**

Append to `api/core/tests.py` (add `generate_password_set_token` to imports: `from core.serializers import generate_password_set_token` — new line after the existing `from core.api_views import ...` line):

```python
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
```

- [ ] **Step 2: Run tests to verify they fail correctly**

```bash
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests.KitAccountActivationTest -v 2
```
Expected: FAIL — first `ImportError: cannot import name 'generate_password_set_token'`. (After Step 3's helper alone, test 1 would still fail on the audit assertion — that is the true RED for the branch.)

- [ ] **Step 3: Implement**

In `api/core/serializers.py`, directly above `class PasswordResetRequestSerializer` (~line 796):

```python
def generate_password_set_token(user) -> str:
    """Signed token accepted by PasswordResetConfirmView (salt='password-reset',
    1 h expiry). Shared by the password-reset request flow and the Kit guest-
    account welcome email — extracted at its second use."""
    signer = signing.TimestampSigner(salt="password-reset")
    return signer.sign(str(user.pk))
```

Inside `PasswordResetRequestSerializer.save()`, replace the two lines (~817–818):

```python
        signer = signing.TimestampSigner(salt="password-reset")
        token = signer.sign(str(user.pk))
```

with:

```python
        token = generate_password_set_token(user)
```

Replace `PasswordResetConfirmSerializer.save()` (~lines 870–879) with:

```python
    def save(self) -> None:  # type: ignore[override]
        user = self.validated_data["_user"]
        first_activation = not user.has_usable_password()
        user.set_password(self.validated_data["password"])
        user.save(update_fields=["password"])
        AuditLog.objects.create(
            vault=None,
            actor=user,
            action=(
                AuditLog.Action.KIT_ACCOUNT_ACTIVATED
                if first_activation
                else AuditLog.Action.PASSWORD_RESET_COMPLETED
            ),
            metadata={},
        )
```

- [ ] **Step 4: Run new tests + full module (this task touches existing auth behavior)**

```bash
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests.KitAccountActivationTest -v 2
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests -v 0
```
Expected: 2 new tests PASS; full module passes (existing password-reset tests all used accounts created with real passwords, so they keep logging `PASSWORD_RESET_COMPLETED`).

- [ ] **Step 5: Commit**

```bash
cd /home/grit/code/restassured-s2
git add api/core/serializers.py api/core/tests.py
git commit -m "feat(api): extract generate_password_set_token, truthful first-activation audit

Unusable-password accounts (Kit guest checkout) log KIT_ACCOUNT_ACTIVATED on
first password set instead of PASSWORD_RESET_COMPLETED — an account that never
had a password cannot have one 'reset'."
```

---

### Task 3: `KitCheckoutView` + URL

**Files:**
- Modify: `api/core/api_views.py` (constant near `_VAULT_PRICES` ~line 2381; view after `VaultCheckoutView` ~line 2452; import line 16)
- Modify: `api/core/urls.py`
- Test: `api/core/tests.py`

**Interfaces:**
- Consumes: `StripeSessionThrottle` (`api_views.py:667`), `_stripe_secret_key`, `stripe`.
- Produces: `POST /api/v1/kit/checkout/` returning `{"checkout_url": ...}`; Stripe metadata `{"purchase_type": "kit"}` (+ `"user_id"` when authenticated); `_KIT_PRICE_CENTS = 7900` module constant reused by Task 5.

- [ ] **Step 1: Write the failing tests**

In `api/core/tests.py`, extend the existing `from core.api_views import LoginThrottle, _get_client_ip` line to also import `KitCheckoutView, StripeSessionThrottle`. Append:

```python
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
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests.KitCheckoutTest -v 2
```
Expected: FAIL — `ImportError: cannot import name 'KitCheckoutView'`.

- [ ] **Step 3: Implement**

In `api/core/api_views.py`:

Line 16, replace `from rest_framework.permissions import IsAuthenticated` with:

```python
from rest_framework.permissions import AllowAny, IsAuthenticated
```

After `_PLENITUDE_PRICE_CENTS = 10000  # €100` (line 2381):

```python
_KIT_PRICE_CENTS = 7900  # €79 — also the exact credit deducted at Coffre checkout
```

After `VaultCheckoutView` (below line 2451's `return`, before the `# Session 19 — Maintenance subscription checkout` banner):

```python
class KitCheckoutView(APIView):
    """
    POST /api/v1/kit/checkout/

    Creates a Stripe Checkout session (mode=payment) for the Kit Testament (€79).

    AllowAny BY DESIGN — Kit is guest checkout: Stripe's hosted page collects
    the buyer's email; the account is created by the webhook on payment
    completion, never before. This is the only anonymous-writable endpoint in
    the API, throttled via stripe_session (20/h; IP-based for anonymous).

    Authenticated buyers skip guest account creation: user_id in metadata
    binds the purchase to their existing account.
    """

    permission_classes = [AllowAny]
    throttle_classes = [StripeSessionThrottle]

    def post(self, request: Request) -> Response:
        metadata = {"purchase_type": "kit"}
        extra_kwargs = {}
        if request.user.is_authenticated:
            metadata["user_id"] = str(request.user.id)
            if request.user.email:
                extra_kwargs["customer_email"] = request.user.email

        frontend_url = getattr(settings, "FRONTEND_URL", "https://app.restassured.fr")
        stripe.api_key = _stripe_secret_key()
        checkout_session = stripe.checkout.Session.create(
            mode="payment",
            line_items=[
                {
                    "price_data": {
                        "currency": "eur",
                        "unit_amount": _KIT_PRICE_CENTS,
                        "product_data": {
                            "name": "RestAssured — Kit Testament",
                            "description": "Modèle personnalisé de testament olographe + clause bénéficiaire",
                        },
                    },
                    "quantity": 1,
                }
            ],
            metadata=metadata,
            success_url=f"{frontend_url}/kit/merci?session_id={{CHECKOUT_SESSION_ID}}",
            cancel_url=f"{frontend_url}/kit",
            **extra_kwargs,
        )
        return Response({"checkout_url": checkout_session["url"]})
```

(The `/kit/merci` and `/kit` pages don't exist yet — they belong to the wizard/delivery plan; the URLs are config-relative and harmless until then.)

In `api/core/urls.py`: add `KitCheckoutView,` to the `from core.api_views import (` block (alphabetical — before `KycSessionView`). Add after line 98 (`vaults/checkout/`):

```python
    path("kit/checkout/", KitCheckoutView.as_view(), name="kit-checkout"),
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests.KitCheckoutTest -v 2
```
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
cd /home/grit/code/restassured-s2
git add api/core/api_views.py api/core/urls.py api/core/tests.py
git commit -m "feat(api): KitCheckoutView — anonymous Stripe checkout for Kit Testament

AllowAny by design (guest checkout; Stripe hosted page collects email),
throttled via existing StripeSessionThrottle. metadata.purchase_type=kit
is the webhook routing key."
```

---

### Task 4: Webhook routing branch + `_handle_kit_purchase_webhook`

**Files:**
- Modify: `api/core/api_views.py` (routing at `_route_checkout_completed` lines 1767–1786; new handler after `_handle_maintenance_webhook`; imports lines 25 and 37)
- Test: `api/core/tests.py`

**Interfaces:**
- Consumes: `KitPurchase`, `UserProfile` (Task 1), `generate_password_set_token`, `_send_email` (Task 2), `_get_client_ip`.
- Produces: `checkout.session.completed` events with `metadata.purchase_type == "kit"` create (idempotently) the user account + `KitPurchase` + `KIT_PURCHASE_CREATED` audit entry + welcome email. Task 6 relies on nothing here; independent.

- [ ] **Step 1: Write the failing tests**

Append to `api/core/tests.py`:

```python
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
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests.KitPurchaseWebhookTest -v 2
```
Expected: FAIL — all 5 tests: kit events fall through `_route_checkout_completed`'s silent no-op (200 but nothing created), and `core.api_views._send_email` doesn't exist yet as an importable attribute to patch (AttributeError). Both failure modes are the RED we want.

- [ ] **Step 3: Implement**

In `api/core/api_views.py`:

Line 25: add `KitPurchase` and `UserProfile` to the single-line `from core.models import ...` (alphabetical: `Identity, KitPurchase, MaintenanceSubscription, ...` and `UserProfile` before `Vault`).

Line 37 block `from core.serializers import (`: add `_send_email,` and `generate_password_set_token,` (keep the block's existing ordering style).

In `_route_checkout_completed`, insert before the final `return Response(status=status.HTTP_200_OK)` (line 1786):

```python
    if metadata.get("purchase_type") == "kit":
        return _handle_kit_purchase_webhook(event, request)
```

and update its docstring routing list to:

```python
      1. recovery_case_id present → recovery fee payment
      2. vault_type present       → vault purchase (Session 19)
      3. subscription_type=maintenance → maintenance sub (Session 19)
      4. purchase_type=kit        → Kit Testament €79
      5. no match                 → silently return 200
```

After `_handle_maintenance_webhook` ends, add:

```python
def _handle_kit_purchase_webhook(event: dict, request: Request) -> Response:
    """
    Handle checkout.session.completed where metadata.purchase_type == "kit".

    Creates the KitPurchase credit and, for guest checkouts, the buyer's
    account (User + UserProfile(role=FAMILY_USER, email_verified=True)) —
    all in one transaction. Idempotent on stripe_session_id: Stripe delivers
    webhooks at-least-once; a retry must not mint a second purchase or user.
    The welcome email (password-set link, 1 h) is sent only on first
    delivery, after the transaction commits — a send failure triggers a
    Stripe retry that lands on the idempotent path, and the buyer can always
    recover via « Mot de passe oublié ».
    """
    session_obj = event.get("data", {}).get("object", {})
    metadata = session_obj.get("metadata", {})
    session_id = session_obj.get("id", "")
    email = ((session_obj.get("customer_details") or {}).get("email") or "").lower()
    user_id = metadata.get("user_id", "")

    if not session_id:
        return Response(status=status.HTTP_200_OK)

    User = get_user_model()
    user = None
    if user_id:
        try:
            user = User.objects.get(id=user_id)
        except (User.DoesNotExist, ValueError):
            user = None

    account_created = False
    with transaction.atomic():
        if user is None:
            if not email:
                return Response(status=status.HTTP_200_OK)
            user = User.objects.filter(email__iexact=email).first()
            if user is None:
                user = User.objects.create_user(username=email, email=email, password=None)
                UserProfile.objects.create(
                    user=user,
                    role=UserProfile.Role.FAMILY_USER,
                    # Stripe payment to this email + the password-set link sent to
                    # it is at least as strong a proof as the verification-link flow.
                    email_verified=True,
                )
                account_created = True
        kit, kit_created = KitPurchase.objects.get_or_create(
            stripe_session_id=session_id,
            defaults={"user": user},
        )
        if kit_created:
            AuditLog.objects.create(
                vault=None,
                actor=user,
                action=AuditLog.Action.KIT_PURCHASE_CREATED,
                metadata={"stripe_session_id": session_id, "account_created": account_created},
                ip_address=_get_client_ip(request),
            )

    if kit_created and account_created:
        site_url = getattr(settings, "SITE_URL", "http://localhost:8000")
        token = generate_password_set_token(user)
        set_url = f"{site_url}/api/v1/auth/password-reset/confirm/?token={token}"
        _send_email(
            to=user.email,
            subject="Bienvenue — activez votre compte RestAssured",
            html=(
                f"<p>Bonjour,</p>"
                f"<p>Votre Kit Testament est payé. Définissez votre mot de passe pour "
                f"accéder à votre compte (lien valable 1 h) :</p>"
                f"<p><a href='{set_url}'>{set_url}</a></p>"
                f"<p>Lien expiré ? Utilisez « Mot de passe oublié » avec cette adresse e-mail.</p>"
            ),
        )

    return Response(status=status.HTTP_200_OK)
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests.KitPurchaseWebhookTest -v 2
```
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
cd /home/grit/code/restassured-s2
git add api/core/api_views.py api/core/tests.py
git commit -m "feat(api): kit purchase webhook — guest account + credit, idempotent

purchase_type=kit routing branch (closes the silent no-op fallthrough for
kit sessions). get_or_create on stripe_session_id absorbs Stripe's
at-least-once redelivery. Welcome email reuses the password-set token with
distinct copy — not the password-reset text."
```

---

### Task 5: Credit reservation in `VaultCheckoutView`

**Files:**
- Modify: `api/core/api_views.py` (`VaultCheckoutView.post()` lines 2398–2451; imports)
- Test: `api/core/tests.py`

**Interfaces:**
- Consumes: `KitPurchase`, `_KIT_PRICE_CENTS`.
- Produces: vault checkout sessions carry `metadata.kit_purchase_id` + `expires_at` when a credit is reserved; `KitPurchase.reserved_until` set under `select_for_update()`. Task 6's redemption reads `metadata.kit_purchase_id`.

- [ ] **Step 1: Write the failing tests**

Append to `api/core/tests.py`:

```python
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
```

(If `stripe.error.APIError` is unavailable in the installed stripe version, use `stripe.StripeError` — check with `python -c "import stripe; stripe.error.APIError"`.)

- [ ] **Step 2: Run tests to verify they fail**

```bash
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests.KitCreditReservationTest -v 2
```
Expected: FAIL — discount/metadata/reservation assertions fail (view still charges full price and sets no metadata); `test_no_kit_full_price_unchanged` may already pass (it asserts current behavior — that is its job as the regression guard).

- [ ] **Step 3: Implement**

In `api/core/api_views.py`:

Add imports (after line 12 `from django.db import IntegrityError, transaction`):

```python
from datetime import timedelta

from django.db.models import Q
```

(Follow the file's existing import grouping — stdlib `datetime` up with the other stdlib imports, `Q` with the django imports.)

In `VaultCheckoutView.post()`, replace everything from `frontend_url = ...` (line 2436) through the `return` (line 2451) with:

```python
        # Kit credit: reserve the oldest live credit BEFORE creating the Stripe
        # session — the discount is decided here, so the race guard must be
        # here, not (only) at webhook time. See spec §3.
        kit_credit = None
        now = timezone.now()
        with transaction.atomic():
            kit_credit = (
                KitPurchase.objects.select_for_update()
                .filter(
                    user=request.user,
                    redeemed_at__isnull=True,
                    purchased_at__gte=now - timedelta(days=365),
                )
                .filter(Q(reserved_until__isnull=True) | Q(reserved_until__lt=now))
                .order_by("purchased_at")
                .first()
            )
            if kit_credit is not None:
                # Must outlast the Stripe session (expires_at below) — never narrow.
                kit_credit.reserved_until = now + timedelta(minutes=40)
                kit_credit.save(update_fields=["reserved_until"])

        metadata = {
            "vault_type": vault_type,
            "user_id": str(request.user.id),
            "plenitude": str(plenitude).lower(),
            "notaire_id": str(notaire.id) if notaire else "",
        }
        session_kwargs = {}
        if kit_credit is not None:
            line_items[0]["price_data"]["unit_amount"] = base_cents - _KIT_PRICE_CENTS
            metadata["kit_purchase_id"] = str(kit_credit.id)
            # Stripe floor is 30 min; 35 keeps latency from tripping it.
            session_kwargs["expires_at"] = int((now + timedelta(minutes=35)).timestamp())

        frontend_url = getattr(settings, "FRONTEND_URL", "https://app.restassured.fr")
        stripe.api_key = _stripe_secret_key()
        try:
            checkout_session = stripe.checkout.Session.create(
                mode="payment",
                line_items=line_items,
                metadata=metadata,
                success_url=f"{frontend_url}/vault/success?session_id={{CHECKOUT_SESSION_ID}}",
                cancel_url=f"{frontend_url}/vault/checkout",
                **session_kwargs,
            )
        except Exception:
            # A dangling reservation would silently cost the buyer their credit
            # on retry for 40 minutes.
            if kit_credit is not None:
                KitPurchase.objects.filter(id=kit_credit.id).update(reserved_until=None)
            raise

        return Response({"checkout_url": checkout_session["url"]})
```

(The original inline `metadata={...}` inside `Session.create` moves up into the `metadata` variable — content identical when no credit exists.)

- [ ] **Step 4: Run new tests + full module (this task touches an existing money path)**

```bash
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests.KitCreditReservationTest -v 2
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests -v 0
```
Expected: 8 new tests PASS; full module passes (existing `VaultCheckout` tests unaffected — no-credit path emits identical Stripe kwargs).

- [ ] **Step 5: Commit**

```bash
cd /home/grit/code/restassured-s2
git add api/core/api_views.py api/core/tests.py
git commit -m "feat(api): kit credit reservation at vault checkout

select_for_update + reserved_until=+40min at session creation — the discount
is decided here, so the double-discount race must be closed here, not at
webhook time. Stripe expires_at=+35min (reservation always outlasts session).
Stripe-call failure clears the reservation."
```

---

### Task 6: Credit redemption in `_handle_vault_purchase_webhook` + full verification

**Files:**
- Modify: `api/core/api_views.py` (`_handle_vault_purchase_webhook`, lines 1789–1849)
- Test: `api/core/tests.py`

**Interfaces:**
- Consumes: `metadata.kit_purchase_id` (Task 5), `KitPurchase`, `_KIT_PRICE_CENTS`, `AuditLog.Action.KIT_CREDIT_REDEEMED`.
- Produces: `redeemed_at`/`redeemed_vault` set exactly once, in the same transaction as the Vault creation; `KIT_CREDIT_REDEEMED` audit entry.

- [ ] **Step 1: Write the failing tests**

Append to `api/core/tests.py`:

```python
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
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests.KitRedemptionWebhookTest -v 2
```
Expected: `test_vault_webhook_redeems_kit` and `test_retry_does_not_double_redeem` FAIL (nothing redeems); the other two may already pass (they assert the vault-creation path survives bad kit ids — regression guards).

- [ ] **Step 3: Implement**

In `api/core/api_views.py`: ensure `from django.core.exceptions import ValidationError` is imported (add alongside the other django imports if missing — used for malformed-UUID lookups).

In `_handle_vault_purchase_webhook`, inside the existing `with transaction.atomic():` block, after the `if notaire is not None:` AuditLog block (line 1847) and before the block closes:

```python
        kit_purchase_id = metadata.get("kit_purchase_id", "")
        if kit_purchase_id:
            try:
                kit = KitPurchase.objects.select_for_update().get(
                    id=kit_purchase_id, user=user
                )
            except (KitPurchase.DoesNotExist, ValidationError, ValueError):
                kit = None
            if kit is not None and kit.redeemed_at is None:
                kit.redeemed_at = timezone.now()
                kit.redeemed_vault = vault
                kit.save(update_fields=["redeemed_at", "redeemed_vault"])
                AuditLog.objects.create(
                    vault=vault,
                    actor=user,
                    action=AuditLog.Action.KIT_CREDIT_REDEEMED,
                    metadata={
                        "kit_purchase_id": kit_purchase_id,
                        "discount_cents": _KIT_PRICE_CENTS,
                    },
                    ip_address=_get_client_ip(request),
                )
```

Also update the handler's docstring first line to: `Creates Vault, VaultOwnership, and AuditLog records for the purchaser; redeems the reserved Kit credit (metadata.kit_purchase_id) exactly once.`

- [ ] **Step 4: Run new tests, then the ENTIRE suite**

```bash
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests.KitRedemptionWebhookTest -v 2
/home/grit/code/restassured/api/.venv/bin/python manage.py test core.tests -v 1
```
Expected: 4 new tests PASS; full suite passes (was 462 tests before this plan; now ~485).

- [ ] **Step 5: Commit**

```bash
cd /home/grit/code/restassured-s2
git add api/core/api_views.py api/core/tests.py
git commit -m "feat(api): redeem kit credit in vault-purchase webhook

Direct lookup by metadata.kit_purchase_id under select_for_update, inside the
same transaction that creates the Vault. redeemed_at re-check makes Stripe
redelivery a no-op. Ownership enforced (user= on the lookup): a kit id
belonging to another user is ignored, vault creation unaffected."
```

---

## Out of scope for this plan (per spec §4 + open questions)

- Questionnaire wizard, PDF generation, `/kit` and `/kit/merci` www pages — follow-on plan after content decisions.
- Refund handling for `KitPurchase` (pre-existing codebase-wide gap; manual support stopgap documented in spec).
- Rétractation-right copy (counsel-gated).
- Any `packages/crypto` or frontend change — this plan is api-only, so `/ultrareview` is not triggered; `/review` before merge still applies.
