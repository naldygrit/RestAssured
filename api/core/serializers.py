import base64
import hashlib
import hmac
import os
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core import signing
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from core.models import AuditLog, Beneficiary, ClientInvite, ClosureLetter, ConditionalPermission, DeathDeclaration, Document, MaintenanceSubscription, MJPMMeasure, MJPMOrganisation, NotairePartner, RecoveryCase, RecoveryFee, ShareEscrow, UserProfile, Vault, VaultOwnership


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Extends the default JWT payload with role + email claims.
    Accepts either 'email' OR 'username' so the frontend can send the email
    address as the login identifier.
    """

    email = serializers.EmailField(required=False, allow_blank=True, default="")

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # The parent sets username as required in __init__; make it optional
        # so the frontend can send 'email' instead.
        self.fields["username"].required = False
        self.fields["username"].allow_blank = True
        self.fields["username"].default = ""

    def validate(self, attrs):
        # Map incoming 'email' to 'username' before parent validates credentials.
        email = attrs.pop("email", "") or ""
        if email and not attrs.get("username"):
            from django.contrib.auth import get_user_model  # noqa: PLC0415
            User = get_user_model()
            try:
                attrs["username"] = User.objects.get(email=email).username
            except User.DoesNotExist:
                pass
        return super().validate(attrs)

    @classmethod
    def get_token(cls, user):  # type: ignore[override]
        token = super().get_token(user)
        token["email"] = user.email
        # Superusers may not have a UserProfile; role is null in that case.
        token["role"] = getattr(getattr(user, "profile", None), "role", None)
        return token


# ─── Conditional permission defaults per vault type ───────────────────────────
# Keep in sync with packages/types/src/vault.ts CONDITION_DEFAULTS.

_CONDITION_DEFAULT: dict[str, str] = {
    Vault.VaultType.A_DEUX: ConditionalPermission.ConditionType.AFTER_SECOND_DEATH,
    Vault.VaultType.PROCHE: ConditionalPermission.ConditionType.ON_INCAPACITY,
    # Solo + any other consumer type → immediate
}


def _default_condition(vault_type: str) -> str:
    return _CONDITION_DEFAULT.get(vault_type, ConditionalPermission.ConditionType.IMMEDIATE)


# ─── Vault creation (wizard POST /api/v1/vaults/) ────────────────────────────

class BeneficiaryInputSerializer(serializers.Serializer):
    """Nested beneficiary input for POST /api/v1/vaults/."""

    name = serializers.CharField(max_length=200)
    email = serializers.EmailField(required=False, allow_blank=True, default="")
    beneficiary_type = serializers.ChoiceField(choices=Beneficiary.BeneficiaryType.choices)
    condition_type = serializers.ChoiceField(
        choices=ConditionalPermission.ConditionType.choices,
        required=False,
        allow_null=True,
        default=None,
    )


class VaultCreateSerializer(serializers.Serializer):
    """
    POST /api/v1/vaults/ — creates Vault + primary VaultOwnership + AuditLog.
    Accepts consumer vault types only (solo, a_deux, gardien_family).
    owner is always set from request.user; never from request data.
    Each beneficiary gets one ConditionalPermission with a vault-type-aware default.
    """

    # Mirrors the ChoiceField below — belt-and-suspenders guard so any future
    # expansion of VaultType doesn't silently expose notaire/admin types here.
    ALLOWED_TYPES = {
        Vault.VaultType.SOLO,
        Vault.VaultType.A_DEUX,
        Vault.VaultType.PROCHE,
    }

    vault_type = serializers.ChoiceField(
        choices=[(t, t) for t in [Vault.VaultType.SOLO, Vault.VaultType.A_DEUX, Vault.VaultType.PROCHE]],
    )
    beneficiaries = BeneficiaryInputSerializer(many=True, required=False, default=list)
    notaire_id = serializers.UUIDField(required=False, allow_null=True, default=None)
    # Finding #2: capture the "I'll invite my own notaire" intent so it is not
    # silently dropped. We persist it as an audit record (no email automation).
    own_notaire_email = serializers.EmailField(required=False, allow_blank=True, default="")

    def validate_vault_type(self, value: str) -> str:
        if value not in self.ALLOWED_TYPES:
            raise serializers.ValidationError("Invalid vault type.")
        return value

    def validate_notaire_id(self, value):
        if value is None:
            return None
        try:
            partner = NotairePartner.objects.get(id=value, is_active_partner=True)
        except NotairePartner.DoesNotExist:
            raise serializers.ValidationError(
                "Notaire introuvable ou inactif."
            )
        return partner

    def validate_own_notaire_email(self, value: str) -> str:
        if not value:
            return value
        # own_notaire_email is for a notaire NOT already in the directory —
        # if the email belongs to an existing active partner, the user meant
        # to pick them via notaire_id (the directory flow, which routes
        # correctly and doesn't misfile the AuditLog trail under
        # NOTAIRE_OWN_INVITED). This is a format/directory-membership check
        # only, not a consent gate — NOTAIRE_INAPP_C_DELIVERY is dormant
        # (no email automation exists yet), so there is no live path today
        # where an arbitrary email actually gets contacted.
        if NotairePartner.objects.filter(user__email__iexact=value, is_active_partner=True).exists():
            raise serializers.ValidationError(
                "Ce notaire est déjà partenaire — choisissez-le dans l'annuaire "
                "plutôt que de l'inviter."
            )
        return value

    def validate(self, data: dict) -> dict:
        # Notaire choice is mandatory at vault creation — pick an existing
        # partner (notaire_id) or invite your own (own_notaire_email). Without
        # this, a vault can complete the full Shamir ceremony with no notaire
        # ever attached, and its Shard C custody confirmation can then never
        # close (there is no notaire to confirm it). The wizard UI already
        # enforces this client-side; this is the server-side backstop for any
        # other caller (direct API use, a future client, a stale bundle).
        if data.get("notaire_id") is None and not data.get("own_notaire_email"):
            raise serializers.ValidationError(
                "Un notaire est requis : choisissez un notaire partenaire "
                "ou indiquez l'e-mail du vôtre."
            )
        return data

    def create(self, validated_data: dict) -> Vault:
        user = self.context["request"].user
        beneficiaries_data = validated_data.pop("beneficiaries", [])
        notaire = validated_data.pop("notaire_id", None)
        own_notaire_email = validated_data.pop("own_notaire_email", "")
        default_condition = _default_condition(validated_data["vault_type"])

        with transaction.atomic():
            vault = Vault.objects.create(owner=user, notaire=notaire, **validated_data)
            VaultOwnership.objects.create(
                vault=vault,
                user=user,
                role=VaultOwnership.Role.PRIMARY_OWNER,
                granted_by=user,
            )
            for b_data in beneficiaries_data:
                condition_type = b_data.pop("condition_type", None) or default_condition
                beneficiary = Beneficiary.objects.create(vault=vault, **b_data)
                ConditionalPermission.objects.create(
                    beneficiary=beneficiary,
                    condition_type=condition_type,
                )
            AuditLog.objects.create(
                vault=vault,
                actor=user,
                action=AuditLog.Action.VAULT_CREATED,
                metadata={"vault_type": vault.vault_type},
            )
            if notaire is not None:
                AuditLog.objects.create(
                    vault=vault,
                    actor=user,
                    action=AuditLog.Action.NOTAIRE_ASSIGNED,
                    metadata={"notaire_id": str(notaire.id), "etude_name": notaire.etude_name},
                )
            if own_notaire_email:
                # Finding #2: the owner wants to invite their OWN notaire. Persist
                # the intent (no email automation yet) under a distinct action so
                # it is never conflated with the notaire-invites-client flow.
                AuditLog.objects.create(
                    vault=vault,
                    actor=user,
                    action=AuditLog.Action.NOTAIRE_OWN_INVITED,
                    metadata={"own_notaire_email": own_notaire_email},
                )
        return vault


# ─── Beneficiary detail (GET /api/v1/vaults/{id}/beneficiaries/) ─────────────

class ConditionalPermissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConditionalPermission
        fields = ["id", "condition_type", "parameters", "created_at"]
        read_only_fields = ["id", "created_at"]


class BeneficiaryDetailSerializer(serializers.ModelSerializer):
    permissions = ConditionalPermissionSerializer(many=True, read_only=True)

    class Meta:
        model = Beneficiary
        fields = [
            "id", "name", "email", "phone", "beneficiary_type",
            "share_numerator", "share_denominator", "permissions", "created_at",
        ]
        read_only_fields = ["id", "created_at"]


# ─── Beneficiary creation (POST /api/v1/vaults/{id}/beneficiaries/) ──────────

class BeneficiaryCreateSerializer(serializers.Serializer):
    """
    POST /api/v1/vaults/{vault_id}/beneficiaries/
    vault and actor come from view context, never from request data.
    condition_type defaults to the vault-type-aware default if omitted.
    """

    name = serializers.CharField(max_length=200)
    email = serializers.EmailField(required=False, allow_blank=True, default="")
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    beneficiary_type = serializers.ChoiceField(choices=Beneficiary.BeneficiaryType.choices)
    condition_type = serializers.ChoiceField(
        choices=ConditionalPermission.ConditionType.choices,
        required=False,
        allow_null=True,
        default=None,
    )
    parameters = serializers.DictField(required=False, default=dict)

    def create(self, validated_data: dict) -> Beneficiary:
        vault: Vault = self.context["vault"]
        user = self.context["request"].user
        condition_type = validated_data.pop("condition_type", None) or _default_condition(vault.vault_type)
        parameters = validated_data.pop("parameters", {})

        with transaction.atomic():
            beneficiary = Beneficiary.objects.create(vault=vault, **validated_data)
            ConditionalPermission.objects.create(
                beneficiary=beneficiary,
                condition_type=condition_type,
                parameters=parameters,
            )
            AuditLog.objects.create(
                vault=vault,
                actor=user,
                action=AuditLog.Action.BENEFICIARY_ADDED,
                metadata={"beneficiary_name": beneficiary.name, "condition_type": condition_type},
            )
        return beneficiary


# ─── Session 9 — Shamir shard custody ────────────────────────────────────────


class ShardCustodySerializer(serializers.Serializer):
    """
    POST /api/v1/vaults/{vault_id}/shards/B/  and  /shards/C/

    Browser sends the raw shard as base64 + its SHA-256 hex hash.
    Server verifies the hash matches, then encrypts the shard at rest.

    Security: hash verification uses hmac.compare_digest (constant-time) to
    prevent timing side-channels. The hash is never logged — only shard_hash
    is written to ShareEscrow (never the shard content itself).
    """

    shard_b64 = serializers.CharField(
        help_text="Raw shard bytes encoded as base64."
    )
    shard_hash = serializers.CharField(
        min_length=64,
        max_length=64,
        help_text="Lowercase hex SHA-256 digest of the raw shard bytes (64 chars).",
    )

    def validate(self, data: dict) -> dict:
        try:
            shard_bytes = base64.b64decode(data["shard_b64"], validate=True)
        except Exception:
            raise serializers.ValidationError({"shard_b64": "Invalid base64 encoding."})

        computed = hashlib.sha256(shard_bytes).hexdigest()
        provided = data["shard_hash"].lower()
        if not hmac.compare_digest(computed, provided):
            raise serializers.ValidationError({"shard_hash": "Hash does not match shard content."})

        data["_shard_bytes"] = shard_bytes
        return data


class ShardCHashSerializer(serializers.Serializer):
    """
    POST /api/v1/vaults/{vault_id}/shards/C/

    Shard C is the NOTAIRE's shard (SPEC §3.4 — "Notaire physical custody").
    RestAssured must NEVER receive or store the C bytes: holding a decryptable
    B *and* C would give RA a 2-of-3 quorum and break the "neither party alone
    can access your documents" guarantee. So this endpoint accepts the SHA-256
    hash ONLY — an integrity anchor used to verify the notaire's shard at
    post-mortem reconstruction. The shard itself is delivered to the notaire
    out-of-band (QR/file hand-off) and never transits RA.
    """

    shard_hash = serializers.RegexField(
        r"^[0-9a-f]{64}$",
        min_length=64,
        max_length=64,
        help_text="Lowercase hex SHA-256 digest (64 chars) of Shard C. The shard "
        "bytes are NOT sent to RestAssured.",
    )


# ─── Session 10 — Notaire registration ───────────────────────────────────────

class NotaireRegisterSerializer(serializers.Serializer):
    """
    POST /api/v1/notaires/register/

    Creates a NotairePartner record tied to the authenticated user and sets
    UserProfile.role = 'notaire'. The user must already exist and must not
    already have a notaire_profile.

    stripe_connect_account_id is NEVER set here and NEVER returned.
    """

    etude_name = serializers.CharField(max_length=200)
    siret = serializers.CharField(max_length=14, min_length=14)
    department = serializers.CharField(max_length=3)

    def validate_siret(self, value: str) -> str:
        if not value.isdigit():
            raise serializers.ValidationError("SIRET must contain only digits.")
        return value

    def create(self, validated_data: dict) -> NotairePartner:
        user = self.context["request"].user
        profile = getattr(user, "profile", None)

        if NotairePartner.objects.filter(user=user).exists():
            raise serializers.ValidationError("Un profil notaire existe déjà pour ce compte.")

        with transaction.atomic():
            notaire = NotairePartner.objects.create(user=user, **validated_data)
            if profile is not None:
                profile.role = profile.Role.NOTAIRE
                profile.save(update_fields=["role"])
            AuditLog.objects.create(
                vault=None,
                actor=user,
                action=AuditLog.Action.NOTAIRE_REGISTERED,
                metadata={"etude_name": notaire.etude_name, "siret": notaire.siret},
            )
        return notaire


# ─── Session 10 — Notaire dashboard vault list ───────────────────────────────

_COMPLETENESS_CATEGORIES = {"identity", "property", "financial", "assurance_vie"}


class NotaireDashboardVaultSerializer(serializers.ModelSerializer):
    """
    Vault row in GET /api/v1/notaires/dashboard/

    Derives family_complexity from vault_type + beneficiary count without a
    new model field. Derives document_summary via prefetch. Derives
    shard_c_status from ShareEscrow without a separate query per vault.
    """

    owner_name = serializers.SerializerMethodField()
    family_complexity = serializers.SerializerMethodField()
    document_summary = serializers.SerializerMethodField()
    shard_c_status = serializers.SerializerMethodField()
    shard_c_fingerprint = serializers.SerializerMethodField()

    class Meta:
        model = Vault
        fields = [
            "id",
            "vault_type",
            "owner_name",
            "created_at",
            "family_complexity",
            "document_summary",
            "shard_c_status",
            "shard_c_fingerprint",
        ]

    def get_owner_name(self, vault: Vault) -> str:
        user = vault.owner
        full = f"{getattr(user, 'first_name', '')} {getattr(user, 'last_name', '')}".strip()
        return full or user.email

    def get_family_complexity(self, vault: Vault) -> str:
        """Proche and MJPM are "élevée"; À deux or ≥3 beneficiaries "modérée"; Solo "simple"."""
        count = vault.beneficiaries.count() if hasattr(vault, "_prefetched_objects_cache") else vault.beneficiaries.count()
        if vault.vault_type in (Vault.VaultType.PROCHE, Vault.VaultType.MJPM):
            return "élevée"
        if vault.vault_type == Vault.VaultType.A_DEUX or count >= 3:
            return "modérée"
        return "simple"

    def get_document_summary(self, vault: Vault) -> dict:
        docs = list(vault.documents.values_list("category", flat=True))
        categories_present = list(set(docs))
        missing = _COMPLETENESS_CATEGORIES - set(categories_present)
        return {
            "total_documents": len(docs),
            "categories_present": categories_present,
            "completeness_flag": len(missing) == 0,
            "missing_categories": sorted(missing),
        }

    def get_shard_c_status(self, vault: Vault) -> str:
        """Three states — absent must be distinguished from delivered.

        - "absent":    no NOTAIRE escrow (ceremony not run, or reset). The notaire
                       holds nothing; the dashboard must NOT render this as green.
        - "pending":   escrow exists, awaiting out-of-band hand-off confirmation.
        - "delivered": escrow exists, custody confirmed (delivered_at set).
        """
        # Iterate the prefetched share_escrows (NotaireDashboardView prefetches
        # them) rather than a fresh per-vault query — no N+1. unique_together
        # (vault, shard_holder) guarantees at most one NOTAIRE escrow.
        escrow = next(
            (e for e in vault.share_escrows.all()
             if e.shard_holder == ShareEscrow.ShardHolder.NOTAIRE),
            None,
        )
        if escrow is None:
            return "absent"
        return "delivered" if escrow.delivered_at is not None else "pending"

    def get_shard_c_fingerprint(self, vault: Vault) -> str | None:
        """The SHA-256 hash of Shard C (never the shard itself) so the notaire can
        compare it against the QR/file they received out-of-band before confirming
        receipt — turns the attestation from a rubber-stamp into a real check.
        Null when no NOTAIRE escrow exists (absent state)."""
        escrow = next(
            (e for e in vault.share_escrows.all()
             if e.shard_holder == ShareEscrow.ShardHolder.NOTAIRE),
            None,
        )
        return escrow.shard_hash if escrow is not None else None


# The asset-bearing subset of Document.Category — what Patrimoine is derived from
# in v1 (no separate Asset model). Mirror: packages/types PATRIMOINE_CATEGORIES.
_PATRIMOINE_CATEGORIES = {
    Document.Category.PROPERTY,
    Document.Category.FINANCIAL,
    Document.Category.ASSURANCE_VIE,
    Document.Category.INSURANCE,
}
_FR_MONTHS = ["", "janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]


def _fr_date(dt) -> str:
    return f"{dt.day} {_FR_MONTHS[dt.month]} {dt.year}"


class VaultSummarySerializer(serializers.Serializer):
    """
    Read-model for GET /api/v1/vaults/ — the consumer dashboard contract
    (packages/types VaultSummary). Hybrid per the 2026-06 engineering review:
    rich, backend-owned, dynamic fields that never invent data. Patrimoine
    (assets) is DERIVED from the asset-bearing Document.Category subset, so no
    separate Asset model is needed yet, and the contract stays stable if one is
    added later. Never returns shard material — fragment custody is booleans only.

    Each vault must be prefetched with documents / beneficiaries / share_escrows
    and select_related notaire + maintenance_subscription (see VaultCreateView.get).
    """

    DOC_PREVIEW = 8
    BEN_PREVIEW = 8
    ASSET_PREVIEW = 12

    def _owner_name(self, vault: Vault) -> str:
        u = vault.owner
        full = f"{getattr(u, 'first_name', '')} {getattr(u, 'last_name', '')}".strip()
        return full or vault.ward_name or u.email

    def _doc_status(self, doc: Document) -> str:
        # "sealed" only when Arweave-anchored — otherwise encrypted + stored.
        return "sealed" if doc.arweave_tx_id else "secured"

    def to_representation(self, vault: Vault) -> dict:
        docs = [d for d in vault.documents.all() if d.deleted_at is None]
        docs.sort(key=lambda d: d.created_at, reverse=True)
        bens = list(vault.beneficiaries.all())
        escrows = {e.shard_holder: e for e in vault.share_escrows.all()}
        notaire = vault.notaire

        shard_a = escrows.get(ShareEscrow.ShardHolder.OWNER)
        shard_b = escrows.get(ShareEscrow.ShardHolder.RESTASSURED)
        shard_c = escrows.get(ShareEscrow.ShardHolder.NOTAIRE)
        fragment_c_received = bool(shard_c and shard_c.delivered_at)

        milestones = {
            "vaultCreated": True,
            "notaireConfirmed": vault.notaire_confirmed,
            "fragmentCReceived": fragment_c_received,
            "beneficiariesDesignated": len(bens) > 0,
            "plenitudeBooked": vault.plenitude_chosen or vault.plenitude_purchased,
        }
        completeness = round(sum(1 for v in milestones.values() if v) / len(milestones) * 100)

        maint = getattr(vault, "maintenance_subscription", None)
        maintenance = None
        if maint is not None:
            active = maint.status == MaintenanceSubscription.Status.ACTIVE
            maintenance = {"active": active, "checkedThisMonth": active}

        notaire_label = f"{notaire.display_name}, notaire" if notaire else "Votre notaire"
        fragments = [
            {"holder": "device", "label": "Votre appareil", "held": shard_a is not None},
            {"holder": "server", "label": "Serveur RestAssured", "held": shard_b is not None},
            {"holder": "notaire", "label": notaire_label, "held": fragment_c_received},
        ]

        patrimoine = [d for d in docs if d.category in _PATRIMOINE_CATEGORIES]

        next_step = None
        if (vault.plenitude_chosen or vault.plenitude_purchased) and not vault.notaire_confirmed:
            next_step = {"label": "Planifiez votre rendez-vous Plénitude", "href": None}
        elif not bens:
            next_step = {"label": "Désignez vos bénéficiaires", "href": None}
        elif not fragment_c_received:
            next_step = {"label": "Finalisez la remise du fragment C", "href": None}

        return {
            "id": str(vault.id),
            "createdAt": vault.created_at.isoformat(),
            "ownerName": self._owner_name(vault),
            "vaultType": vault.vault_type,
            "notaire": (
                {"name": notaire.display_name, "city": notaire.city, "confirmed": vault.notaire_confirmed}
                if notaire
                else None
            ),
            "maintenance": maintenance,
            "plenitudeChosen": vault.plenitude_chosen,
            "completeness": completeness,
            "milestones": milestones,
            "counts": {
                "documents": len(docs),
                "assets": len(patrimoine),
                "beneficiaries": len(bens),
            },
            "fragments": fragments,
            "nextStep": next_step,
            "documents": [
                {
                    "id": str(d.id),
                    "title": d.name,
                    "category": d.category,
                    "status": self._doc_status(d),
                    "date": _fr_date(d.created_at),
                }
                for d in docs[: self.DOC_PREVIEW]
            ],
            "assets": [
                {
                    "id": str(d.id),
                    "label": d.name,
                    "category": d.category,
                    "detail": d.get_category_display(),
                }
                for d in patrimoine[: self.ASSET_PREVIEW]
            ],
            "beneficiaries": [
                {
                    "id": str(ben.id),
                    "name": ben.name,
                    "relation": ben.get_beneficiary_type_display(),
                }
                for ben in bens[: self.BEN_PREVIEW]
            ],
        }


# ─── Auth / identity ──────────────────────────────────────────────────────────

class MeSerializer(serializers.Serializer):
    """Response shape for GET /api/v1/auth/me/"""

    id = serializers.IntegerField(source="user.id")
    email = serializers.EmailField(source="user.email")
    is_superuser = serializers.BooleanField(source="user.is_superuser")
    role = serializers.CharField(allow_null=True)

    def to_representation(self, instance):  # type: ignore[override]
        user = instance
        profile = getattr(user, "profile", None)
        return {
            "id": user.id,
            "email": user.email,
            "is_superuser": user.is_superuser,
            "role": profile.role if profile else None,
        }


# ---------------------------------------------------------------------------
# Session 11 — MJPM dashboard serializers
# ---------------------------------------------------------------------------

class MJPMRegisterSerializer(serializers.Serializer):
    """
    POST /api/v1/mjpm/register/

    Creates MJPMOrganisation + sets role=MJPM_PRACTITIONER + emits audit log.
    Registration sets is_active=False; an admin activates the org.
    """

    org_name = serializers.CharField(max_length=200)
    siret = serializers.RegexField(
        r'^\d{14}$',
        error_messages={"invalid": "SIRET must be exactly 14 digits."},
    )

    def validate(self, data):  # type: ignore[override]
        user = self.context["request"].user
        if not hasattr(user, "profile"):
            raise serializers.ValidationError("User has no profile.")
        if hasattr(user, "mjpm_organisation"):
            raise serializers.ValidationError("This user already has an MJPM organisation.")
        return data

    def save(self) -> MJPMOrganisation:  # type: ignore[override]
        User = get_user_model()
        user: User = self.context["request"].user  # type: ignore[valid-type]
        data = self.validated_data
        with transaction.atomic():
            org = MJPMOrganisation.objects.create(
                name=data["org_name"],
                siret=data["siret"],
                primary_contact=user,
                is_active=False,
            )
            profile = user.profile
            profile.role = UserProfile.Role.MJPM_PRACTITIONER
            profile.save(update_fields=["role"])
            AuditLog.objects.create(
                vault=None,
                actor=user,
                action=AuditLog.Action.MJPM_REGISTERED,
                metadata={"org_id": str(org.id), "org_name": org.name},
            )
        return org


class MJPMDashboardMeasureSerializer(serializers.ModelSerializer):
    """Ward measure row for GET /api/v1/mjpm/dashboard/"""

    ward_name = serializers.SerializerMethodField()
    mandate_type_display = serializers.CharField(source="get_mandate_type_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    vault_type = serializers.SerializerMethodField()
    shard_c_pending = serializers.SerializerMethodField()

    class Meta:
        model = MJPMMeasure
        fields = [
            "id",
            "mandate_type",
            "mandate_type_display",
            "status",
            "status_display",
            "ward_name",
            "vault_type",
            "shard_c_pending",
            "created_at",
        ]

    def get_ward_name(self, measure: MJPMMeasure) -> str:
        vault = measure.vault
        if vault is None:
            return "—"
        if vault.ward_name:
            return vault.ward_name
        user = vault.owner
        full = f"{getattr(user, 'first_name', '')} {getattr(user, 'last_name', '')}".strip()
        return full or user.email

    def get_vault_type(self, measure: MJPMMeasure) -> "str | None":
        return measure.vault.vault_type if measure.vault else None

    def get_shard_c_pending(self, measure: MJPMMeasure) -> bool:
        if measure.vault is None:
            return False
        return ShareEscrow.objects.filter(
            vault=measure.vault,
            shard_holder=ShareEscrow.ShardHolder.NOTAIRE,
            delivered_at__isnull=True,
        ).exists()


# ---------------------------------------------------------------------------
# Session 12 — Registration + email verification + password reset
# ---------------------------------------------------------------------------

def _send_email(to: str, subject: str, html: str) -> None:
    """Send a transactional email via Resend. Fails loudly at call time if
    RESEND_API_KEY is absent (never at import time)."""
    import resend  # noqa: PLC0415 — lazy import keeps startup fast when unused
    resend.api_key = os.environ["RESEND_API_KEY"]
    resend.Emails.send({
        "from": os.environ.get("RESEND_FROM_EMAIL", "noreply@restassured.fr"),
        "to": [to],
        "subject": subject,
        "html": html,
    })


class RegisterSerializer(serializers.Serializer):
    """
    POST /api/v1/auth/register/

    Creates User + UserProfile(role=family_user, email_verified=False) and
    sends a Resend verification link. The link contains a HMAC-signed token
    (TimestampSigner, salt='email-verification') that expires after 24 h.

    Password strength is validated via Django's AUTH_PASSWORD_VALIDATORS.
    Never returns the password in any response.
    """

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)

    def validate_email(self, value: str) -> str:
        User = get_user_model()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Un compte avec cet e-mail existe déjà.")
        return value.lower()

    def validate_password(self, value: str) -> str:
        validate_password(value)
        return value

    def create(self, validated_data: dict):
        from django.conf import settings  # noqa: PLC0415

        User = get_user_model()
        email = validated_data["email"]

        with transaction.atomic():
            user = User.objects.create_user(
                username=email,
                email=email,
                password=validated_data["password"],
            )
            UserProfile.objects.create(
                user=user,
                role=UserProfile.Role.FAMILY_USER,
                email_verified=False,
            )

        signer = signing.TimestampSigner(salt="email-verification")
        token = signer.sign(str(user.pk))
        app_url = getattr(settings, "APP_URL", "http://localhost:3001")
        verify_url = f"{app_url}/verify-email?token={token}"

        _send_email(
            to=email,
            subject="Vérifiez votre adresse e-mail — RestAssured",
            html=(
                f"<p>Bonjour,</p>"
                f"<p>Cliquez sur le lien ci-dessous pour activer votre compte (valable 24 h) :</p>"
                f"<p><a href='{verify_url}'>{verify_url}</a></p>"
                f"<p>Si vous n'avez pas créé de compte, ignorez cet e-mail.</p>"
            ),
        )
        return user


def generate_password_set_token(user) -> str:
    """Signed token accepted by PasswordResetConfirmView (salt='password-reset',
    1 h expiry). Shared by the password-reset request flow and the Kit guest-
    account welcome email — extracted at its second use."""
    signer = signing.TimestampSigner(salt="password-reset")
    return signer.sign(str(user.pk))


class PasswordResetRequestSerializer(serializers.Serializer):
    """
    POST /api/v1/auth/password-reset/

    Sends a reset link signed with TimestampSigner (salt='password-reset',
    1 h expiry). Always returns HTTP 200 regardless of whether the email
    exists — prevents user enumeration.
    """

    email = serializers.EmailField()

    def save(self) -> None:  # type: ignore[override]
        from django.conf import settings  # noqa: PLC0415

        User = get_user_model()
        email = self.validated_data["email"].lower()
        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            return  # silent — no enumeration

        token = generate_password_set_token(user)
        site_url = getattr(settings, "SITE_URL", "http://localhost:8000")
        reset_url = f"{site_url}/api/v1/auth/password-reset/confirm/?token={token}"

        AuditLog.objects.create(
            vault=None,
            actor=user,
            action=AuditLog.Action.PASSWORD_RESET_REQUESTED,
            metadata={},
        )
        _send_email(
            to=email,
            subject="Réinitialisation de mot de passe — RestAssured",
            html=(
                f"<p>Cliquez sur le lien pour réinitialiser votre mot de passe (valable 1 h) :</p>"
                f"<p><a href='{reset_url}'>{reset_url}</a></p>"
                f"<p>Si vous n'avez pas demandé de réinitialisation, ignorez cet e-mail.</p>"
            ),
        )


class PasswordResetConfirmSerializer(serializers.Serializer):
    """
    POST /api/v1/auth/password-reset/confirm/

    Validates the signed token (max_age=3600 s) and sets the new password.
    Uses Django's AUTH_PASSWORD_VALIDATORS on the new password.
    """

    token = serializers.CharField()
    password = serializers.CharField(write_only=True, min_length=8)

    def validate_password(self, value: str) -> str:
        validate_password(value)
        return value

    def validate(self, data: dict) -> dict:
        signer = signing.TimestampSigner(salt="password-reset")
        try:
            user_pk = signer.unsign(data["token"], max_age=3600)
        except signing.SignatureExpired:
            raise serializers.ValidationError({"token": "Ce lien a expiré."})
        except signing.BadSignature:
            raise serializers.ValidationError({"token": "Lien invalide."})

        User = get_user_model()
        try:
            data["_user"] = User.objects.get(pk=user_pk)
        except User.DoesNotExist:
            raise serializers.ValidationError({"token": "Lien invalide."})
        return data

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


# ---------------------------------------------------------------------------
# Session 13 — Death Declaration + Closure Letters
# ---------------------------------------------------------------------------


class DeathDeclarationCreateSerializer(serializers.Serializer):
    """POST /api/v1/notaires/vaults/{id}/death-declaration/"""

    acte_de_deces_hash = serializers.CharField(
        max_length=64,
        min_length=64,
        help_text="SHA-256 hex digest of the acte de décès (64 hex chars). Never the raw file.",
    )
    date_of_death = serializers.DateField()

    def validate_acte_de_deces_hash(self, value: str) -> str:
        if not all(c in "0123456789abcdefABCDEF" for c in value):
            raise serializers.ValidationError("Must be a valid SHA-256 hex string (64 hex chars).")
        return value.lower()


class DeathDeclarationDetailSerializer(serializers.ModelSerializer):
    declared_by_email = serializers.CharField(source="declared_by.email", read_only=True)

    class Meta:
        model = DeathDeclaration
        fields = [
            "id",
            "vault",
            "declared_by_email",
            "date_of_death",
            "insee_corroborated",
            "created_at",
        ]
        read_only_fields = fields


class ClosureLetterCreateSerializer(serializers.Serializer):
    """Single closure letter input — POST body is a list of these."""

    recipient_name = serializers.CharField(max_length=300)
    recipient_type = serializers.ChoiceField(choices=ClosureLetter.RecipientType.choices)


class ClosureLetterDetailSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClosureLetter
        fields = [
            "id",
            "vault",
            "recipient_name",
            "recipient_type",
            "lrel_tracking_id",
            "status",
            "dispatched_at",
            "delivered_at",
            "created_at",
        ]
        read_only_fields = fields


# ---------------------------------------------------------------------------
# Session 18 — Recovery Case + Fee
# ---------------------------------------------------------------------------


class RecoveryFeeDetailSerializer(serializers.ModelSerializer):
    class Meta:
        model = RecoveryFee
        fields = [
            "id",
            "estate_value",
            "fee_amount",
            "stripe_checkout_session_id",
            "paid",
            "paid_at",
            "created_at",
        ]
        read_only_fields = fields


class RecoveryCaseDetailSerializer(serializers.ModelSerializer):
    recovery_fee = RecoveryFeeDetailSerializer(read_only=True)
    initiated_by_email = serializers.CharField(source="initiated_by.email", read_only=True)
    approved_by_email = serializers.SerializerMethodField()

    class Meta:
        model = RecoveryCase
        fields = [
            "id",
            "vault",
            "initiated_by_email",
            "status",
            "death_verified_at",
            "approved_at",
            "approved_by_email",
            "recovery_fee",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_approved_by_email(self, obj: RecoveryCase) -> "str | None":
        return obj.approved_by.email if obj.approved_by else None


class RecoveryCaseCreateSerializer(serializers.Serializer):
    """POST /api/v1/notaires/vaults/{id}/recovery/"""

    death_verified_at = serializers.DateTimeField(required=False, allow_null=True)


class RecoveryFeeCreateSerializer(serializers.Serializer):
    """POST /api/v1/notaires/vaults/{id}/recovery/fee/"""

    estate_value = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        min_value=Decimal("0.01"),
    )


# ---------------------------------------------------------------------------
# Session 19 — Notaire directory
# ---------------------------------------------------------------------------


class NotaireDirectorySerializer(serializers.ModelSerializer):
    """GET /api/v1/notaires/directory/ — public directory, no private fields."""

    class Meta:
        model = NotairePartner
        fields = ["id", "display_name", "city", "departement", "is_plenitude_capable"]
        read_only_fields = fields


# ---------------------------------------------------------------------------
# Session 19 — Client invite (notaire side)
# ---------------------------------------------------------------------------


class ClientInviteCreateSerializer(serializers.Serializer):
    """POST /api/v1/notaires/clients/invite/"""

    email = serializers.EmailField()
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)


class ClientInviteListSerializer(serializers.ModelSerializer):
    """GET /api/v1/notaires/clients/invites/"""

    class Meta:
        model = ClientInvite
        fields = ["id", "email", "first_name", "last_name", "accepted", "expires_at", "created_at"]
        read_only_fields = fields


# ---------------------------------------------------------------------------
# Session 19 — Stripe vault checkout
# ---------------------------------------------------------------------------


class VaultCheckoutSerializer(serializers.Serializer):
    """POST /api/v1/vaults/checkout/"""

    VAULT_TYPES = [Vault.VaultType.SOLO, Vault.VaultType.A_DEUX, Vault.VaultType.PROCHE]

    vault_type = serializers.ChoiceField(choices=[(t, t) for t in VAULT_TYPES])
    plenitude = serializers.BooleanField(default=False)
    notaire_id = serializers.UUIDField(required=False, allow_null=True, default=None)

    def validate_notaire_id(self, value):
        if value is None:
            return None
        try:
            return NotairePartner.objects.get(id=value, is_active_partner=True)
        except NotairePartner.DoesNotExist:
            raise serializers.ValidationError("Notaire introuvable ou inactif.")


class MaintenanceCheckoutSerializer(serializers.Serializer):
    """POST /api/v1/vaults/{vault_id}/maintenance/checkout/ — no body fields needed."""
