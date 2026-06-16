from rest_framework.permissions import BasePermission
from core.models import UserProfile


class _RolePermission(BasePermission):
    """Base class — subclass and set `required_role`."""

    required_role: str = ""

    def has_permission(self, request, view) -> bool:  # type: ignore[override]
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        profile = getattr(request.user, "profile", None)
        return profile is not None and profile.role == self.required_role


class IsFamilyUser(_RolePermission):
    required_role = UserProfile.Role.FAMILY_USER


class IsNotaire(_RolePermission):
    required_role = UserProfile.Role.NOTAIRE


class IsAdminStaff(_RolePermission):
    required_role = UserProfile.Role.ADMIN_STAFF


class IsActiveNotaire(BasePermission):
    """Notaire role AND is_active_partner=True. Used for vault assignment."""

    def has_permission(self, request, view) -> bool:  # type: ignore[override]
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        profile = getattr(request.user, "profile", None)
        if profile is None or profile.role != UserProfile.Role.NOTAIRE:
            return False
        notaire = getattr(request.user, "notaire_profile", None)
        return notaire is not None and notaire.is_active_partner


class IsMJPMPractitioner(_RolePermission):
    """MJPM_PRACTITIONER role. Used for dashboard (shows pending-activation state)."""
    required_role = UserProfile.Role.MJPM_PRACTITIONER


class IsActiveMJPM(BasePermission):
    """MJPM_PRACTITIONER role AND organisation.is_active=True. Reserved for ward-mutation endpoints."""

    def has_permission(self, request, view) -> bool:  # type: ignore[override]
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        profile = getattr(request.user, "profile", None)
        if profile is None or profile.role != UserProfile.Role.MJPM_PRACTITIONER:
            return False
        org = getattr(request.user, "mjpm_organisation", None)
        return org is not None and org.is_active
