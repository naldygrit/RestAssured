from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from core.models import AuditLog, Beneficiary, Vault, VaultOwnership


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


class BeneficiaryInputSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=200)
    email = serializers.EmailField(required=False, allow_blank=True, default="")
    beneficiary_type = serializers.ChoiceField(choices=Beneficiary.BeneficiaryType.choices)


class VaultCreateSerializer(serializers.Serializer):
    """
    POST /api/v1/vaults/ — creates Vault + primary VaultOwnership + AuditLog.
    Accepts consumer vault types only (solo, a_deux, gardien_family).
    owner is always set from request.user; never from request data.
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
        vault = Vault.objects.create(owner=user, **validated_data)
        VaultOwnership.objects.create(
            vault=vault,
            user=user,
            role=VaultOwnership.Role.PRIMARY_OWNER,
            granted_by=user,
        )
        for b in beneficiaries_data:
            Beneficiary.objects.create(vault=vault, **b)
        AuditLog.objects.create(
            vault=vault,
            actor=user,
            action=AuditLog.Action.VAULT_CREATED,
            metadata={"vault_type": vault.vault_type},
        )
        return vault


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
