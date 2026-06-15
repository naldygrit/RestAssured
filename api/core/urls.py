from django.urls import path

from core.api_views import (
    BeneficiaryListView,
    CookieTokenObtainPairView,
    CookieTokenRefreshView,
    CurrentUserView,
    FeatureFlagsView,
    HealthView,
    LogoutView,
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
]
