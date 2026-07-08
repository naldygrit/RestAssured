from django.contrib import admin, messages
from django.contrib.auth import get_user_model
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.http import HttpRequest

from core.admin_invite import create_and_send_invite
from core.models import (
    AdminInvitation,
    AuditAnchor,
    AuditLog,
    Beneficiary,
    ConditionalPermission,
    Document,
    Identity,
    JurisdictionConfig,
    KitPurchase,
    MaintenanceSubscription,
    MJPMMeasure,
    MJPMOrganisation,
    NotairePartner,
    PlenitudePurchase,
    ShareEscrow,
    SolanaEvent,
    UserProfile,
    Vault,
    VaultOwnership,
    VaultPurchase,
)

User = get_user_model()


@admin.register(JurisdictionConfig)
class JurisdictionConfigAdmin(admin.ModelAdmin):
    list_display = (
        "code",
        "name",
        "legal_system",
        "partner_role_label",
        "active",
        "features_active",
        "currency",
        "vault_price_solo",
        "recovery_fee_rate",
    )
    list_editable = (
        "active",
        "features_active",
    )
    readonly_fields = ("created_at", "updated_at")
    ordering = ("code",)
    search_fields = ("code", "name")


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
# admin autodiscovery; unregister it before installing ours.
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


@admin.register(Identity)
class IdentityAdmin(admin.ModelAdmin):
    list_display = ("user", "provider", "status", "verified_at", "created_at")
    list_filter = ("provider", "status")
    search_fields = ("user__email", "provider_verification_id")
    readonly_fields = ("id", "created_at", "updated_at")


@admin.register(NotairePartner)
class NotairePartnerAdmin(admin.ModelAdmin):
    list_display = ("etude_name", "user", "department", "fcddv_registered", "is_active_partner")
    list_filter = ("fcddv_registered", "is_active_partner")
    search_fields = ("etude_name", "siret", "user__email")
    readonly_fields = ("id", "created_at", "updated_at")


@admin.register(MJPMOrganisation)
class MJPMOrganisationAdmin(admin.ModelAdmin):
    list_display = ("name", "primary_contact", "is_active", "created_at")
    list_filter = ("is_active",)
    search_fields = ("name", "siret", "primary_contact__email")
    readonly_fields = ("id", "created_at", "updated_at")


class VaultOwnershipInline(admin.TabularInline):
    model = VaultOwnership
    extra = 0
    readonly_fields = ("granted_at",)


@admin.register(Vault)
class VaultAdmin(admin.ModelAdmin):
    list_display = ("id", "vault_type", "owner", "notaire", "is_active", "sealed_at", "created_at")
    list_filter = ("vault_type", "is_active")
    search_fields = ("owner__email", "ward_name", "fcddv_reference")
    readonly_fields = ("id", "created_at", "updated_at")
    inlines = [VaultOwnershipInline]


@admin.register(VaultPurchase)
class VaultPurchaseAdmin(admin.ModelAdmin):
    list_display = ("vault", "amount_cents", "currency", "status", "purchased_at")
    list_filter = ("status", "currency")
    search_fields = ("vault__owner__email", "stripe_payment_intent_id")
    readonly_fields = ("id", "created_at")


@admin.register(PlenitudePurchase)
class PlenitudePurchaseAdmin(admin.ModelAdmin):
    list_display = ("vault", "notaire", "amount_cents", "payout_status", "purchased_at")
    list_filter = ("payout_status",)
    search_fields = ("vault__owner__email", "notaire__etude_name")
    readonly_fields = ("id", "created_at")


@admin.register(MaintenanceSubscription)
class MaintenanceSubscriptionAdmin(admin.ModelAdmin):
    list_display = ("vault", "plan", "status", "current_period_end")
    list_filter = ("plan", "status")
    search_fields = ("vault__owner__email", "stripe_subscription_id")
    readonly_fields = ("id", "created_at")


@admin.register(KitPurchase)
class KitPurchaseAdmin(admin.ModelAdmin):
    list_display = ("user", "purchased_at", "reserved_until", "redeemed_at", "redeemed_vault")
    list_filter = (("redeemed_at", admin.EmptyFieldListFilter),)
    search_fields = ("user__email", "stripe_session_id")
    readonly_fields = ("stripe_session_id", "purchased_at", "updated_at")


