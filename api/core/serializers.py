from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer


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
