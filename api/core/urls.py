from django.urls import path

from core.api_views import (
    BeneficiaryListView,
    CookieTokenObtainPairView,
    CookieTokenRefreshView,
    CurrentUserView,
    FeatureFlagsView,
    HealthView,
    LogoutView,
    MJPMDashboardView,
    MJPMRegisterView,
    NotaireDashboardView,
    NotaireRegisterView,
    ShardBCustodyView,
    ShardBReleaseView,
    ShardCCustodyView,
    StripeAccountView,
    StripeSessionView,
    StripeWebhookView,
    VaultAssignNotaireView,
    VaultCreateView,
)


urlpatterns = [
    path("health/", HealthView.as_view(), name="health"),
    path("auth/token/", CookieTokenObtainPairView.as_view(), name="token-obtain"),
    path("auth/token/refresh/", CookieTokenRefreshView.as_view(), name="token-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", CurrentUserView.as_view(), name="auth-me"),
    path("flags/", FeatureFlagsView.as_view(), name="feature-flags"),
    path("vaults/", VaultCreateView.as_view(), name="vault-create"),
    path("vaults/<uuid:vault_id>/beneficiaries/", BeneficiaryListView.as_view(), name="vault-beneficiaries"),
    # Session 9 — Shamir key ceremony
    path("vaults/<uuid:vault_id>/shards/B/", ShardBCustodyView.as_view(), name="shard-b-custody"),
    path("vaults/<uuid:vault_id>/shards/C/", ShardCCustodyView.as_view(), name="shard-c-custody"),
    path("vaults/<uuid:vault_id>/shards/B/release/", ShardBReleaseView.as_view(), name="shard-b-release"),
    # Session 10 — Notaire dashboard
    path("notaires/register/", NotaireRegisterView.as_view(), name="notaire-register"),
    path("notaires/stripe/account/", StripeAccountView.as_view(), name="notaire-stripe-account"),
    path("notaires/stripe/session/", StripeSessionView.as_view(), name="notaire-stripe-session"),
    path("notaires/stripe/webhook/", StripeWebhookView.as_view(), name="notaire-stripe-webhook"),
    path("notaires/vaults/<uuid:vault_id>/assign/", VaultAssignNotaireView.as_view(), name="notaire-vault-assign"),
    path("notaires/dashboard/", NotaireDashboardView.as_view(), name="notaire-dashboard"),
    # Session 11 — MJPM dashboard
    path("mjpm/register/", MJPMRegisterView.as_view(), name="mjpm-register"),
    path("mjpm/dashboard/", MJPMDashboardView.as_view(), name="mjpm-dashboard"),
]
