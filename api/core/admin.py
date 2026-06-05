from django.contrib import admin, messages
from django.contrib.auth import get_user_model
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.http import HttpRequest

from core.admin_invite import create_and_send_invite
from core.models import AdminInvitation, UserProfile

User = get_user_model()


class UserProfileInline(admin.StackedInline):
    model = UserProfile
    can_delete = False
    verbose_name_plural = "Profile"
    fields = ("role",)


@admin.action(description="Envoyer une invitation admin par e-mail")
def send_admin_invite_action(modeladmin: admin.ModelAdmin, request: HttpRequest, queryset):  # type: ignore[type-arg]
    for user in queryset:
        if not user.email:
            messages.warning(request, f"{user.username} n'a pas d'adresse e-mail.")
            continue
        create_and_send_invite(user.email)
        messages.success(request, f"Invitation envoyée à {user.email}.")


# django.contrib.auth.admin auto-registers User with the default UserAdmin during
# admin autodiscovery; unregister it before installing ours (which adds the invite
# action + UserProfile inline). Without this, autodiscovery raises AlreadyRegistered.
admin.site.unregister(User)


@admin.register(User)
class CustomUserAdmin(BaseUserAdmin):
    inlines = (UserProfileInline,)
    actions = [send_admin_invite_action]


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "role", "created_at")
    list_filter = ("role",)
    search_fields = ("user__email", "user__username")
    readonly_fields = ("created_at", "updated_at")


@admin.register(AdminInvitation)
class AdminInvitationAdmin(admin.ModelAdmin):
    list_display = ("email", "used", "is_valid", "created_at")
    list_filter = ("used",)
    readonly_fields = ("token", "created_at")
    search_fields = ("email",)

    @admin.display(boolean=True, description="Valid")
    def is_valid(self, obj: AdminInvitation) -> bool:
        return obj.is_valid()
