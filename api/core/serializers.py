import base64
import hashlib
import hmac
import os

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core import signing
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from core.models import AuditLog, Beneficiary, ClosureLetter, ConditionalPermission, DeathDeclaration, Document, MJPMMeasure, MJPMOrganisation, NotairePartner, ShareEscrow, UserProfile, Vault, VaultOwnership


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Extends the default JWT payload with role + email claims so the frontend
    can make routing decisions without a separate /me/ call on every refresh.
    """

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
    Vault.VaultType.GARDIEN_FAMILY: ConditionalPermission.ConditionType.ON_INCAPACITY,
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
        Vault.VaultType.GARDIEN_FAMILY,
    }

    vault_type = serializers.ChoiceField(
        choices=[(t, t) for t in [Vault.VaultType.SOLO, Vault.VaultType.A_DEUX, Vault.VaultType.GARDIEN_FAMILY]],
    )
    beneficiaries = BeneficiaryInputSerializer(many=True, required=False, default=list)

    def validate_vault_type(self, value: str) -> str:
        if value not in self.ALLOWED_TYPES:
            raise serializers.ValidationError("Invalid vault type.")
        return value

    def create(self, validated_data: dict) -> Vault:
        user = self.context["request"].user
        beneficiaries_data = validated_data.pop("beneficiaries", [])
        default_condition = _default_condition(validated_data["vault_type"])

        with transaction.atomic():
            vault = Vault.objects.create(owner=user, **validated_data)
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
    shard_c_pending from ShareEscrow without a separate query per vault.
    """

    owner_name = serializers.SerializerMethodField()
    family_complexity = serializers.SerializerMethodField()
    document_summary = serializers.SerializerMethodField()
    shard_c_pending = serializers.SerializerMethodField()

    class Meta:
        model = Vault
        fields = [
            "id",
            "vault_type",
            "owner_name",
            "created_at",
            "family_complexity",
            "document_summary",
            "shard_c_pending",
        ]

    def get_owner_name(self, vault: Vault) -> str:
        user = vault.owner
        full = f"{getattr(user, 'first_name', '')} {getattr(user, 'last_name', '')}".strip()
        return full or user.email

    def get_family_complexity(self, vault: Vault) -> str:
        """
        Simple heuristic: Famille or Gardien types are "complex"; À deux is
        "moderate"; Solo is "simple". Beneficiary count further escalates.
        """
        count = vault.beneficiaries.count() if hasattr(vault, "_prefetched_objects_cache") else vault.beneficiaries.count()
        if vault.vault_type in (Vault.VaultType.FAMILLE, Vault.VaultType.GARDIEN_FAMILY, Vault.VaultType.GARDIEN_MJPM):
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

    def get_shard_c_pending(self, vault: Vault) -> bool:
        return ShareEscrow.objects.filter(
            vault=vault,
            shard_holder=ShareEscrow.ShardHolder.NOTAIRE,
            delivered_at__isnull=True,
        ).exists()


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

        signer = signing.TimestampSigner(salt="password-reset")
        token = signer.sign(str(user.pk))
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
        user.set_password(self.validated_data["password"])
        user.save(update_fields=["password"])
        AuditLog.objects.create(
            vault=None,
            actor=user,
            action=AuditLog.Action.PASSWORD_RESET_COMPLETED,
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
