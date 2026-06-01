from django.http import JsonResponse
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from core.flags import FLAGS, get_flag
from core.serializers import MeSerializer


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
