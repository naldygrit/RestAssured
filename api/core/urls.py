from django.urls import path

from core.api_views import (
    BeneficiaryListView,
    CeremonyCompleteView,
    CeremonyResetView,
    ClientInviteAcceptView,
    ClientInviteListView,
    ClientInviteView,
    ClosureLettersView,
    CookieTokenObtainPairView,
    CookieTokenRefreshView,
    CurrentUserView,
    DeathDeclarationView,
    DocumentArchiveView,
    EmailVerifyResendView,
    EmailVerifyView,
    FeatureFlagsView,
    HealthView,
    KycSessionView,
    LogoutView,
    MaintenanceCheckoutView,
    MJPMDashboardView,
    MJPMRegisterView,
    MJPMSubscriptionCheckoutView,
    MJPMWardCloseView,
    MJPMWardCreateView,
    NotaireDashboardView,
    NotaireDirectoryView,
    NotaireRegisterView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    RecoveryCaseApproveView,
    RecoveryCaseView,
    RecoveryFeeView,
    RegisterView,
    ShardBCustodyView,
    ShardBReleaseView,
    ShardCConfirmCustodyView,
    ShardCCustodyView,
    StripeAccountView,
    StripeSessionView,
    StripeWebhookView,
    VaultAssignNotaireView,
    VaultCheckoutView,
    VaultCreateView,
)


urlpatterns = [
    path("health/", HealthView.as_view(), name="health"),
    # Auth
    path("auth/token/", CookieTokenObtainPairView.as_view(), name="token-obtain"),
    path("auth/token/refresh/", CookieTokenRefreshView.as_view(), name="token-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", CurrentUserView.as_view(), name="auth-me"),
    # Session 12 — Registration + email verification + password reset
    path("auth/register/", RegisterView.as_view(), name="auth-register"),
    path("auth/verify-email/", EmailVerifyView.as_view(), name="auth-verify-email"),
    path("auth/verify-email/resend/", EmailVerifyResendView.as_view(), name="auth-verify-email-resend"),
    path("auth/password-reset/", PasswordResetRequestView.as_view(), name="password-reset-request"),
    path("auth/password-reset/confirm/", PasswordResetConfirmView.as_view(), name="password-reset-confirm"),
    path("flags/", FeatureFlagsView.as_view(), name="feature-flags"),
    path("vaults/", VaultCreateView.as_view(), name="vault-create"),
    path("vaults/<uuid:vault_id>/beneficiaries/", BeneficiaryListView.as_view(), name="vault-beneficiaries"),
    # Session 9 — Shamir key ceremony
    path("vaults/<uuid:vault_id>/shards/B/", ShardBCustodyView.as_view(), name="shard-b-custody"),
    path("vaults/<uuid:vault_id>/shards/C/", ShardCCustodyView.as_view(), name="shard-c-custody"),
    path("vaults/<uuid:vault_id>/shards/B/release/", ShardBReleaseView.as_view(), name="shard-b-release"),
    # Session 12 — Key ceremony complete + KYC
    path("vaults/<uuid:vault_id>/ceremony/complete/", CeremonyCompleteView.as_view(), name="ceremony-complete"),
    path("vaults/<uuid:vault_id>/ceremony/reset/", CeremonyResetView.as_view(), name="ceremony-reset"),
    path("vaults/<uuid:vault_id>/kyc/session/", KycSessionView.as_view(), name="kyc-session"),
    # Session 13 — Closure letters (vault owner)
    path("vaults/<uuid:vault_id>/closure-letters/", ClosureLettersView.as_view(), name="vault-closure-letters"),
    # Session 14 — Arweave document archival
    path("vaults/<uuid:vault_id>/documents/<uuid:doc_id>/archive/", DocumentArchiveView.as_view(), name="document-archive"),
    # Session 10 — Notaire dashboard
    path("notaires/register/", NotaireRegisterView.as_view(), name="notaire-register"),
    path("notaires/stripe/account/", StripeAccountView.as_view(), name="notaire-stripe-account"),
    path("notaires/stripe/session/", StripeSessionView.as_view(), name="notaire-stripe-session"),
    path("notaires/stripe/webhook/", StripeWebhookView.as_view(), name="notaire-stripe-webhook"),
    path("notaires/vaults/<uuid:vault_id>/assign/", VaultAssignNotaireView.as_view(), name="notaire-vault-assign"),
    path("notaires/dashboard/", NotaireDashboardView.as_view(), name="notaire-dashboard"),
    # Notaire loop completion — notaire confirms out-of-band custody of Shard C
    path("notaires/vaults/<uuid:vault_id>/shards/C/confirm-custody/", ShardCConfirmCustodyView.as_view(), name="notaire-shard-c-confirm-custody"),
    # Session 13 — Death declaration (notaire only)
    path("notaires/vaults/<uuid:vault_id>/death-declaration/", DeathDeclarationView.as_view(), name="notaire-death-declaration"),
    # Session 18 — Recovery case + fee (notaire only)
    path("notaires/vaults/<uuid:vault_id>/recovery/", RecoveryCaseView.as_view(), name="notaire-recovery-case"),
    path("notaires/vaults/<uuid:vault_id>/recovery/approve/", RecoveryCaseApproveView.as_view(), name="notaire-recovery-case-approve"),
    path("notaires/vaults/<uuid:vault_id>/recovery/fee/", RecoveryFeeView.as_view(), name="notaire-recovery-fee"),
    # Session 11 — MJPM dashboard
    path("mjpm/register/", MJPMRegisterView.as_view(), name="mjpm-register"),
    path("mjpm/dashboard/", MJPMDashboardView.as_view(), name="mjpm-dashboard"),
    # MJPM recurring billing
    path("mjpm/subscription/checkout/", MJPMSubscriptionCheckoutView.as_view(), name="mjpm-subscription-checkout"),
    path("mjpm/wards/", MJPMWardCreateView.as_view(), name="mjpm-ward-create"),
    path("mjpm/wards/<uuid:measure_id>/close/", MJPMWardCloseView.as_view(), name="mjpm-ward-close"),
    # Session 19 — Notaire directory + client invite + vault checkout
    path("notaires/directory/", NotaireDirectoryView.as_view(), name="notaire-directory"),
    path("notaires/clients/invite/", ClientInviteView.as_view(), name="notaire-client-invite"),
    path("notaires/clients/invites/", ClientInviteListView.as_view(), name="notaire-client-invites"),
    path("invites/<str:token>/accept/", ClientInviteAcceptView.as_view(), name="client-invite-accept"),
    path("vaults/checkout/", VaultCheckoutView.as_view(), name="vault-checkout"),
    path("vaults/<uuid:vault_id>/maintenance/checkout/", MaintenanceCheckoutView.as_view(), name="vault-maintenance-checkout"),
]
