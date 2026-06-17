"""
core/models.py — Sessions 1, 5, 13.

Session 1: UserProfile, AdminInvitation
Session 5: NotairePartner, Identity, Vault, VaultOwnership, VaultPurchase,
           PlenitudePurchase, MaintenanceSubscription, Document, Beneficiary,
           ConditionalPermission, ShareEscrow, AuditLog,
           MJPMOrganisation, MJPMMeasure
Session 13: Vault.trigger_state (TriggerState state machine),
            DeathDeclaration, INSEEDeathRecord, ClosureLetter
"""

import uuid
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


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

    def __str__(self) -> str:
        return f"{self.user.email} — {self.status}"


# ---------------------------------------------------------------------------
# Session 5 — Notaire Partner
# ---------------------------------------------------------------------------


class NotairePartner(models.Model):
    """
    Notaire registered as a RestAssured partner. Receives Shard C and Plénitude payouts.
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
    fcddv_registered = models.BooleanField(default=False)
    # Populated in Session 10 after Stripe Connect onboarding
    stripe_connect_account_id = models.CharField(max_length=100, blank=True)
    is_active_partner = models.BooleanField(default=False)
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
    Billing: B2B invoice — €29 per measure, billed at death closure only.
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
    owner = the account holder who pays and controls the vault.
      For Gardien vaults, owner = the mandataire (guardian), not the ward.
    ward_name = human-readable name of the protected adult for Gardien vaults
      where the ward has no RA account.
    notaire = the partner notaire who holds Shard C.
    """

    class VaultType(models.TextChoices):
        SOLO = "solo", "Solo"
        A_DEUX = "a_deux", "À deux"
        FAMILLE = "famille", "Famille"
        GARDIEN_FAMILY = "gardien_family", "Gardien (famille)"
        GARDIEN_MJPM = "gardien_mjpm", "Gardien (MJPM)"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    vault_type = models.CharField(max_length=20, choices=VaultType.choices)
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
          Solo / Gardien:  LIVE → FULLY_TRIGGERED → CLOSED
          À deux (Joint):  LIVE → HALF_TRIGGERED → FULLY_TRIGGERED → CLOSED

        HALF_TRIGGERED applies only to À deux vaults — it represents the first
        partner's death being confirmed while the second is still alive. The vault
        remains sealed; Sequential Release logic waits for the second death.
        Solo and Protection (Gardien) vaults skip HALF_TRIGGERED entirely.
        """

        LIVE = "live", "En vie"
        HALF_TRIGGERED = "half_triggered", "Premier décès confirmé (À deux)"
        FULLY_TRIGGERED = "fully_triggered", "Décès confirmé — transmission autorisée"
        CLOSED = "closed", "Clôturé"

    fcddv_reference = models.CharField(max_length=100, blank=True)
    is_active = models.BooleanField(default=True)
    trigger_state = models.CharField(
        max_length=20,
        choices=TriggerState.choices,
        default=TriggerState.LIVE,
        help_text="Post-mortem state machine. See TriggerState docstring for transition rules.",
    )
    sealed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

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

    class Meta:
        verbose_name = "Share Escrow"
        verbose_name_plural = "Share Escrows"
        unique_together = [("vault", "shard_holder")]

    def __str__(self) -> str:
        return f"Shard {self.shard_holder} — {self.vault}"


# ---------------------------------------------------------------------------
# Session 5 — Audit Log
# ---------------------------------------------------------------------------


class AuditLog(models.Model):
    """
    Append-only event log for every vault action.

    DO NOT UPDATE OR DELETE ENTRIES. save() and delete() are overridden to enforce this.
    l2_merkle_root and l2_anchored_at are populated in Session 15 (L2 anchoring).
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
        # Session 13 — death trigger + closure letters
        TRIGGER_STATE_CHANGED = "trigger_state_changed", "État de déclenchement modifié"
        INSEE_MATCH_FLAGGED = "insee_match_flagged", "Correspondance INSEE signalée (audit)"
        CLOSURE_LETTER_DISPATCHED = "closure_letter_dispatched", "Lettre de clôture envoyée"
        CLOSURE_LETTER_DELIVERED = "closure_letter_delivered", "Lettre de clôture délivrée"
        # Session 14 — Arweave document archival
        DOCUMENT_ARCHIVED = "document_archived", "Document archivé sur Arweave"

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
    # L2 Merkle anchoring — populated in Session 15
    l2_merkle_root = models.CharField(max_length=200, blank=True)
    l2_anchored_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs) -> None:  # type: ignore[override]
        # UUID PKs are assigned before save(), so self.pk is always truthy for new
        # instances. Use _state.adding instead: True on INSERT, False on UPDATE.
        if not self._state.adding:
            raise ValueError("AuditLog entries are append-only and cannot be updated.")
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
# Session 5 — MJPM Measure (B2B billing trigger)
# ---------------------------------------------------------------------------


class MJPMMeasure(models.Model):
    """
    Individual ward measure managed by an MJPMOrganisation.

    Billing logic: €29 is invoiced only when status transitions to CLOSED_DEATH.
    closure_invoice_sent tracks whether the B2B invoice has been generated.
    PSP integration (Lemonway/Mangopay) wired in Session 19.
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
    # Billing: €29 per CLOSED_DEATH only
    closure_invoice_sent = models.BooleanField(default=False)
    closure_amount_cents = models.PositiveIntegerField(default=2900)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "MJPM Measure"
        verbose_name_plural = "MJPM Measures"

    def __str__(self) -> str:
        return f"{self.organisation} — {self.get_mandate_type_display()} ({self.status})"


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
