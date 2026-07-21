"""
core/models.py — Sessions 1, 5, 13, 22.

Session 1: UserProfile, AdminInvitation
Session 5: NotairePartner, Identity, Vault, VaultOwnership, VaultPurchase,
           PlenitudePurchase, MaintenanceSubscription, Document, Beneficiary,
           ConditionalPermission, ShareEscrow, AuditLog,
           MJPMOrganisation, MJPMMeasure
Session 13: Vault.trigger_state (TriggerState state machine),
            DeathDeclaration, INSEEDeathRecord, ClosureLetter
Session 22: JurisdictionConfig + jurisdiction field on Vault, NotairePartner,
            RecoveryCase, ClientInvite, AuditAnchor
"""

import uuid
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


# ---------------------------------------------------------------------------
# Session 22 — Jurisdiction configuration
# ---------------------------------------------------------------------------


class JurisdictionConfig(models.Model):
    """
    Jurisdiction-specific configuration for multi-jurisdiction expansion.

    Each row represents one legal jurisdiction. Only active=True jurisdictions
    are served. France ("fr") is always active and is the only active jurisdiction
    in Phase 1.

    Activation mechanism: flip active=True in Django admin — no deploy needed.
    The is_jurisdiction_active() utility in core/utils/jurisdiction.py reads this.

    Legal systems:
      napoleonic_french  — France, Belgium, Luxembourg, Québec (civil law notaire model)
      napoleonic_spanish — Spain (notario, legítima differs from réserve héréditaire)
      germanic_civil     — Austria, Germany (not currently targeted)
      common_law_pitched — Singapore, UAE DIFC, UK (solicitor/advocate model;
                           requires government pitch / regulatory accreditation)
      mixed_civil_islamic — UAE onshore (not DIFC); not currently targeted
    """

    class LegalSystem(models.TextChoices):
        NAPOLEONIC_FRENCH = "napoleonic_french", "Napoleonic / French civil law"
        NAPOLEONIC_SPANISH = "napoleonic_spanish", "Napoleonic / Spanish civil law"
        GERMANIC_CIVIL = "germanic_civil", "Germanic civil law"
        COMMON_LAW_PITCHED = "common_law_pitched", "Common law (government pitch model)"
        MIXED_CIVIL_ISLAMIC = "mixed_civil_islamic", "Mixed civil / Islamic law"

    code = models.CharField(
        max_length=10,
        primary_key=True,
        help_text="ISO 3166 jurisdiction code (e.g. 'fr', 'be-fr', 'lu', 'ca-qc', 'sg').",
    )
    name = models.CharField(max_length=100)
    legal_system = models.CharField(
        max_length=30,
        choices=LegalSystem.choices,
    )
    partner_role_label = models.CharField(
        max_length=50,
        help_text="Consumer-facing label for the professional role in this jurisdiction.",
    )
    partner_role_label_en = models.CharField(
        max_length=50,
        help_text="English equivalent of the professional role label.",
    )
    active = models.BooleanField(
        default=False,
        help_text=(
            "True = this jurisdiction is live. Flip to True in admin to activate — "
            "no deploy needed. France ('fr') is always active regardless of this flag."
        ),
    )
    features_active = models.BooleanField(
        default=False,
        help_text=(
            "True when jurisdiction-specific features are "
            "available for use within other active "
            "jurisdictions — asset detection, document "
            "checklist variations, recovery fee framing, "
            "Concierge upsell — without this jurisdiction "
            "being a full launched market (active). "
            "Independent of active. "
            "Always treated as True for 'fr'. "
            "Example: lu features_active=True enables "
            "Luxembourg asset detection for French users "
            "with Luxembourg property, without Luxembourg "
            "being a launched market."
        ),
    )
    recovery_fee_rate = models.DecimalField(
        max_digits=5,
        decimal_places=4,
        default=Decimal("0.015"),
        help_text="Recovery fee as a fraction of estate value (1.5% = 0.015).",
    )
    recovery_fee_floor = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("300.00"),
    )
    recovery_fee_cap = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=Decimal("5000.00"),
    )
    currency = models.CharField(max_length=3, default="EUR")
    vault_price_solo = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("179.00")
    )
    vault_price_a_deux = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("299.00")
    )
    vault_price_proche = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("349.00")
    )
    plenitude_price = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("100.00")
    )
    maintenance_price = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("69.00")
    )
    concierge_price = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("149.00")
    )
    competitor_context = models.TextField(
        blank=True,
        default="",
        help_text="Notes on local competitors per jurisdiction.",
    )
    notes = models.TextField(
        blank=True,
        default="",
        help_text=(
            "Legal clearances required, regulatory body, entry status, "
            "and any open questions before activation."
        ),
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Jurisdiction Config"
        verbose_name_plural = "Jurisdiction Configs"
        ordering = ["code"]

    def __str__(self) -> str:
        status = "active" if self.active else "inactive"
        return f"{self.name} ({self.code}) — {status}"


# ---------------------------------------------------------------------------
# Session 1 — User / Auth
# ---------------------------------------------------------------------------


class UserProfile(models.Model):
    """
    Extends Django's built-in User with a role for API permission checks.

    Role logic (enforced at API layer in permissions.py):
      FAMILY_USER        — vault owner, primary self-service user
      MJPM_PRACTITIONER  — B2B operator managing wards under judicial mandate
      NOTAIRE            — partner notaire, accesses /dossiers dashboard
      HEIR               — post-mortem access only; provisioned via ERC-4337 in Session 16
      ADMIN_STAFF        — RestAssured operations staff; Django admin access
    """

    class Role(models.TextChoices):
        FAMILY_USER = "family_user", "Family User"
        MJPM_PRACTITIONER = "mjpm_practitioner", "MJPM / Mandataire"
        NOTAIRE = "notaire", "Notaire"
        HEIR = "heir", "Heir"
        ADMIN_STAFF = "admin_staff", "Admin Staff"

    user = models.OneToOneField(
        get_user_model(),
        on_delete=models.CASCADE,
        related_name="profile",
    )
    role = models.CharField(
        max_length=25,
        choices=Role.choices,
        help_text="Determines API permissions and UI routing.",
    )
    email_verified = models.BooleanField(
        default=False,
        help_text="True once the user has clicked the Resend verification link. Vault creation is gated on this.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"{self.user.email} ({self.role})"

    def clean(self) -> None:
        if self.role == self.Role.HEIR:
            raise ValidationError(
                "Heir profiles are provisioned automatically at post-mortem reveal. "
                "Do not create them manually."
            )

    class Meta:
        verbose_name = "User Profile"
        verbose_name_plural = "User Profiles"


class AdminInvitation(models.Model):
    """One-time invite token for admin users. Managed via Django admin. Expires 72 h."""

    email = models.EmailField(unique=True)
    token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    used = models.BooleanField(default=False)

    def is_valid(self) -> bool:
        return not self.used and (timezone.now() - self.created_at) < timedelta(hours=72)

    def __str__(self) -> str:
        status = "used" if self.used else ("expired" if not self.is_valid() else "pending")
        return f"{self.email} ({status})"

    class Meta:
        verbose_name = "Admin Invitation"
        verbose_name_plural = "Admin Invitations"


# ---------------------------------------------------------------------------
# Session 5 — KYC / Identity
# ---------------------------------------------------------------------------


class Identity(models.Model):
    """Stripe Identity KYC record for a user. A user may have multiple attempts."""

    class Provider(models.TextChoices):
        STRIPE_IDENTITY = "stripe_identity", "Stripe Identity"

    class Status(models.TextChoices):
        PENDING = "pending", "En attente"
        PROCESSING = "processing", "En cours de traitement"
        VERIFIED = "verified", "Vérifié"
        REQUIRES_INPUT = "requires_input", "Action requise"
        FAILED = "failed", "Échoué"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        get_user_model(),
        on_delete=models.PROTECT,
        related_name="identity_verifications",
    )
    provider = models.CharField(
        max_length=30,
        choices=Provider.choices,
        default=Provider.STRIPE_IDENTITY,
    )
    provider_verification_id = models.CharField(max_length=200, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Identity Verification"
        verbose_name_plural = "Identity Verifications"
        ordering = ["-created_at"]
        constraints = [
            # Idempotency for the Stripe webhook: at most one Identity per
            # (user, provider, verification id). Partial so the many blank-id
            # rows (pending attempts) are unaffected.
            models.UniqueConstraint(
                fields=["user", "provider", "provider_verification_id"],
                condition=~models.Q(provider_verification_id=""),
                name="identity_user_provider_verifid_unique",
            )
        ]

    def __str__(self) -> str:
        return f"{self.user.email} — {self.status}"


# ---------------------------------------------------------------------------
# Session 5 — Notaire Partner
# ---------------------------------------------------------------------------


class NotairePartner(models.Model):
    """
    Professional partner who holds Shard C.
    In France: notaire (government-appointed civil law officer).
    In common law markets (sg, gb, ae-difc): accredited solicitor or advocate under
    the Digital Succession Officer framework.
    In Spanish civil law (es): notario.
    In Belgian Dutch (be-nl): notaris.
    The jurisdiction field determines the actual professional role. The model name
    reflects the French origin of the product.

    Receives Shard C and Plénitude payouts.
    Stripe Connect account wired in Session 10 (onboarding dashboard).
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField(
        get_user_model(),
        on_delete=models.PROTECT,
        related_name="notaire_profile",
    )
    etude_name = models.CharField(max_length=200)
    siret = models.CharField(max_length=14, blank=True)
    department = models.CharField(max_length=3, blank=True)
    # Session 19 — directory fields
    display_name = models.CharField(max_length=200, blank=True, default="")
    city = models.CharField(max_length=100, blank=True, default="")
    departement = models.CharField(
        max_length=3,
        blank=True,
        default="",
        help_text="INSEE département code (e.g. '75', '69').",
    )
    is_plenitude_capable = models.BooleanField(
        default=True,
        help_text="Whether this étude participates in the Plénitude service.",
    )
    # France-only (FCDDV) — see is_jurisdiction_active("fr")
    fcddv_registered = models.BooleanField(default=False)
    # Populated in Session 10 after Stripe Connect onboarding
    stripe_connect_account_id = models.CharField(max_length=100, blank=True)
    is_active_partner = models.BooleanField(default=False)
    # Session 22 — jurisdiction-gated architecture
    jurisdiction = models.CharField(
        max_length=10,
        default="fr",
        db_index=True,
        help_text="ISO 3166 jurisdiction code. Matches JurisdictionConfig.code.",
    )
    # In-app Shard C delivery (WKD pattern, dormant behind flag
    # NOTAIRE_INAPP_C_DELIVERY). The notaire's X25519 PUBLIC key only — the
    # private key never reaches RA (device + étude-held password-wrapped export,
    # GATE-0 custody). key_domain is the notaire's own official domain the client
    # fetches the key from so RA cannot substitute it; key_fingerprint (SHA-256
    # hex of the pubkey) is pinned here for out-of-band binding.
    notaire_public_key = models.CharField(
        max_length=64, blank=True, default="",
        help_text="base64 X25519 public key (32 bytes). Public only — never the private key.",
    )
    notaire_key_fingerprint = models.CharField(
        max_length=64, blank=True, default="",
        help_text="SHA-256 hex of the public key, pinned for out-of-band binding.",
    )
    notaire_key_domain = models.CharField(
        max_length=253, blank=True, default="",
        help_text="Notaire's official domain hosting the public key (WKD fetch anchor).",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Notaire Partner"
        verbose_name_plural = "Notaire Partners"

    def __str__(self) -> str:
        return f"{self.etude_name} ({self.user.email})"


# ---------------------------------------------------------------------------
# Session 5 — MJPM B2B Models
# ---------------------------------------------------------------------------


class MJPMOrganisation(models.Model):
    """
    MJPM organisation (professional practitioner or association).
    Billing: recurring Stripe subscription — €25/mois flat org access fee +
    €2,50/mois per active ward (Maintenance du coffre + Concierge bundled
    in). See MJPMSubscription. Replaces the retired one-time
    €29-at-death-closure invoice model.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=200)
    siret = models.CharField(max_length=14, blank=True)
    primary_contact = models.OneToOneField(
        get_user_model(),
        on_delete=models.PROTECT,
        related_name="mjpm_organisation",
    )
    is_active = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "MJPM Organisation"
        verbose_name_plural = "MJPM Organisations"

    def __str__(self) -> str:
        return self.name


# ---------------------------------------------------------------------------
# Session 5 — Vault Core
# ---------------------------------------------------------------------------


class Vault(models.Model):
    """
    Primary vault entity. One vault per protected person.

    vault_type determines access rules, co-ownership structure, and key ceremony.
    canal records how the vault entered the system and the notaire's role tier.
    owner = the account holder who pays and controls the vault.
      For Proche/MJPM vaults, owner = the guardian/mandataire, not the ward.
    ward_name = human-readable name of the protected adult for Proche/MJPM vaults
      where the ward has no RA account.
    notaire = the partner notaire who holds Shard C.
    """

    class VaultType(models.TextChoices):
        SOLO = "solo", "Solo"
        A_DEUX = "a_deux", "À deux"
        PROCHE = "proche", "Proche"
        MJPM = "mjpm", "MJPM"

    class Canal(models.TextChoices):
        A_SELF = "a_self", "A self (en ligne)"
        A_PLENITUDE = "a_plenitude", "À Plénitude"
        PROCHE = "proche", "Proche"
        DIRECT = "direct", "Direct (notaire)"
        MJPM = "mjpm", "MJPM"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    vault_type = models.CharField(max_length=20, choices=VaultType.choices)
    canal = models.CharField(
        max_length=20,
        choices=Canal.choices,
        default=Canal.A_SELF,
    )
    owner = models.ForeignKey(
        get_user_model(),
        on_delete=models.PROTECT,
        related_name="owned_vaults",
    )
    # Gardien: plain name for wards without a RA account
    ward_name = models.CharField(max_length=200, blank=True)
    notaire = models.ForeignKey(
        NotairePartner,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="vaults",
    )
    mjpm_organisation = models.ForeignKey(
        MJPMOrganisation,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="vaults",
    )
    class TriggerState(models.TextChoices):
        """
        Post-mortem state machine for vault transmission.

        Transitions:
          Solo / Proche / MJPM:  LIVE → FULLY_TRIGGERED → CLOSED
          À deux (Joint):        LIVE → HALF_TRIGGERED → FULLY_TRIGGERED → CLOSED

        HALF_TRIGGERED applies only to À deux vaults — it represents the first
        partner's death being confirmed while the second is still alive. The vault
        remains sealed; Sequential Release logic waits for the second death.
        Solo, Proche, and MJPM vaults skip HALF_TRIGGERED entirely.
        """

        LIVE = "live", "En vie"
        HALF_TRIGGERED = "half_triggered", "Premier décès confirmé (À deux)"
        FULLY_TRIGGERED = "fully_triggered", "Décès confirmé — transmission autorisée"
        CLOSED = "closed", "Clôturé"

    # France-only (FCDDV) — see is_jurisdiction_active("fr")
    fcddv_reference = models.CharField(max_length=100, blank=True)
    # Session 22 — jurisdiction-gated architecture
    jurisdiction = models.CharField(
        max_length=10,
        default="fr",
        db_index=True,
        help_text="ISO 3166 jurisdiction code. Matches JurisdictionConfig.code.",
    )
    is_active = models.BooleanField(default=True)
    # Session 22b — cross-border asset declaration.
    # Spec called for ArrayField; JSONField used instead because the SQLite
    # test runner (settings.py TEST override) is incompatible with
    # django.contrib.postgres.fields.ArrayField. JSONField is semantically
    # identical for a list of short strings and works on both SQLite and
    # Postgres. If Postgres-native GIN index lookups are needed in future,
    # migrate this column to ArrayField once the test runner moves to Postgres.
    asset_jurisdictions = models.JSONField(
        default=list,
        blank=True,
        help_text=(
            "Jurisdiction codes where this estate has assets, "
            "beyond the notaire's primary jurisdiction. "
            "Each code must pass is_jurisdiction_feature_active(). "
            "Example: ['lu', 'sn'] for a Franco-Luxembourg-Senegal "
            "estate. Used to gate document checklist variations, "
            "recovery fee framing, and Concierge upsell. "
            "Does NOT affect routing — routing always follows "
            "the notaire's jurisdiction. "
            "A French notaire handling a Luxembourg estate "
            "resolves to 'fr' for routing but has 'lu' here."
        ),
    )
    plenitude_purchased = models.BooleanField(
        default=False,
        help_text="Set True when the Plénitude add-on payment completes via Stripe Checkout.",
    )
    trigger_state = models.CharField(
        max_length=20,
        choices=TriggerState.choices,
        default=TriggerState.LIVE,
        help_text="Post-mortem state machine. See TriggerState docstring for transition rules.",
    )
    sealed_at = models.DateTimeField(null=True, blank=True)
    plenitude_chosen = models.BooleanField(
        default=False,
        help_text="True once the Plénitude add-on has been purchased. Required to seal vault_type=proche or canal=direct.",
    )
    notaire_confirmed = models.BooleanField(
        default=False,
        help_text="True once the partner notaire has confirmed the Plénitude appointment. Gates Shard C ceremony delivery.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def clean(self) -> None:
        from core.utils.jurisdiction import is_jurisdiction_feature_active

        invalid = [
            code
            for code in (self.asset_jurisdictions or [])
            if not is_jurisdiction_feature_active(code)
        ]
        if invalid:
            raise ValidationError(
                {
                    "asset_jurisdictions": (
                        f"Jurisdiction code(s) not feature-active: "
                        f"{invalid}. Activate features_active in "
                        f"JurisdictionConfig admin first."
                    )
                }
            )

    class Meta:
        verbose_name = "Vault"
        verbose_name_plural = "Vaults"

    def __str__(self) -> str:
        label = self.ward_name or self.owner.email
        return f"{self.get_vault_type_display()} — {label}"


class VaultOwnership(models.Model):
    """
    Who has access to a vault and in what capacity.

    PRIMARY_OWNER  — the Vault.owner; always present.
    CO_OWNER       — second co-owner (À deux).
    COLLABORATOR   — adult family member with read access (Famille).
    GUARDIAN       — mandataire operating the vault (Gardien).
    PROTECTED      — the incapacitated adult who is the subject of the vault.
    """

    class Role(models.TextChoices):
        PRIMARY_OWNER = "primary_owner", "Propriétaire principal"
        CO_OWNER = "co_owner", "Co-titulaire"
        COLLABORATOR = "collaborator", "Collaborateur"
        GUARDIAN = "guardian", "Mandataire"
        PROTECTED = "protected_person", "Personne protégée"

    vault = models.ForeignKey(Vault, on_delete=models.CASCADE, related_name="ownerships")
    user = models.ForeignKey(
        get_user_model(),
        on_delete=models.PROTECT,
        related_name="vault_memberships",
    )
    role = models.CharField(max_length=25, choices=Role.choices)
    granted_at = models.DateTimeField(auto_now_add=True)
    granted_by = models.ForeignKey(
        get_user_model(),
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="granted_ownerships",
    )

    class Meta:
        verbose_name = "Vault Ownership"
        verbose_name_plural = "Vault Ownerships"
        unique_together = [("vault", "user")]

    def __str__(self) -> str:
        return f"{self.user.email} → {self.vault} ({self.role})"


# ---------------------------------------------------------------------------
# Session 5 — Billing
# ---------------------------------------------------------------------------


class VaultPurchase(models.Model):
    """
    One-time payment for vault creation. Stripe checkout mode: "payment".
    Amount varies by vault type: Solo €14900, À deux €25000, Famille €29900, Gardien €18900.
    """

    class Status(models.TextChoices):
        PENDING = "pending", "En attente"
        COMPLETED = "completed", "Finalisé"
        REFUNDED = "refunded", "Remboursé"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    vault = models.OneToOneField(Vault, on_delete=models.PROTECT, related_name="purchase")
    amount_cents = models.PositiveIntegerField()
    currency = models.CharField(max_length=3, default="EUR")
    stripe_payment_intent_id = models.CharField(max_length=100, blank=True)
    stripe_checkout_session_id = models.CharField(max_length=100, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    purchased_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Vault Purchase"
        verbose_name_plural = "Vault Purchases"

    def __str__(self) -> str:
        return f"{self.vault} — {self.amount_cents / 100:.2f} {self.currency} ({self.status})"


class PlenitudePurchase(models.Model):
    """
    Plénitude add-on purchase (+€100 HT). The €100 is the notaire's advisory honoraire.

    payout_status starts HELD: the mandat d'encaissement + Stripe Connect
    payout architecture is delivered in Session 10. Until then, funds stay held
    and are NOT transferred to the notaire. Do not change payout_status manually.
    """

    class PayoutStatus(models.TextChoices):
        HELD = "held", "Retenu — structure juridique en attente"
        QUEUED = "queued", "En file — transfert Connect programmé"
        COMPLETED = "completed", "Transféré au notaire"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    vault = models.OneToOneField(Vault, on_delete=models.PROTECT, related_name="plenitude_purchase")
    notaire = models.ForeignKey(
        NotairePartner,
        on_delete=models.PROTECT,
        related_name="plenitude_receipts",
    )
    amount_cents = models.PositiveIntegerField(default=10000)
    currency = models.CharField(max_length=3, default="EUR")
    stripe_payment_intent_id = models.CharField(max_length=100, blank=True)
    # Populated in Session 10 after mandat d'encaissement structure is in place
    stripe_connect_transfer_id = models.CharField(max_length=100, blank=True)
    payout_status = models.CharField(
        max_length=20,
        choices=PayoutStatus.choices,
        default=PayoutStatus.HELD,
    )
    purchased_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Plénitude Purchase"
        verbose_name_plural = "Plénitude Purchases"

    def __str__(self) -> str:
        return f"Plénitude — {self.vault} ({self.payout_status})"


class MaintenanceSubscription(models.Model):
    """
    Veille Testamentaire annual subscription. Stripe checkout mode: "subscription".
    Standard = €4900/year.
    """

    class Plan(models.TextChoices):
        STANDARD = "standard", "Veille Testamentaire (€49/an)"

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        PAST_DUE = "past_due", "Paiement en retard"
        CANCELLED = "cancelled", "Résiliée"
        TRIALING = "trialing", "Période d'essai"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    vault = models.OneToOneField(
        Vault,
        on_delete=models.PROTECT,
        related_name="maintenance_subscription",
    )
    plan = models.CharField(max_length=20, choices=Plan.choices, default=Plan.STANDARD)
    amount_cents = models.PositiveIntegerField(default=4900)
    currency = models.CharField(max_length=3, default="EUR")
    stripe_subscription_id = models.CharField(max_length=100, blank=True)
    stripe_price_id = models.CharField(max_length=100, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    current_period_start = models.DateTimeField(null=True, blank=True)
    current_period_end = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Maintenance Subscription"
        verbose_name_plural = "Maintenance Subscriptions"

    def __str__(self) -> str:
        return f"{self.vault} — {self.plan} ({self.status})"


# ---------------------------------------------------------------------------
# Session 5 — Document
# ---------------------------------------------------------------------------


class Document(models.Model):
    """
    Encrypted document stored in a vault.

    encryption_key_id references the AES-GCM key envelope in packages/crypto.
    The key itself is NEVER stored in this table.
    arweave_tx_id is populated by POST .../archive/ (Session 14).
    content_hash is SHA-256 hex of encrypted bytes — Merkle leaf for Session 15 L2 anchoring.
    """

    class Category(models.TextChoices):
        IDENTITY = "identity", "Identité"
        PROPERTY = "property", "Bien immobilier"
        FINANCIAL = "financial", "Financier"
        INSURANCE = "insurance", "Assurance"
        ASSURANCE_VIE = "assurance_vie", "Assurance-vie"
        LEGAL = "legal", "Acte juridique"
        PERSONAL = "personal", "Personnel"
        OTHER = "other", "Autre"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    vault = models.ForeignKey(Vault, on_delete=models.CASCADE, related_name="documents")
    uploaded_by = models.ForeignKey(
        get_user_model(),
        on_delete=models.SET_NULL,
        null=True,
        related_name="uploaded_documents",
    )
    name = models.CharField(max_length=255)
    mime_type = models.CharField(max_length=100)
    size_bytes = models.PositiveBigIntegerField()
    category = models.CharField(max_length=20, choices=Category.choices, default=Category.OTHER)
    # Crypto envelope — key lives in packages/crypto, never here
    encryption_key_id = models.CharField(max_length=200)
    encrypted_storage_ref = models.CharField(max_length=500)
    # Arweave — populated by POST …/archive/ (Session 14).
    # arweave_tx_id is public by design; content_hash is SHA-256 of encrypted bytes
    # and is the Merkle leaf for Session 15 L2 AuditAnchor (no migration needed then).
    arweave_tx_id = models.CharField(max_length=100, blank=True, default="")
    content_hash = models.CharField(max_length=64, blank=True, default="")
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Document"
        verbose_name_plural = "Documents"

    def __str__(self) -> str:
        return f"{self.name} ({self.vault})"


# ---------------------------------------------------------------------------
# Session 5 — Beneficiary + Conditional Permission
# ---------------------------------------------------------------------------


class Beneficiary(models.Model):
    """
    Designated heir or legatee for a vault.
    May or may not have a RA account (user FK nullable).
    share_numerator / share_denominator represent the inheritance fraction.
    """

    class BeneficiaryType(models.TextChoices):
        HEIR = "heir", "Héritier réservataire"
        UNIVERSAL_LEGATEE = "universal_legatee", "Légataire universel"
        SPECIFIC_LEGATEE = "specific_legatee", "Légataire particulier"
        RESIDUAL_LEGATEE = "residual_legatee", "Légataire universel résiduel"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    vault = models.ForeignKey(Vault, on_delete=models.CASCADE, related_name="beneficiaries")
    user = models.ForeignKey(
        get_user_model(),
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="beneficiary_records",
    )
    name = models.CharField(max_length=200)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=20, blank=True)
    beneficiary_type = models.CharField(max_length=25, choices=BeneficiaryType.choices)
    share_numerator = models.PositiveSmallIntegerField(null=True, blank=True)
    share_denominator = models.PositiveSmallIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Beneficiary"
        verbose_name_plural = "Beneficiaries"

    def __str__(self) -> str:
        return f"{self.name} → {self.vault}"


class ConditionalPermission(models.Model):
    """
    Access condition rule for a beneficiary.
    parameters stores additional config (e.g. {"delay_days": 30}).
    """

    class ConditionType(models.TextChoices):
        IMMEDIATE = "immediate", "Accès immédiat au décès"
        AFTER_SECOND_DEATH = "after_second_death", "Après le second décès (À deux)"
        AFTER_DELAY_DAYS = "after_delay_days", "Après délai (jours)"
        ON_INCAPACITY = "on_incapacity", "Sur incapacité confirmée"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    beneficiary = models.ForeignKey(
        Beneficiary,
        on_delete=models.CASCADE,
        related_name="permissions",
    )
    condition_type = models.CharField(
        max_length=25,
        choices=ConditionType.choices,
        default=ConditionType.IMMEDIATE,
    )
    parameters = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Conditional Permission"
        verbose_name_plural = "Conditional Permissions"

    def __str__(self) -> str:
        return f"{self.beneficiary.name} — {self.condition_type}"


# ---------------------------------------------------------------------------
# Session 5 — Shamir Key Escrow
# ---------------------------------------------------------------------------


class ShareEscrow(models.Model):
    """
    Tracks delivery of the three Shamir shards for a vault.

    SHARD CONTENTS ARE NEVER STORED HERE.
    shard_hash is SHA-256 of the shard for integrity verification only.

    Shard A: owner's device (packages/crypto)
    Shard B: RestAssured HSM / KMS
    Shard C: partner notaire étude (digital delivery or in-room print)

    Populated by the key ceremony in Session 9.
    """

    class ShardHolder(models.TextChoices):
        OWNER = "A", "Propriétaire (Shard A)"
        RESTASSURED = "B", "RestAssured (Shard B)"
        NOTAIRE = "C", "Notaire (Shard C)"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    vault = models.ForeignKey(Vault, on_delete=models.PROTECT, related_name="share_escrows")
    shard_holder = models.CharField(max_length=1, choices=ShardHolder.choices)
    shard_hash = models.CharField(max_length=64)
    delivered_at = models.DateTimeField(null=True, blank=True)
    delivery_method = models.CharField(max_length=50, blank=True)
    # In-app Shard C delivery (WKD pattern, dormant behind flag
    # NOTAIRE_INAPP_C_DELIVERY). For a NOTAIRE escrow, the OPAQUE sealed blob:
    # Shard C sealed to the notaire's X25519 public key (libsodium crypto_box_seal).
    # RA relays it and CANNOT open it — only the notaire's private key can. Empty
    # in the out-of-band flow (RA holds only shard_hash). Never the plaintext shard.
    sealed_c = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Share Escrow"
        verbose_name_plural = "Share Escrows"
        unique_together = [("vault", "shard_holder")]

    def __str__(self) -> str:
        return f"Shard {self.shard_holder} — {self.vault}"


# ---------------------------------------------------------------------------
# Session 5 — Audit Log
# ---------------------------------------------------------------------------


class AuditLogQuerySet(models.QuerySet):
    """
    Queryset guard for AuditLog's append-only invariant.

    QuerySet.update() and .delete() bypass the instance-level save()/delete()
    overrides. This queryset restricts update() to fields that are legitimately
    set post-creation (anchor FK by the anchoring service; chain_hash by the
    backfill command). All other field mutations raise ValueError.
    """

    # Fields permitted in .update() calls. anchor/anchor_id is set post-save
    # by anchor.py's _link_entries(). chain_hash is set by backfill_audit_chain.
    # No other fields may be mutated after creation.
    _ALLOWED_UPDATE_FIELDS = frozenset({"anchor", "anchor_id", "chain_hash"})

    def update(self, **kwargs):
        disallowed = set(kwargs) - self._ALLOWED_UPDATE_FIELDS
        if disallowed:
            raise ValueError(
                f"AuditLog entries are append-only. "
                f"Cannot update fields: {disallowed}"
            )
        return super().update(**kwargs)

    def delete(self):
        raise ValueError(
            "AuditLog entries are append-only and cannot be deleted."
        )


class AuditLog(models.Model):
    """
    Append-only event log for every vault action.

    DO NOT UPDATE OR DELETE ENTRIES. save() and delete() are overridden to enforce this.
    L2 anchoring is tracked via the anchor FK → AuditAnchor (Session 20+).
    """

    class Action(models.TextChoices):
        VAULT_CREATED = "vault_created", "Coffre créé"
        VAULT_SEALED = "vault_sealed", "Coffre scellé"
        DOCUMENT_UPLOADED = "document_uploaded", "Document ajouté"
        DOCUMENT_DELETED = "document_deleted", "Document supprimé"
        BENEFICIARY_ADDED = "beneficiary_added", "Bénéficiaire désigné"
        BENEFICIARY_REMOVED = "beneficiary_removed", "Bénéficiaire retiré"
        OWNERSHIP_GRANTED = "ownership_granted", "Accès accordé"
        PURCHASE_COMPLETED = "purchase_completed", "Achat finalisé"
        SURVEILLANCE_ACTIVATED = "surveillance_activated", "Surveillance Active activée"
        HEARTBEAT_CONFIRMED = "heartbeat_confirmed", "Heartbeat confirmé"
        DEATH_DECLARED = "death_declared", "Décès déclaré"
        KEY_RECONSTRUCTED = "key_reconstructed", "Clé reconstruite"
        HEIR_ACCESS_GRANTED = "heir_access_granted", "Accès héritier accordé"
        # Session 9 — key ceremony events
        MEK_GENERATED = "mek_generated", "Clé maître générée"
        SHARD_A_STORED = "shard_a_stored", "Shard A stocké (appareil)"
        SHARD_B_ESCROWED = "shard_b_escrowed", "Shard B en dépôt (serveur)"
        SHARD_C_TRANSMITTED = "shard_c_transmitted", "Shard C transmis (notaire)"
        SHARD_C_CUSTODY_CONFIRMED = "shard_c_custody_confirmed", "Custody Shard C confirmée (notaire)"
        # Session 10 — notaire onboarding
        NOTAIRE_REGISTERED = "notaire_registered", "Notaire inscrit"
        NOTAIRE_ASSIGNED = "notaire_assigned", "Notaire assigné au coffre"
        STRIPE_ONBOARDING_COMPLETE = "stripe_onboarding_complete", "Onboarding Stripe finalisé"
        # Session 11 — MJPM onboarding
        MJPM_REGISTERED = "mjpm_registered", "MJPM inscrit"
        # Session 12 — auth + ceremony
        EMAIL_VERIFIED = "email_verified", "Email vérifié"
        PASSWORD_RESET_REQUESTED = "password_reset_requested", "Réinitialisation mot de passe demandée"
        PASSWORD_RESET_COMPLETED = "password_reset_completed", "Mot de passe réinitialisé"
        KYC_INITIATED = "kyc_initiated", "KYC initié"
        KYC_COMPLETED = "kyc_completed", "KYC validé"
        CEREMONY_STARTED = "ceremony_started", "Cérémonie de clés démarrée"
        CEREMONY_RESET = "ceremony_reset", "Cérémonie de clés réinitialisée (avant remise Shard C)"
        # Session 13 — death trigger + closure letters
        TRIGGER_STATE_CHANGED = "trigger_state_changed", "État de déclenchement modifié"
        INSEE_MATCH_FLAGGED = "insee_match_flagged", "Correspondance INSEE signalée (audit)"
        CLOSURE_LETTER_DISPATCHED = "closure_letter_dispatched", "Lettre de clôture envoyée"
        CLOSURE_LETTER_DELIVERED = "closure_letter_delivered", "Lettre de clôture délivrée"
        # Session 14 — Arweave document archival
        DOCUMENT_ARCHIVED = "document_archived", "Document archivé sur Arweave"
        # Session 18 — Recovery case + fee
        RECOVERY_CASE_OPENED = "recovery_case_opened", "Dossier de récupération ouvert"
        RECOVERY_CASE_STATUS_CHANGED = "recovery_case_status_changed", "Statut du dossier modifié"
        RECOVERY_FEE_PAYMENT_INITIATED = "recovery_fee_payment_initiated", "Paiement des frais initié"
        RECOVERY_FEE_PAID = "recovery_fee_paid", "Frais de récupération payés"
        SHARD_RELEASE_UNLOCKED = "shard_release_unlocked", "Libération du Shard C déverrouillée"
        # Session 19 — Notaire directory + client invite
        NOTAIRE_CLIENT_INVITED = "notaire_client_invited", "Client invité par notaire"
        NOTAIRE_OWN_INVITED = "notaire_own_invited", "Notaire personnel invité par le client"
        VAULT_PURCHASE_COMPLETED = "vault_purchase_completed", "Achat de coffre complété (Stripe)"
        MAINTENANCE_SUBSCRIPTION_CREATED = "maintenance_subscription_created", "Abonnement maintenance créé"
        # Session: MJPM recurring billing
        MJPM_SUBSCRIPTION_CREATED = "mjpm_subscription_created", "Abonnement MJPM créé"
        MJPM_SUBSCRIPTION_STATUS_CHANGED = "mjpm_subscription_status_changed", "Statut abonnement MJPM modifié"
        MJPM_WARD_ADDED = "mjpm_ward_added", "Pupille MJPM ajouté"
        MJPM_WARD_CLOSED = "mjpm_ward_closed", "Pupille MJPM clôturé"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    vault = models.ForeignKey(
        Vault,
        on_delete=models.PROTECT,
        related_name="audit_logs",
        null=True,
        blank=True,
    )
    actor = models.ForeignKey(
        get_user_model(),
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="audit_actions",
    )
    action = models.CharField(max_length=50, choices=Action.choices)
    metadata = models.JSONField(default=dict)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    # Session 20 — batch anchor linkage. Set via queryset .update(), which
    # bypasses the append-only save() guard. This records anchoring provenance
    # (which batch covered this entry); it does not mutate the event itself.
    anchor = models.ForeignKey(
        "AuditAnchor",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="entries",
    )
    # Session 23 — HMAC-SHA256 chain hash. Computed from the previous entry's
    # chain_hash + this entry's canonical string. Assigned automatically in
    # save() before first persist. Empty on legacy entries until backfill.
    # See core/services/audit_chain.py.
    chain_hash = models.CharField(
        max_length=64,
        blank=True,
        default="",
        help_text=(
            "HMAC-SHA256 chain hash for this entry. "
            "Computed from the previous entry's chain_hash + this entry's canonical "
            "string. Empty on legacy entries until backfill command is run. "
            "See core/services/audit_chain.py."
        ),
    )
    # default=timezone.now (not auto_now_add) so created_at is set at Python
    # object instantiation, making it available when assign_chain_hash() reads
    # it in save() before the SQL INSERT fires.
    created_at = models.DateTimeField(default=timezone.now, editable=False)

    objects = AuditLogQuerySet.as_manager()

    def save(self, *args, **kwargs) -> None:  # type: ignore[override]
        # UUID PKs are assigned before save(), so self.pk is always truthy for new
        # instances. Use _state.adding instead: True on INSERT, False on UPDATE.
        if not self._state.adding:
            raise ValueError("AuditLog entries are append-only and cannot be updated.")
        # Assign chain_hash before first save so it is part of the persisted row.
        if not self.chain_hash:
            from core.services.audit_chain import assign_chain_hash
            assign_chain_hash(self)
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):  # type: ignore[override]
        raise ValueError("AuditLog entries cannot be deleted.")

    class Meta:
        verbose_name = "Audit Log"
        verbose_name_plural = "Audit Logs"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.action} — {self.vault} @ {self.created_at:%Y-%m-%d %H:%M}"


# ---------------------------------------------------------------------------
# Session 20 — Audit anchoring (Solana). Session 21 extends with L2 (EVM).
# ---------------------------------------------------------------------------


class AuditAnchor(models.Model):
    """
    A batch anchor of AuditLog entries onto external public ledgers.

    The Merkle root is computed off-chain by the chain sidecar (SHA-256 binary
    tree, duplicate-last on odd levels) over the linked AuditLog entries, then
    written to a public ledger so the audit trail is independently verifiable.

    Session 20: Solana memo anchoring (merkle_root + solana_* fields).
    Session 21: L2 / EVM anchoring fields (l2_* fields).

    Linked entries are attached via AuditLog.anchor using a queryset .update(),
    which bypasses AuditLog's append-only save() guard — anchoring records
    provenance, it does not mutate the event itself.

    anchor_chain records which ledger(s) hold this batch. A "both" anchor that
    only partially succeeds is downgraded to the chain that actually succeeded.
    """

    class Chain(models.TextChoices):
        SOLANA = "solana", "Solana only"
        L2 = "l2", "L2 only"
        BOTH = "both", "Both chains"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    merkle_root = models.CharField(max_length=64)  # SHA-256 hex (64 chars)
    batch_size = models.PositiveIntegerField()

    # Solana anchoring (Session 20)
    solana_tx_signature = models.CharField(max_length=128, blank=True, default="")
    solana_slot = models.PositiveBigIntegerField(null=True, blank=True)
    solana_cluster = models.CharField(max_length=32, blank=True, default="")
    solana_anchored_at = models.DateTimeField(null=True, blank=True)

    # L2 / EVM (Base) anchoring (Session 21)
    l2_tx_hash = models.CharField(max_length=66, blank=True, default="")
    l2_contract_address = models.CharField(max_length=42, blank=True, default="")
    l2_chain = models.CharField(max_length=32, blank=True, default="")
    l2_sequence_number = models.PositiveBigIntegerField(null=True, blank=True)
    l2_anchored_at = models.DateTimeField(null=True, blank=True)

    anchor_chain = models.CharField(
        max_length=20, choices=Chain.choices, default=Chain.SOLANA
    )
    # Session 22 — jurisdiction-gated architecture
    jurisdiction = models.CharField(
        max_length=10,
        default="fr",
        help_text="ISO 3166 jurisdiction code for the batch being anchored.",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Audit Anchor"
        verbose_name_plural = "Audit Anchors"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return (
            f"Anchor {self.merkle_root[:12]}… "
            f"({self.batch_size} entries, {self.anchor_chain})"
        )


# ---------------------------------------------------------------------------
# Session 24 — Per-event Solana emission
# ---------------------------------------------------------------------------


class SolanaEvent(models.Model):
    """
    Per-event Solana emission record (Session 24).

    One SolanaEvent per AuditLog entry. Created immediately after
    AuditLog.save() succeeds, via a Django post_save signal.

    Stores the Solana transaction signature so RA can look up the on-chain
    event for any AuditLog entry. Also stores the emitted payload hash for
    independent verification.

    audit_log is OneToOneField — one emission per entry. If emission fails,
    the SolanaEvent row is not created (the AuditLog entry still exists).
    Emission failure is logged but never raises to the caller — the vault
    operation succeeds regardless of Solana availability.

    mock field: True when CHAIN_SIDECAR_URL is unset or sidecar is
    unreachable. Signature is MOCK-EVENT-{uuid} in that case.
    """

    audit_log = models.OneToOneField(
        AuditLog,
        on_delete=models.CASCADE,
        related_name="solana_event",
    )
    tx_signature = models.CharField(
        max_length=128,
        help_text=(
            "Solana transaction signature. "
            "MOCK-EVENT-{uuid} in mock mode."
        ),
    )
    vault_id_hash = models.CharField(
        max_length=64,
        help_text="SHA-256(vault_id) hex. One-way hash.",
    )
    action = models.CharField(max_length=50)
    chain_hash = models.CharField(
        max_length=64,
        help_text="AuditLog.chain_hash at emission time.",
    )
    sequence_number = models.PositiveIntegerField(
        help_text=(
            "Position of this entry in the vault's "
            "AuditLog chain (1-indexed)."
        ),
    )
    slot = models.PositiveBigIntegerField(
        null=True,
        blank=True,
        help_text="Solana slot at confirmation. Null in mock mode.",
    )
    cluster = models.CharField(
        max_length=32,
        default="devnet",
        help_text="Solana cluster: devnet, mainnet-beta, mock.",
    )
    mock = models.BooleanField(
        default=False,
        help_text="True when emitted in mock mode (no real tx).",
    )
    emitted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Solana Event"
        verbose_name_plural = "Solana Events"
        ordering = ["-emitted_at"]
        indexes = [
            models.Index(fields=["vault_id_hash"]),
            models.Index(fields=["chain_hash"]),
        ]

    def __str__(self) -> str:
        return (
            f"SolanaEvent {self.action} "
            f"sig={self.tx_signature[:12]}… "
            f"({'mock' if self.mock else self.cluster})"
        )


# ---------------------------------------------------------------------------
# Session 5 — MJPM Measure (B2B billing trigger)
# ---------------------------------------------------------------------------


class MJPMMeasure(models.Model):
    """
    Individual ward measure managed by an MJPMOrganisation.

    Billing: recurring, not per-closure. Each ACTIVE measure counts toward
    the organisation's MJPMSubscription ward-fee quantity (€2,50/mois); the
    fee stops accruing the moment status transitions away from ACTIVE (see
    MJPMWardCloseView / _sync_mjpm_ward_fee in api_views.py). The prior
    one-time €29-at-CLOSED_DEATH invoice model (closure_amount_cents,
    closure_invoice_sent) is retired.
    """

    class MandateType(models.TextChoices):
        HABILITATION_FAMILIALE = "habilitation_familiale", "Habilitation familiale"
        TUTELLE = "tutelle", "Tutelle"
        CURATELLE = "curatelle", "Curatelle"
        MPF = "mpf", "Mandat de protection future"
        MJPM_PROFESSIONAL = "mjpm_professional", "MJPM professionnel"
        SAUVEGARDE = "sauvegarde", "Sauvegarde de justice"

    class MeasureStatus(models.TextChoices):
        ACTIVE = "active", "Actif"
        CLOSED_DEATH = "closed_death", "Clôturé — décès"
        CLOSED_RECOVERY = "closed_recovery", "Clôturé — mainlevée"
        CLOSED_OTHER = "closed_other", "Clôturé — autre"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organisation = models.ForeignKey(
        MJPMOrganisation,
        on_delete=models.PROTECT,
        related_name="measures",
    )
    vault = models.OneToOneField(
        Vault,
        on_delete=models.PROTECT,
        related_name="mjpm_measure",
        null=True,
        blank=True,
    )
    mandate_type = models.CharField(max_length=25, choices=MandateType.choices)
    status = models.CharField(
        max_length=20,
        choices=MeasureStatus.choices,
        default=MeasureStatus.ACTIVE,
    )
    closed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "MJPM Measure"
        verbose_name_plural = "MJPM Measures"

    def __str__(self) -> str:
        return f"{self.organisation} — {self.get_mandate_type_display()} ({self.status})"


class MJPMSubscription(models.Model):
    """
    Recurring Stripe subscription for an MJPM organisation's billing: a flat
    monthly org-access fee plus a per-active-ward monthly fee (Maintenance
    du coffre + Concierge bundled into the ward fee). Locked pricing per the
    2026-06-15 pricing council: €25/mois org fee + €2,50/mois per ward.

    Two Stripe subscription items: org_fee_stripe_item_id (quantity always
    1) and ward_fee_stripe_item_id, which does NOT exist while
    active_ward_count is 0 — Stripe subscription items cannot have
    quantity=0 (the API requires deleting the item instead), so
    _sync_mjpm_ward_fee() in api_views.py creates/deletes this item as the
    ward count crosses zero rather than ever setting its quantity to 0.
    """

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        PAST_DUE = "past_due", "Paiement en retard"
        CANCELLED = "cancelled", "Résiliée"
        TRIALING = "trialing", "Période d'essai"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organisation = models.OneToOneField(
        MJPMOrganisation,
        on_delete=models.PROTECT,
        related_name="subscription",
    )
    stripe_customer_id = models.CharField(max_length=100, blank=True)
    stripe_subscription_id = models.CharField(max_length=100, blank=True)
    org_fee_stripe_item_id = models.CharField(max_length=100, blank=True)
    ward_fee_stripe_item_id = models.CharField(max_length=100, blank=True)
    active_ward_count = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    current_period_start = models.DateTimeField(null=True, blank=True)
    current_period_end = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "MJPM Subscription"
        verbose_name_plural = "MJPM Subscriptions"

    def __str__(self) -> str:
        return f"{self.organisation} — {self.status} ({self.active_ward_count} wards)"


# ---------------------------------------------------------------------------
# Session 13 — Death Trigger State Machine
# ---------------------------------------------------------------------------


class DeathDeclaration(models.Model):
    """
    Notaire-confirmed death record for a vault owner.

    acte_de_deces_hash stores the SHA-256 hex digest of the official death
    certificate. The raw PDF is NEVER stored here — audit trail only.

    insee_corroborated is set to True by the ingest_insee_deaths management
    command when a matching INSEEDeathRecord is found. It is advisory; the
    declaration is authoritative regardless.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    vault = models.ForeignKey(
        Vault,
        on_delete=models.PROTECT,
        related_name="death_declarations",
    )
    declared_by = models.ForeignKey(
        get_user_model(),
        on_delete=models.PROTECT,
        related_name="death_declarations_made",
        help_text="Must be a notaire with UserProfile.role == NOTAIRE.",
    )
    acte_de_deces_hash = models.CharField(
        max_length=64,
        help_text="SHA-256 hex digest of the acte de décès. Never the raw file.",
    )
    date_of_death = models.DateField()
    insee_corroborated = models.BooleanField(
        default=False,
        help_text="Set by ingest_insee_deaths when INSEE file confirms this death. Advisory only.",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Death Declaration"
        verbose_name_plural = "Death Declarations"
        # One declaration per vault owner. A vault may have two owners (À deux);
        # each gets their own record.
        unique_together = [("vault", "declared_by")]

    def __str__(self) -> str:
        return f"Décès — {self.vault} ({self.date_of_death})"


class INSEEDeathRecord(models.Model):
    """
    A parsed row from the INSEE fichier des personnes décédées that matched a
    RestAssured vault owner.

    This record raises an audit flag ONLY. Under no circumstances does the
    presence of an INSEEDeathRecord auto-trigger transmission or transition
    trigger_state. A notaire DeathDeclaration remains the sole authoritative
    trigger.

    INSEE explicitly disclaims the fichier as unsuitable for certification use.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    nom = models.CharField(max_length=200)
    prenoms = models.CharField(max_length=200)
    date_naissance = models.CharField(
        max_length=8,
        help_text="YYYYMMDD from INSEE file. May contain 00 for unknown day/month.",
    )
    date_deces = models.CharField(
        max_length=8,
        help_text="YYYYMMDD from INSEE file.",
    )
    code_lieu_naissance = models.CharField(max_length=10, blank=True)
    # nullable — set when a UserProfile match is found
    matched_vault = models.ForeignKey(
        Vault,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="insee_death_records",
    )
    flagged = models.BooleanField(
        default=False,
        help_text="True once AuditLog.INSEE_MATCH_FLAGGED entry has been created.",
    )
    matched_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "INSEE Death Record"
        verbose_name_plural = "INSEE Death Records"

    def __str__(self) -> str:
        return f"{self.nom} {self.prenoms} † {self.date_deces}"


class ClosureLetter(models.Model):
    """
    Phase 4b closure letter dispatched via La Poste LReL (Lettre Recommandée
    en Ligne) to a financial institution, insurer, or service provider.

    LReL = digital submission, physical delivery. Recipients do NOT need eIDAS
    infrastructure — correct for banks, insurers, telecoms, utilities.
    (LRE = fully electronic — requires eIDAS on both sides; NOT used here.)

    lrel_tracking_id is populated by the LaPoste service on successful dispatch.
    Mock mode sets it to "MOCK-{uuid}" when LA_POSTE_API_KEY is not configured.
    """

    class RecipientType(models.TextChoices):
        BANK = "bank", "Banque"
        INSURER = "insurer", "Assureur"
        TELECOM = "telecom", "Opérateur télécom"
        UTILITY = "utility", "Service public / énergie"
        SUBSCRIPTION = "subscription", "Abonnement"
        OTHER = "other", "Autre"

    class Status(models.TextChoices):
        PENDING = "pending", "En attente"
        DISPATCHED = "dispatched", "Envoyé"
        DELIVERED = "delivered", "Délivré"
        FAILED = "failed", "Échec"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    vault = models.ForeignKey(
        Vault,
        on_delete=models.PROTECT,
        related_name="closure_letters",
    )
    recipient_name = models.CharField(max_length=300)
    recipient_type = models.CharField(max_length=20, choices=RecipientType.choices)
    lrel_tracking_id = models.CharField(max_length=200, blank=True)
    status = models.CharField(
        max_length=15,
        choices=Status.choices,
        default=Status.PENDING,
    )
    dispatched_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Closure Letter"
        verbose_name_plural = "Closure Letters"
        ordering = ["created_at"]

    def __str__(self) -> str:
        return f"{self.recipient_name} ({self.status}) — {self.vault}"


# ---------------------------------------------------------------------------
# Session 18 — Recovery Case + Fee
# ---------------------------------------------------------------------------


class RecoveryCase(models.Model):
    """
    Post-mortem recovery dossier opened by the assigned notaire.

    One RecoveryCase per vault (OneToOneField). RecoveryCase creation is
    permitted regardless of vault maintenance subscription state — see PRODUCT.md
    active-at-death policy.

    Status machine:
      OPEN → AWAITING_DOCS → APPROVED → PAYMENT_PENDING → PAID → RELEASED → CLOSED
    """

    class Status(models.TextChoices):
        OPEN = "open", "Ouvert"
        AWAITING_DOCS = "awaiting_docs", "En attente de documents"
        APPROVED = "approved", "Approuvé"
        PAYMENT_PENDING = "payment_pending", "Paiement en attente"
        PAID = "paid", "Payé"
        RELEASED = "released", "Shard C libéré"
        CLOSED = "closed", "Clôturé"

    vault = models.OneToOneField(
        Vault,
        on_delete=models.PROTECT,
        related_name="recovery_case",
    )
    initiated_by = models.ForeignKey(
        get_user_model(),
        on_delete=models.PROTECT,
        related_name="recovery_cases_initiated",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.OPEN,
    )
    # Session 22 — denormalised from vault.jurisdiction at creation for query efficiency
    jurisdiction = models.CharField(
        max_length=10,
        default="fr",
        help_text="Denormalised from vault.jurisdiction at creation. ISO 3166 code.",
    )
    death_verified_at = models.DateTimeField(null=True, blank=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    approved_by = models.ForeignKey(
        get_user_model(),
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="recovery_cases_approved",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Recovery Case"
        verbose_name_plural = "Recovery Cases"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"RecoveryCase — {self.vault} ({self.status})"


class RecoveryFee(models.Model):
    """
    Stripe payment record for the 1.5% recovery fee.

    Fee: 1.5% of estate_value, floor €300, cap €5,000. Computed by compute_fee()
    and set automatically in save(). The paid flag is the sole unlock condition
    for shard C release — see PRODUCT.md and can_release_shard_c() in
    services/recovery.py.
    """

    recovery_case = models.OneToOneField(
        RecoveryCase,
        on_delete=models.PROTECT,
        related_name="recovery_fee",
    )
    estate_value = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        help_text="Gross estate value declared by the notaire (basis for fee calculation).",
    )
    fee_amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        help_text="Computed: 1.5% of estate_value, floor €300, cap €5,000.",
    )
    stripe_checkout_session_id = models.CharField(max_length=255, null=True, blank=True)
    stripe_payment_intent_id = models.CharField(max_length=255, null=True, blank=True)
    paid = models.BooleanField(default=False)
    paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    @staticmethod
    def compute_fee(estate_value: Decimal) -> Decimal:
        raw = max(Decimal("300"), min(Decimal("5000"), estate_value * Decimal("0.015")))
        return raw.quantize(Decimal("0.01"))

    def save(self, *args, **kwargs) -> None:  # type: ignore[override]
        if self.estate_value is not None:
            self.fee_amount = self.compute_fee(self.estate_value)
        super().save(*args, **kwargs)

    class Meta:
        verbose_name = "Recovery Fee"
        verbose_name_plural = "Recovery Fees"

    def __str__(self) -> str:
        return f"RecoveryFee — {self.recovery_case} €{self.fee_amount} (paid={self.paid})"


# ---------------------------------------------------------------------------
# Session 19 — Client invite (notaire → family user)
# ---------------------------------------------------------------------------

import secrets as _secrets  # noqa: E402 — local import to avoid polluting top-level namespace


class ClientInvite(models.Model):
    """
    Token-based invite sent by a notaire to a prospective client.

    One pending invite per (notaire, email) pair — enforced by partial unique index (accepted=False).
    The token is secrets.token_urlsafe(48) and is the public credential for
    the accept endpoint (no auth required on accept — the token IS the auth).
    Expires 30 days from creation.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    notaire = models.ForeignKey(
        NotairePartner,
        on_delete=models.CASCADE,
        related_name="client_invites",
    )
    email = models.EmailField()
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    token = models.CharField(max_length=64, unique=True)
    accepted = models.BooleanField(default=False)
    accepted_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField()
    # Session 22 — jurisdiction-gated architecture
    jurisdiction = models.CharField(
        max_length=10,
        default="fr",
        help_text="ISO 3166 jurisdiction code. Matches JurisdictionConfig.code.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Client Invite"
        verbose_name_plural = "Client Invites"
        constraints = [
            models.UniqueConstraint(
                fields=["notaire", "email"],
                condition=models.Q(accepted=False),
                name="clientinvite_notaire_email_pending_unique",
            )
        ]
        ordering = ["-created_at"]

    def save(self, *args, **kwargs) -> None:  # type: ignore[override]
        if not self.token:
            self.token = _secrets.token_urlsafe(48)
        if not self.expires_at:
            self.expires_at = timezone.now() + timedelta(days=30)
        super().save(*args, **kwargs)

    def is_expired(self) -> bool:
        return timezone.now() > self.expires_at

    def __str__(self) -> str:
        status = "accepted" if self.accepted else ("expired" if self.is_expired() else "pending")
        return f"Invite → {self.email} from {self.notaire} ({status})"
