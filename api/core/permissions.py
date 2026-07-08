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


class IsFamilyUserOnly(BasePermission):
    """Denies NOTAIRE and MJPM_PRACTITIONER roles; allows every other authenticated
    profile, including no profile at all. Used by the notaire directory, which
    family users browse to pick their own notaire — notaires/MJPM should not see
    a client-facing directory of their peers/competitors.
    """

    message = "Accès réservé aux utilisateurs famille."

    def has_permission(self, request, view) -> bool:  # type: ignore[override]
        if not request.user or not request.user.is_authenticated:
            return False
        profile = getattr(request.user, "profile", None)
        if profile and profile.role in (UserProfile.Role.NOTAIRE, UserProfile.Role.MJPM_PRACTITIONER):
            return False
        return True
