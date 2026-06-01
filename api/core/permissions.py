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
