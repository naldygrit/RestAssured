from django.conf import settings
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from core.flags import FLAGS, get_flag
from core.models import Vault, VaultOwnership
from core.permissions import IsFamilyUser
from core.serializers import (
    BeneficiaryCreateSerializer,
    BeneficiaryDetailSerializer,
    CustomTokenObtainPairSerializer,
    MeSerializer,
    VaultCreateSerializer,
)


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    """Move the refresh token out of the JSON body and into an HttpOnly cookie."""
    response.set_cookie(
        settings.AUTH_COOKIE_NAME,
        refresh_token,
        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
        httponly=True,
        secure=settings.AUTH_COOKIE_SECURE,
        samesite=settings.AUTH_COOKIE_SAMESITE,
        domain=settings.AUTH_COOKIE_DOMAIN,
        path="/",
    )


class CookieTokenObtainPairView(TokenObtainPairView):
    """
    POST /api/v1/auth/token/
    Returns the access token in the body and sets the refresh token as an
    HttpOnly cookie. The refresh token is stripped from the body so it never
    reaches JS-readable storage.
    """

    serializer_class = CustomTokenObtainPairSerializer

    def post(self, request: Request, *args, **kwargs) -> Response:
        response = super().post(request, *args, **kwargs)
        refresh = response.data.pop("refresh", None)
        if refresh:
            _set_refresh_cookie(response, refresh)
        return response


class CookieTokenRefreshView(TokenRefreshView):
    """
    POST /api/v1/auth/token/refresh/
    Reads the refresh token from the HttpOnly cookie (not the body), returns a
    fresh access token, and re-sets the rotated refresh cookie.
    """

    def post(self, request: Request, *args, **kwargs) -> Response:
        refresh = request.COOKIES.get(settings.AUTH_COOKIE_NAME)
        if not refresh:
            return Response(
                {"detail": "Aucun jeton de rafraîchissement."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        serializer = self.get_serializer(data={"refresh": refresh})
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as exc:
            raise InvalidToken(exc.args[0])
        response = Response(serializer.validated_data, status=status.HTTP_200_OK)
        rotated = response.data.pop("refresh", None)
        if rotated:
            _set_refresh_cookie(response, rotated)
        return response


class LogoutView(APIView):
    """
    POST /api/v1/auth/logout/
    Clears the refresh cookie so the middleware no longer sees a session.
    The client discards the in-memory access token separately.
    """

    permission_classes = []
    authentication_classes = []

    def post(self, request: Request) -> Response:
        response = Response(status=status.HTTP_205_RESET_CONTENT)
        response.delete_cookie(
            settings.AUTH_COOKIE_NAME,
            domain=settings.AUTH_COOKIE_DOMAIN,
            path="/",
        )
        return response


class HealthView(APIView):
    """GET /api/v1/health/ — unauthenticated liveness check."""

    permission_classes = []
    authentication_classes = []

    def get(self, request: Request) -> Response:
        return Response({"status": "ok"})


class CurrentUserView(APIView):
    """
    GET /api/v1/auth/me/
    Returns identity and role for the authenticated user.
    Superusers without a UserProfile return role: null.
    """

    permission_classes = [IsAuthenticated]

    def get(self, request: Request) -> Response:
        return Response(MeSerializer(request.user).data)


class VaultCreateView(APIView):
    """
    POST /api/v1/vaults/
    Creates a new consumer vault (solo, a_deux, gardien_family) owned by the
    authenticated family user. Also creates the primary VaultOwnership and AuditLog.

    Security:
    - IsAuthenticated: JWT required.
    - IsFamilyUser: only family_user role may create vaults through this endpoint.
    - owner is always set from request.user; the serializer never reads it from the body.
    Future list/detail views must add get_queryset() filtering AND check_object_permissions().
    """

    permission_classes = [IsAuthenticated, IsFamilyUser]

    def post(self, request: Request) -> Response:
        serializer = VaultCreateSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        vault: Vault = serializer.save()
        return Response(
            {"id": str(vault.id), "vault_type": vault.vault_type},
            status=status.HTTP_201_CREATED,
        )


class BeneficiaryListView(APIView):
    """
    GET  /api/v1/vaults/{vault_id}/beneficiaries/  — list beneficiaries with their conditions
    POST /api/v1/vaults/{vault_id}/beneficiaries/  — add a beneficiary + ConditionalPermission

    Security:
    - IsAuthenticated: JWT required.
    - IsFamilyUser: only the family_user role.
    - _get_vault() checks VaultOwnership so no user can reach another user's vault.
    """

    permission_classes = [IsAuthenticated, IsFamilyUser]

    def _get_vault(self, request: Request, vault_id) -> Vault:
        """
        Defence-in-depth ownership check.
        1. get_queryset equivalent: filter by VaultOwnership for request.user.
        2. Raises Http404 if vault not found or not owned, which DRF converts to 404.
        """
        from django.http import Http404

        try:
            vault = Vault.objects.get(id=vault_id)
        except Vault.DoesNotExist:
            raise Http404

        # check_object_permissions equivalent: user must be an owner
        if not VaultOwnership.objects.filter(vault=vault, user=request.user).exists():
            raise Http404
        return vault

    def get(self, request: Request, vault_id) -> Response:
        vault = self._get_vault(request, vault_id)
        beneficiaries = vault.beneficiaries.prefetch_related("permissions").all()
        return Response(BeneficiaryDetailSerializer(beneficiaries, many=True).data)

    def post(self, request: Request, vault_id) -> Response:
        vault = self._get_vault(request, vault_id)
        serializer = BeneficiaryCreateSerializer(
            data=request.data,
            context={"request": request, "vault": vault},
        )
        serializer.is_valid(raise_exception=True)
        beneficiary = serializer.save()
        return Response(
            BeneficiaryDetailSerializer(beneficiary).data,
            status=status.HTTP_201_CREATED,
        )


class FeatureFlagsView(APIView):
    """
    GET /api/v1/flags/
    Returns current flag evaluation for all deferred-integration flags.
    Admin and frontend dev use this to verify flag state during development.
    Not exposed in production docs.
    """

    permission_classes = [IsAuthenticated]

    def get(self, request: Request) -> Response:
        return Response(
            {
                FLAGS.AISP_LIVING_INVENTORY: get_flag(FLAGS.AISP_LIVING_INVENTORY),
                FLAGS.FRANCE_CONNECT: get_flag(FLAGS.FRANCE_CONNECT),
                FLAGS.CAPACITOR_WRAPPERS: get_flag(FLAGS.CAPACITOR_WRAPPERS),
                FLAGS.REAL_CICLADE: get_flag(FLAGS.REAL_CICLADE),
                FLAGS.GENAPI_API_PUSH: get_flag(FLAGS.GENAPI_API_PUSH),
                FLAGS.LEMONWAY_LIVE_ESCROW: get_flag(FLAGS.LEMONWAY_LIVE_ESCROW),
                FLAGS.FRANCE_CONNECT_KYC: get_flag(FLAGS.FRANCE_CONNECT_KYC),
                FLAGS.MEMORY_CAPSULE_SKU: get_flag(FLAGS.MEMORY_CAPSULE_SKU),
            }
        )