@admin.register(Document)
class DocumentAdmin(admin.ModelAdmin):
    list_display = ("name", "vault", "category", "size_bytes", "deleted_at", "created_at")
    list_filter = ("category",)
    search_fields = ("name", "vault__owner__email")
    readonly_fields = ("id", "created_at", "updated_at")


@admin.register(Beneficiary)
class BeneficiaryAdmin(admin.ModelAdmin):
    list_display = ("name", "vault", "beneficiary_type", "email")
    list_filter = ("beneficiary_type",)
    search_fields = ("name", "email", "vault__owner__email")
    readonly_fields = ("id", "created_at", "updated_at")


@admin.register(ConditionalPermission)
class ConditionalPermissionAdmin(admin.ModelAdmin):
    list_display = ("beneficiary", "condition_type", "created_at")
    list_filter = ("condition_type",)
    readonly_fields = ("id", "created_at")


@admin.register(ShareEscrow)
class ShareEscrowAdmin(admin.ModelAdmin):
    list_display = ("vault", "shard_holder", "delivered_at", "delivery_method")
    list_filter = ("shard_holder",)
    search_fields = ("vault__owner__email",)
    readonly_fields = ("id",)


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ("action", "vault", "actor", "created_at")
    list_filter = ("action",)
    search_fields = ("vault__owner__email", "actor__email")
    readonly_fields = ("id", "vault", "actor", "action", "metadata", "ip_address", "created_at")

    def has_add_permission(self, request: HttpRequest) -> bool:
        return False

    def has_change_permission(self, request: HttpRequest, obj=None) -> bool:
        return False

    def has_delete_permission(self, request: HttpRequest, obj=None) -> bool:
        return False


@admin.register(AuditAnchor)
class AuditAnchorAdmin(admin.ModelAdmin):
    list_display = (
        "merkle_root",
        "batch_size",
        "anchor_chain",
        "solana_tx_signature",
        "l2_tx_hash",
        "l2_chain",
        "created_at",
    )
    list_filter = ("anchor_chain", "l2_chain")
    search_fields = ("merkle_root", "solana_tx_signature", "l2_tx_hash")
    readonly_fields = (
        "id",
        "merkle_root",
        "batch_size",
        "solana_tx_signature",
        "solana_slot",
        "solana_cluster",
        "solana_anchored_at",
        "l2_tx_hash",
        "l2_contract_address",
        "l2_chain",
        "l2_sequence_number",
        "l2_anchored_at",
        "anchor_chain",
        "created_at",
        "updated_at",
    )

    def has_add_permission(self, request: HttpRequest) -> bool:
        return False

    def has_change_permission(self, request: HttpRequest, obj=None) -> bool:
        return False


@admin.register(SolanaEvent)
class SolanaEventAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "action",
        "sequence_number",
        "tx_signature_short",
        "cluster",
        "mock",
        "emitted_at",
    )
    list_filter = ("cluster", "mock", "action")
    search_fields = (
        "tx_signature",
        "vault_id_hash",
        "chain_hash",
    )
    readonly_fields = (
        "audit_log",
        "tx_signature",
        "vault_id_hash",
        "action",
        "chain_hash",
        "sequence_number",
        "slot",
        "cluster",
        "mock",
        "emitted_at",
    )

    def tx_signature_short(self, obj: SolanaEvent) -> str:
        return obj.tx_signature[:16] + "…"

    tx_signature_short.short_description = "Signature"  # type: ignore[attr-defined]

    def has_add_permission(self, request: HttpRequest) -> bool:
        return False

    def has_change_permission(self, request: HttpRequest, obj=None) -> bool:
        return False


@admin.register(MJPMMeasure)
class MJPMMeasureAdmin(admin.ModelAdmin):
    list_display = ("organisation", "mandate_type", "status", "closed_at", "closure_invoice_sent")
    list_filter = ("mandate_type", "status", "closure_invoice_sent")
    search_fields = ("organisation__name",)
    readonly_fields = ("id", "created_at", "updated_at")
