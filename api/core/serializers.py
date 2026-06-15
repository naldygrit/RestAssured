from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from core.models import AuditLog, Beneficiary, ConditionalPermission, Vault, VaultOwnership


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
            raise serializers.ValidationError(
                f"vault_type must be one of: {', '.join(self.ALLOWED_TYPES)}"
            )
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
