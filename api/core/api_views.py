import base64
import hashlib
import json
import os
from pathlib import Path

import stripe

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.mail import send_mail
from django.db import IntegrityError, transaction
from django.http import Http404
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, BaseThrottle, UserRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from core.flags import FLAGS, get_flag
from core.models import AuditLog, ClientInvite, ClosureLetter, DeathDeclaration, Document, Identity, MaintenanceSubscription, MJPMMeasure, MJPMOrganisation, MJPMSubscription, NotairePartner, RecoveryCase, RecoveryFee, ShareEscrow, Vault, VaultOwnership
from core.services import shard_custody
from core.services.arweave import upload_document as _arweave_upload
from core.services.recovery import can_release_shard_c
from core.permissions import (
    IsFamilyUser,
    IsFamilyUserOnly,
    IsActiveNotaire,
    IsActiveMJPM,
    IsMJPMPractitioner,
    IsNotaire,
)
from core.serializers import (
    BeneficiaryCreateSerializer,
    BeneficiaryDetailSerializer,
    ClientInviteCreateSerializer,
    ClientInviteListSerializer,
    ClosureLetterCreateSerializer,
    ClosureLetterDetailSerializer,
    CustomTokenObtainPairSerializer,
    DeathDeclarationCreateSerializer,
    DeathDeclarationDetailSerializer,
    MaintenanceCheckoutSerializer,
    MeSerializer,
    MJPMDashboardMeasureSerializer,
    MJPMRegisterSerializer,
    MJPMWardCreateSerializer,
    NotaireDashboardVaultSerializer,
    NotaireDirectorySerializer,
    NotaireRegisterSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RecoveryCaseCreateSerializer,
    RecoveryCaseDetailSerializer,
    RecoveryFeeCreateSerializer,
    RegisterSerializer,
    ShardCustodySerializer,
    ShardCHashSerializer,
    VaultCheckoutSerializer,
    VaultCreateSerializer,
    VaultSummarySerializer,
)


# ---------------------------------------------------------------------------
# Session 25 — Shard-at-rest custody via KMS envelope encryption.
#
# The encrypt/decrypt primitives now live in core.services.shard_custody, which
# wraps each shard's DEK with a KEK held in OVHcloud KMS (dev fallback when
# OKMS_* env is unset). Encrypted blobs are stored on the local filesystem at
# SHARD_STORAGE_DIR — safe now because the wrapped DEK is useless without the KMS.
# These thin wrappers preserve the call sites + test patch points below.
# ---------------------------------------------------------------------------

def _encrypt_shard(shard_bytes: bytes) -> bytes:
    """Envelope-encrypt a shard via the KMS-backed custody service."""
    return shard_custody.encrypt_shard(shard_bytes)


def _decrypt_shard(blob: bytes) -> bytes:
    """Decrypt an envelope blob produced by _encrypt_shard."""
    return shard_custody.decrypt_shard(blob)


def _shard_path(shard_hash: str) -> Path:
    storage = Path(settings.SHARD_STORAGE_DIR)
    storage.mkdir(parents=True, exist_ok=True)
    return storage / f"{shard_hash}.enc"


def _store_shard(shard_hash: str, encrypted_blob: bytes) -> None:
    _shard_path(shard_hash).write_bytes(encrypted_blob)


def _load_shard(shard_hash: str) -> bytes | None:
    path = _shard_path(shard_hash)
    return path.read_bytes() if path.exists() else None


def _delete_shard(shard_hash: str) -> None:
    """Remove a stored shard blob (used by ceremony reset). No-op if absent —
    Shard C has no stored blob (hash-only), so this only clears Shard B."""
    path = _shard_path(shard_hash)
    if path.exists():
        path.unlink()


# ---------------------------------------------------------------------------
# Rate throttles — Session 9 key ceremony endpoints
# ---------------------------------------------------------------------------

class ShardCeremonyThrottle(UserRateThrottle):
    scope = "shard_ceremony"


class CeremonyCompleteThrottle(UserRateThrottle):
    scope = "ceremony_complete"


class ShardReleaseThrottle(UserRateThrottle):
    scope = "shard_release"


class ShardConfirmThrottle(UserRateThrottle):
    scope = "shard_confirm"


# ---------------------------------------------------------------------------
# Shared ownership helper — defence-in-depth
# ---------------------------------------------------------------------------

def get_owned_vault(request: Request, vault_id) -> Vault:
    """
    Defence-in-depth vault ownership check. Returns the vault if:
      1. The vault exists (ORM lookup — get_queryset equivalent)
      2. The requesting user has a VaultOwnership record (check_object_permissions equivalent)
    Raises Http404 in both failure cases — never 403 — to avoid leaking existence.
    """
    try:
        vault = Vault.objects.get(id=vault_id)
    except Vault.DoesNotExist:
        raise Http404
    if not VaultOwnership.objects.filter(vault=vault, user=request.user).exists():
        raise Http404
    return vault


def _get_client_ip(request: Request) -> str | None:
    """Return the client IP for audit logging, computed identically to the
    throttle key so the two never diverge. Delegates to DRF's BaseThrottle.
    get_ident, which honours settings.REST_FRAMEWORK["NUM_PROXIES"]: it takes the
    NUM_PROXIES-th address from the RIGHT of X-Forwarded-For (the hop the
    outermost trusted proxy observed). The previous split(",")[0] took the
    LEFTMOST — client-supplied and trivially spoofable."""
    return BaseThrottle().get_ident(request)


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


class LoginThrottle(AnonRateThrottle):
    scope = "auth_login"


class CookieTokenObtainPairView(TokenObtainPairView):
    """
    POST /api/v1/auth/token/
    Returns the access token in the body and sets the refresh token as an
    HttpOnly cookie. The refresh token is stripped from the body so it never
    reaches JS-readable storage.

    Throttled per trusted-hop IP (LoginThrottle) as a brute-force guard.
    """

    serializer_class = CustomTokenObtainPairSerializer
    throttle_classes = [LoginThrottle]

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


class VaultReadThrottle(UserRateThrottle):
    scope = "vault_read"


class VaultCreateView(APIView):
    """
    POST /api/v1/vaults/  — create a consumer vault (solo, a_deux, proche).
    GET  /api/v1/vaults/  — list the authenticated user's vault summaries
                            (consumer dashboard read-model, VaultSummary[]).

    Security:
    - IsAuthenticated: JWT required.
    - IsFamilyUser: only family_user role may use this endpoint.
    - POST: owner is always set from request.user; never read from the body.
    - GET: queryset is the ownership boundary — scoped to vaults the user owns or
      co-owns (ownerships__user=request.user). This is a LIST, so the queryset
      filter IS the enforcement (no per-object lookup → no check_object_permissions);
      a detail view would additionally need check_object_permissions + 404. Read is
      non-state-changing, so no AuditLog row is written. Throttled via vault_read.
    """

    permission_classes = [IsAuthenticated, IsFamilyUser]

    def get_throttles(self):
        if self.request.method == "GET":
            return [VaultReadThrottle()]
        return super().get_throttles()

    def get(self, request: Request) -> Response:
        profile = getattr(request.user, "profile", None)
        if profile is None or not profile.email_verified:
            return Response(
                {"detail": "Vérifiez votre adresse e-mail avant d'accéder à votre coffre."},
                status=status.HTTP_403_FORBIDDEN,
            )
        vaults = (
            Vault.objects.filter(ownerships__user=request.user, is_active=True)
            .select_related("notaire", "maintenance_subscription")
            .prefetch_related("documents", "beneficiaries", "share_escrows")
            .order_by("-created_at")
            .distinct()
        )
        return Response(VaultSummarySerializer(vaults, many=True).data)

    def post(self, request: Request) -> Response:
        profile = getattr(request.user, "profile", None)
        if profile is None or not profile.email_verified:
            return Response(
                {"detail": "Vérifiez votre adresse e-mail avant de créer un coffre."},
                status=status.HTTP_403_FORBIDDEN,
            )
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
    """

    permission_classes = [IsAuthenticated, IsFamilyUser]

    def get(self, request: Request, vault_id) -> Response:
        vault = get_owned_vault(request, vault_id)
        beneficiaries = vault.beneficiaries.prefetch_related("permissions").all()
        return Response(BeneficiaryDetailSerializer(beneficiaries, many=True).data)

    def post(self, request: Request, vault_id) -> Response:
        vault = get_owned_vault(request, vault_id)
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


# ---------------------------------------------------------------------------
# Session 9 — Shamir shard endpoints
# ---------------------------------------------------------------------------

class ShardBCustodyView(APIView):
    """
    POST /api/v1/vaults/{vault_id}/shards/B/

    Accepts Shard B from the browser key ceremony. Verifies hash, encrypts the
    shard at rest (PLACEHOLDER: filesystem + SECRET_KEY derivation), records the
    SHA-256 hash in ShareEscrow.

    Security:
    - IsAuthenticated + IsFamilyUser: only the vault owner
    - get_owned_vault: ownership check → 404 for non-owners
    - ShardCeremonyThrottle: 5 POST/hour/user
    - AuditLog: SHARD_B_ESCROWED on every success
    - shard_hash is the only metadata logged — never the shard content
    """

    permission_classes = [IsAuthenticated, IsFamilyUser]
    throttle_classes = [ShardCeremonyThrottle]

    def post(self, request: Request, vault_id) -> Response:
        vault = get_owned_vault(request, vault_id)

        if ShareEscrow.objects.filter(
            vault=vault, shard_holder=ShareEscrow.ShardHolder.RESTASSURED
        ).exists():
            return Response(
                {"detail": "Shard B already escrowed for this vault."},
                status=status.HTTP_409_CONFLICT,
            )

        serializer = ShardCustodySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        shard_hash: str = serializer.validated_data["shard_hash"]
        shard_bytes: bytes = serializer.validated_data["_shard_bytes"]

        encrypted = _encrypt_shard(shard_bytes)
        _store_shard(shard_hash, encrypted)

        from django.db import transaction
        with transaction.atomic():
            ShareEscrow.objects.create(
                vault=vault,
                shard_holder=ShareEscrow.ShardHolder.RESTASSURED,
                shard_hash=shard_hash,
                delivered_at=timezone.now(),
                delivery_method="server_escrow_placeholder",
            )
            AuditLog.objects.create(
                vault=vault,
                actor=request.user,
                action=AuditLog.Action.SHARD_B_ESCROWED,
                metadata={"shard_hash": shard_hash},
                ip_address=_get_client_ip(request),
            )

        return Response(
            {"shard_hash": shard_hash, "status": "escrowed"},
            status=status.HTTP_201_CREATED,
        )


class ShardCCustodyView(APIView):
    """
    POST /api/v1/vaults/{vault_id}/shards/C/

    Records the HASH of Shard C only. Shard C is the notaire's shard (SPEC §3.4
    — "Notaire physical custody"). RestAssured MUST NOT receive or store the C
    bytes: holding a decryptable Shard B *and* Shard C would give RA a 2-of-3
    quorum and break the core guarantee ("neither party alone can access your
    documents"). The shard itself is delivered to the notaire out-of-band
    (QR/file hand-off — SPEC §3.4 Standard/Plénitude paths); only its SHA-256
    hash is escrowed here as an integrity anchor for post-mortem reconstruction.

    Security:
    - IsAuthenticated + IsFamilyUser: only the vault owner
    - get_owned_vault: ownership check → 404 for non-owners
    - ShardCeremonyThrottle: 5 POST/hour/user
    - The C bytes NEVER transit RA — only the hash is accepted/stored.
    """

    permission_classes = [IsAuthenticated, IsFamilyUser]
    throttle_classes = [ShardCeremonyThrottle]

    def post(self, request: Request, vault_id) -> Response:
        vault = get_owned_vault(request, vault_id)

        if ShareEscrow.objects.filter(
            vault=vault, shard_holder=ShareEscrow.ShardHolder.NOTAIRE
        ).exists():
            return Response(
                {"detail": "Shard C already recorded for this vault."},
                status=status.HTTP_409_CONFLICT,
            )

        serializer = ShardCHashSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        shard_hash: str = serializer.validated_data["shard_hash"]

        # NOTE: no _encrypt_shard / _store_shard here. RA persists the hash only;
        # the shard C bytes are held by the notaire, delivered out-of-band.
        from django.db import transaction
        with transaction.atomic():
            ShareEscrow.objects.create(
                vault=vault,
                shard_holder=ShareEscrow.ShardHolder.NOTAIRE,
                shard_hash=shard_hash,
                delivered_at=None,  # awaiting notaire custody confirmation
                delivery_method="notaire_out_of_band",
            )
            AuditLog.objects.create(
                vault=vault,
                actor=request.user,
                action=AuditLog.Action.SHARD_C_TRANSMITTED,
                metadata={"shard_hash": shard_hash, "delivery_method": "notaire_out_of_band"},
                ip_address=_get_client_ip(request),
            )

        return Response(
            {"shard_hash": shard_hash, "status": "notaire_out_of_band"},
            status=status.HTTP_201_CREATED,
        )


class ShardBReleaseView(APIView):
    """
    POST /api/v1/vaults/{vault_id}/shards/B/release/

    Releases Shard B to an authenticated notaire who is the assigned partner for
    this vault. Used in the post-mortem key reconstruction flow (Session 12).

    Security:
    - IsAuthenticated + IsNotaire: only notaire role
    - vault.notaire == request.user.notaire_profile: notaire must be assigned to this vault
    - Returns 404 for any failure — avoids leaking which vaults exist
    - ShardReleaseThrottle: 3 POST/hour/user
    - AuditLog: KEY_RECONSTRUCTED on every release
    """

    permission_classes = [IsAuthenticated, IsNotaire]
    throttle_classes = [ShardReleaseThrottle]

    def post(self, request: Request, vault_id) -> Response:
        try:
            vault = Vault.objects.get(id=vault_id)
        except Vault.DoesNotExist:
            raise Http404

        notaire_profile = getattr(request.user, "notaire_profile", None)
        if notaire_profile is None or vault.notaire_id != notaire_profile.pk:
            raise Http404

        # P0 release gate. Shard B + the notaire's Shard C reconstruct the 2-of-3
        # threshold, so releasing B to the notaire is permitted ONLY when both:
        #   1. the vault is FULLY_TRIGGERED — a death has been declared/confirmed
        #   2. can_release_shard_c(vault) — a paid RecoveryCase exists (PAID/RELEASED)
        # Without this, an assigned notaire could reconstruct a LIVE owner's vault
        # on demand. The assigned notaire may know the vault exists, so a blocked
        # release is 403 ("not releasable yet"), not 404. A single generic message
        # avoids leaking which precondition failed.
        # NOTE (council finding B3): RecoveryFee.paid is NOT sufficient for
        # production — acte de décès / dévolution verification layers on top in the
        # remediation pass. Wiring the existing gate here closes the bypass now.
        if (
            vault.trigger_state != Vault.TriggerState.FULLY_TRIGGERED
            or not can_release_shard_c(vault)
        ):
            return Response(
                {"detail": "Shard B is not releasable for this vault."},
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            escrow = ShareEscrow.objects.get(
                vault=vault, shard_holder=ShareEscrow.ShardHolder.RESTASSURED
            )
        except ShareEscrow.DoesNotExist:
            return Response(
                {"detail": "No escrowed Shard B for this vault."},
                status=status.HTTP_404_NOT_FOUND,
            )

        blob = _load_shard(escrow.shard_hash)
        if blob is None:
            return Response(
                {"detail": "Shard B not found in storage."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        try:
            shard_bytes = _decrypt_shard(blob)
        except Exception:  # noqa: BLE001 — KMS error, tampered/corrupt blob, etc.
            # Never leak the underlying exception (could reference key material/paths).
            return Response(
                {"detail": "Shard B could not be decrypted."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        # Integrity: the decrypted shard must hash to the escrowed shard_hash.
        # Guards against blob substitution / restore mishaps — GCM proves the blob
        # was produced under our KEK, not that it is THIS shard.
        if hashlib.sha256(shard_bytes).hexdigest() != escrow.shard_hash:
            return Response(
                {"detail": "Shard B integrity check failed."},
                status=status.HTTP_409_CONFLICT,
            )

        AuditLog.objects.create(
            vault=vault,
            actor=request.user,
            action=AuditLog.Action.KEY_RECONSTRUCTED,
            metadata={"released_by": str(request.user.id), "shard": "B"},
            ip_address=_get_client_ip(request),
        )

        return Response(
            {"shard_b64": base64.b64encode(shard_bytes).decode()},
            status=status.HTTP_200_OK,
        )


class ShardCConfirmCustodyView(APIView):
    """
    POST /api/v1/notaires/vaults/{vault_id}/shards/C/confirm-custody/

    Closes the notaire loop: the assigned notaire acknowledges out-of-band receipt
    of Shard C (QR/file hand-off — SPEC §3.4). This is crypto-ADJACENT — it flips
    the custody timestamp and writes an audit entry. It NEVER touches shard bytes,
    encryption, or reconstruction: only ShareEscrow.delivered_at is set.

    Security:
    - IsAuthenticated + IsActiveNotaire: notaire role AND is_active_partner=True.
      A deactivated partner must not be able to attest custody or 409-lock the
      owner's re-key (matches death-declaration / recovery-case gating).
    - vault.notaire == request.user.notaire_profile: assigned notaire only.
      Returns 404 for any failure — avoids leaking which vaults exist (mirrors
      ShardBReleaseView).
    - ShardConfirmThrottle: 30 POST/hour/user
    - IDEMPOTENT: a second confirm returns 200 without a duplicate audit log.
    """

    permission_classes = [IsAuthenticated, IsActiveNotaire]
    throttle_classes = [ShardConfirmThrottle]

    def post(self, request: Request, vault_id) -> Response:
        vault = _get_assigned_notaire_vault(request, vault_id)

        from django.db import transaction
        with transaction.atomic():
            try:
                escrow = (
                    ShareEscrow.objects.select_for_update()
                    .get(vault=vault, shard_holder=ShareEscrow.ShardHolder.NOTAIRE)
                )
            except ShareEscrow.DoesNotExist:
                raise Http404

            # Idempotent + race-safe: the row is locked for the duration of the
            # check-and-set, so a concurrent confirm blocks here and then observes
            # delivered_at set → 200 without a duplicate audit entry.
            if escrow.delivered_at is None:
                escrow.delivered_at = timezone.now()
                escrow.save(update_fields=["delivered_at"])
                AuditLog.objects.create(
                    vault=vault,
                    actor=request.user,
                    action=AuditLog.Action.SHARD_C_CUSTODY_CONFIRMED,
                    metadata={"confirmed_by": str(request.user.id), "shard": "C"},
                    ip_address=_get_client_ip(request),
                )

        return Response({"status": "custody_confirmed"}, status=status.HTTP_200_OK)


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


# ---------------------------------------------------------------------------
# Session 10 — Notaire registration throttle
# ---------------------------------------------------------------------------

class NotaireRegisterThrottle(UserRateThrottle):
    scope = "notaire_register"


class StripeSessionThrottle(UserRateThrottle):
    scope = "stripe_session"


# ---------------------------------------------------------------------------
# Session 10 — Stripe helpers (keys read at call time, never at module load)
# ---------------------------------------------------------------------------

def _stripe_secret_key() -> str:
    key = os.environ.get("STRIPE_SECRET_KEY", "")
    if not key:
        raise RuntimeError("STRIPE_SECRET_KEY environment variable is not set.")
    return key


def _stripe_webhook_secret() -> str:
    secret = os.environ.get("STRIPE_CONNECT_WEBHOOK_SECRET", "")
    if not secret:
        raise RuntimeError("STRIPE_CONNECT_WEBHOOK_SECRET environment variable is not set.")
    return secret


def _stripe_publishable_key() -> str:
    key = os.environ.get("STRIPE_PUBLISHABLE_KEY", "")
    if not key:
        raise RuntimeError("STRIPE_PUBLISHABLE_KEY environment variable is not set.")
    return key


def _stripe_price_mjpm_ward_fee() -> str:
    """
    Pre-created Stripe recurring Price (€2,50/mois, per_unit) for the MJPM
    ward fee. Required because adding a NEW item to an EXISTING subscription
    (POST /v1/subscription_items) needs a real price ID — unlike Checkout
    Session line items, it does not accept inline price_data.
    """
    price_id = os.environ.get("STRIPE_PRICE_MJPM_WARD_FEE", "")
    if not price_id:
        raise RuntimeError("STRIPE_PRICE_MJPM_WARD_FEE environment variable is not set.")
    return price_id


# ---------------------------------------------------------------------------
# Session 10 — Notaire registration
# ---------------------------------------------------------------------------

class NotaireRegisterView(APIView):
    """
    POST /api/v1/notaires/register/

    Creates a NotairePartner record for the authenticated user and sets
    UserProfile.role = 'notaire'. Returns notaire_id and is_active_partner.

    Security:
    - IsAuthenticated: JWT required.
    - NotaireRegisterThrottle: 10 POST/hour/user.
    - stripe_connect_account_id is NEVER returned.
    - AuditLog: NOTAIRE_REGISTERED on every success.
    """

    permission_classes = [IsAuthenticated]
    throttle_classes = [NotaireRegisterThrottle]

    def post(self, request: Request) -> Response:
        serializer = NotaireRegisterSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        notaire: NotairePartner = serializer.save()
        return Response(
            {"notaire_id": str(notaire.id), "is_active_partner": notaire.is_active_partner},
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------------------
# Session 10 — Stripe Connect account creation (Accounts v2)
# ---------------------------------------------------------------------------

class StripeAccountView(APIView):
    """
    POST /api/v1/notaires/stripe/account/

    Creates a Stripe Connect account with controller.dashboard.type = "none"
    (Accounts v2, embedded components only). Stores the account_id on
    NotairePartner. Returns only is_active_partner — never the account ID.

    Security:
    - IsAuthenticated + IsNotaire: notaire role only.
    - stripe_connect_account_id NEVER returned in any response.
    - Idempotent: returns 200 if account already created.
    """

    permission_classes = [IsAuthenticated, IsNotaire]

    def post(self, request: Request) -> Response:
        notaire: NotairePartner = request.user.notaire_profile

        if notaire.stripe_connect_account_id:
            return Response(
                {"is_active_partner": notaire.is_active_partner},
                status=status.HTTP_200_OK,
            )

        stripe.api_key = _stripe_secret_key()
        account = stripe.Account.create(
            controller={
                "dashboard": {"type": "none"},
                "fees": {"payer": "application"},
                "losses": {"payments": "application"},
                "requirement_collection": "stripe",
                "stripe_dashboard": {"type": "none"},
            },
            country="FR",
            email=request.user.email,
        )

        notaire.stripe_connect_account_id = account["id"]
        notaire.save(update_fields=["stripe_connect_account_id"])

        return Response(
            {"is_active_partner": notaire.is_active_partner},
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------------------
# Session 10 — Stripe AccountSession (client_secret for embedded components)
# ---------------------------------------------------------------------------

class StripeSessionView(APIView):
    """
    POST /api/v1/notaires/stripe/session/

    Creates a Stripe AccountSession and returns the client_secret to the
    browser. The browser passes this to loadConnectAndInitialize() in
    @stripe/connect-js. AccountSessions are single-use and short-lived;
    they are never stored.

    Security:
    - IsAuthenticated + IsNotaire: notaire role only.
    - StripeSessionThrottle: 20 POST/hour/user.
    - Returns client_secret only — no account ID or internal data.
    """

    permission_classes = [IsAuthenticated, IsNotaire]
    throttle_classes = [StripeSessionThrottle]

    def post(self, request: Request) -> Response:
        notaire: NotairePartner = request.user.notaire_profile

        if not notaire.stripe_connect_account_id:
            return Response(
                {"detail": "Stripe account not yet created. POST /api/v1/notaires/stripe/account/ first."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        stripe.api_key = _stripe_secret_key()
        session = stripe.AccountSession.create(
            account=notaire.stripe_connect_account_id,
            components={
                "account_onboarding": {"enabled": True},
            },
        )

        return Response({"client_secret": session["client_secret"]}, status=status.HTTP_200_OK)


# ---------------------------------------------------------------------------
# Session 10 — Stripe Connect webhook (v1.account.updated, platform scope)
# ---------------------------------------------------------------------------

class StripeWebhookView(APIView):
    """
    POST /api/v1/notaires/stripe/webhook/

    Receives Stripe Connect platform webhook events. Handles v1.account.updated
    to flip NotairePartner.is_active_partner = True when onboarding is complete.

    Decision (Opus, 2026-06-16): v1.account.updated on a Connect platform
    webhook (connect=True endpoint) is the correct event for connected account
    state changes. v2.core.account.updated fires for the platform's own account,
    not connected accounts.

    Completion signal: charges_enabled AND details_submitted AND
    requirements.currently_due == []. Handler is idempotent — the event fires
    many times during onboarding; we only flip True→False on deactivation too.

    Security:
    - No authentication (Stripe calls this endpoint directly).
    - stripe.Webhook.construct_event verifies HMAC-SHA256 signature before
      ANY processing. Returns 400 immediately if signature is invalid.
    - event.get('account') identifies the connected account; events without
      this field are platform-level and are silently ignored.
    """

    permission_classes = []
    authentication_classes = []

    def post(self, request: Request) -> Response:
        payload = request.body
        sig_header = request.META.get("HTTP_STRIPE_SIGNATURE", "")

        try:
            stripe.api_key = _stripe_secret_key()
            event = stripe.Webhook.construct_event(
                payload, sig_header, _stripe_webhook_secret()
            )
        except ValueError:
            return Response({"detail": "Invalid payload."}, status=status.HTTP_400_BAD_REQUEST)
        except stripe.error.SignatureVerificationError:
            return Response({"detail": "Invalid signature."}, status=status.HTTP_400_BAD_REQUEST)

        if event["type"] == "checkout.session.completed":
            return _route_checkout_completed(event, request)

        if event["type"] in ("customer.subscription.updated", "customer.subscription.deleted"):
            return _handle_mjpm_subscription_lifecycle_webhook(event, request)

        if event["type"] == "identity.verification_session.verified":
            return _handle_identity_verified(event, request)

        if event["type"] != "account.updated":
            return Response(status=status.HTTP_200_OK)

        connected_account_id = event.get("account")
        if not connected_account_id:
            return Response(status=status.HTTP_200_OK)

        account = event["data"]["object"]
        charges_enabled = account.get("charges_enabled", False)
        details_submitted = account.get("details_submitted", False)
        currently_due = account.get("requirements", {}).get("currently_due", [])
        should_be_active = charges_enabled and details_submitted and len(currently_due) == 0

        try:
            notaire = NotairePartner.objects.get(stripe_connect_account_id=connected_account_id)
        except NotairePartner.DoesNotExist:
            return Response(status=status.HTTP_200_OK)

        was_active = notaire.is_active_partner
        if should_be_active != was_active:
            notaire.is_active_partner = should_be_active
            notaire.save(update_fields=["is_active_partner"])

            if should_be_active:
                AuditLog.objects.create(
                    vault=None,
                    actor=notaire.user,
                    action=AuditLog.Action.STRIPE_ONBOARDING_COMPLETE,
                    metadata={"stripe_account": connected_account_id},
                    ip_address=_get_client_ip(request),
                )

        return Response(status=status.HTTP_200_OK)


# ---------------------------------------------------------------------------
# Session 10 — Vault assignment (notaire assigns themselves to a vault)
# ---------------------------------------------------------------------------

def _get_notaire_vault(vault_id) -> Vault:
    """
    ORM lookup for vault assignment. Returns the vault if it exists.
    Raises Http404 if not found — never 403 — to avoid leaking existence.
    """
    try:
        return Vault.objects.get(id=vault_id)
    except Vault.DoesNotExist:
        raise Http404


class VaultAssignNotaireView(APIView):
    """
    POST /api/v1/notaires/vaults/{vault_id}/assign/

    Assigns the authenticated notaire as the vault's notaire. The notaire
    must be is_active_partner=True (IsActiveNotaire permission). Returns 409
    if the vault already has a different notaire assigned.

    Security:
    - IsAuthenticated + IsActiveNotaire: must be active notaire.
    - ORM lookup → 404 for non-existent vaults (never 403).
    - 409 with structured error body if vault.notaire is already set.
    - AuditLog: NOTAIRE_ASSIGNED on every success.
    """

    permission_classes = [IsAuthenticated, IsActiveNotaire]

    def post(self, request: Request, vault_id) -> Response:
        vault = _get_notaire_vault(vault_id)
        notaire: NotairePartner = request.user.notaire_profile

        if vault.notaire_id is not None:
            return Response(
                {
                    "error": "vault_already_assigned",
                    "detail": "This vault already has an assigned notaire. Contact support to initiate a notaire transfer.",
                },
                status=status.HTTP_409_CONFLICT,
            )

        with transaction.atomic():
            vault.notaire = notaire
            vault.save(update_fields=["notaire"])
            AuditLog.objects.create(
                vault=vault,
                actor=request.user,
                action=AuditLog.Action.NOTAIRE_ASSIGNED,
                metadata={"notaire_id": str(notaire.id), "etude_name": notaire.etude_name},
                ip_address=_get_client_ip(request),
            )

        return Response(
            {"vault_id": str(vault.id), "vault_type": vault.vault_type, "notaire_id": str(notaire.id)},
            status=status.HTTP_200_OK,
        )


# ---------------------------------------------------------------------------
# Session 10 — Notaire dashboard data
# ---------------------------------------------------------------------------

class NotaireDashboardView(APIView):
    """
    GET /api/v1/notaires/dashboard/

    Returns the vault list for the authenticated notaire (vaults where
    Vault.notaire = current notaire). Includes per-vault family_complexity,
    document completeness_flag, and Shard C pending status.

    Security:
    - IsAuthenticated + IsNotaire: notaire role only.
    - Queryset scoped strictly to notaire.vaults — no cross-notaire leakage.
    """

    permission_classes = [IsAuthenticated, IsNotaire]

    def get(self, request: Request) -> Response:
        notaire: NotairePartner = request.user.notaire_profile
        vaults = (
            notaire.vaults
            .prefetch_related("beneficiaries", "documents", "share_escrows")
            .order_by("-created_at")
        )
        serializer = NotaireDashboardVaultSerializer(vaults, many=True)
        return Response(
            {
                "notaire_id": str(notaire.id),
                "is_active_partner": notaire.is_active_partner,
                "vaults": serializer.data,
            }
        )


# ---------------------------------------------------------------------------
# Session 11 — MJPM dashboard
# ---------------------------------------------------------------------------

class MJPMRegisterThrottle(UserRateThrottle):
    scope = "mjpm_register"


class MJPMRegisterView(APIView):
    """
    POST /api/v1/mjpm/register/

    Creates an MJPMOrganisation for the authenticated user, sets their role to
    MJPM_PRACTITIONER, and emits an MJPM_REGISTERED audit log. Registration sets
    is_active=False — an admin activates the organisation before the dashboard
    shows live ward data.

    Security:
    - IsAuthenticated: must be logged in.
    - Throttled: 10/hour per user to prevent registration spam.
    - Idempotent-safe: duplicate registration returns 400.
    """

    permission_classes = [IsAuthenticated]
    throttle_classes = [MJPMRegisterThrottle]

    def post(self, request: Request) -> Response:
        serializer = MJPMRegisterSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        org: MJPMOrganisation = serializer.save()
        return Response(
            {"org_id": str(org.id), "org_name": org.name, "is_active": org.is_active},
            status=status.HTTP_201_CREATED,
        )


class MJPMDashboardView(APIView):
    """
    GET /api/v1/mjpm/dashboard/

    Returns the MJPM organisation info and all ward measures for the
    authenticated MJPM practitioner.

    Security:
    - IsAuthenticated + IsMJPMPractitioner: role gate only (not is_active).
      Dashboard shows is_active_org=False to prompt the user to await admin
      activation — analogous to the notaire dashboard showing Stripe onboarding.
    - Queryset scoped to user.mjpm_organisation — no cross-org leakage.
    """

    permission_classes = [IsAuthenticated, IsMJPMPractitioner]

    def get(self, request: Request) -> Response:
        org: MJPMOrganisation = request.user.mjpm_organisation
        measures = (
            org.measures
            .select_related("vault", "vault__owner")
            .order_by("-created_at")
        )
        active_count = measures.filter(status=MJPMMeasure.MeasureStatus.ACTIVE).count()
        serializer = MJPMDashboardMeasureSerializer(measures, many=True)
        return Response(
            {
                "org_id": str(org.id),
                "org_name": org.name,
                "is_active_org": org.is_active,
                "total_active_wards": active_count,
                "measures": serializer.data,
            }
        )


def _sync_mjpm_ward_fee(org: MJPMOrganisation) -> None:
    """
    Recomputes org's active_ward_count and syncs the Stripe ward-fee
    subscription item to match. Stripe subscription items cannot have
    quantity=0, so when the count reaches 0 the item is deleted (not set to
    quantity=0); when it rises from 0, the item is created fresh at the new
    count. No-op if the org has no MJPMSubscription yet (registered but
    checkout never completed) — nothing to sync against.

    MUST be called from inside a `transaction.atomic()` block (both callers,
    MJPMWardCreateView and MJPMWardCloseView, already wrap their ward
    create/close in one). select_for_update() on the subscription row
    serializes concurrent ward add/close calls for the same org — without
    it, two concurrent requests could both read active_ward_count==0 and
    both create a separate Stripe ward-fee item, silently double-billing.
    The Stripe API call itself still isn't transactional with the DB write
    (a mid-call crash can't be rolled back on Stripe's side) — that residual
    risk is accepted here, matching every other Stripe integration in this
    file (none of which implement saga/outbox durability either).
    """
    try:
        sub = MJPMSubscription.objects.select_for_update().get(organisation=org)
    except MJPMSubscription.DoesNotExist:
        return

    count = org.measures.filter(status=MJPMMeasure.MeasureStatus.ACTIVE).count()
    stripe.api_key = _stripe_secret_key()

    if count == 0:
        if sub.ward_fee_stripe_item_id:
            stripe.SubscriptionItem.delete(sub.ward_fee_stripe_item_id)
            sub.ward_fee_stripe_item_id = ""
    elif sub.ward_fee_stripe_item_id:
        stripe.SubscriptionItem.modify(sub.ward_fee_stripe_item_id, quantity=count)
    else:
        item = stripe.SubscriptionItem.create(
            subscription=sub.stripe_subscription_id,
            price=_stripe_price_mjpm_ward_fee(),
            quantity=count,
        )
        sub.ward_fee_stripe_item_id = item["id"]

    sub.active_ward_count = count
    sub.save(update_fields=["active_ward_count", "ward_fee_stripe_item_id", "updated_at"])


class MJPMSubscriptionCheckoutView(APIView):
    """
    POST /api/v1/mjpm/subscription/checkout/

    Creates a Stripe Checkout session (mode=subscription) for the MJPM
    organisation's recurring billing: €25/mois flat org-access fee. The
    per-ward €2,50/mois line item is added later, when the first ward is
    registered (see MJPMWardCreateView / _sync_mjpm_ward_fee) — Stripe
    subscription item quantity cannot be 0, so the ward-fee item does not
    exist while active_ward_count is 0.

    Permission: IsAuthenticated + IsMJPMPractitioner.
    400 if the organisation already has an ACTIVE MJPMSubscription.
    """

    permission_classes = [IsAuthenticated, IsMJPMPractitioner]

    def post(self, request: Request) -> Response:
        org: MJPMOrganisation = request.user.mjpm_organisation

        try:
            existing = org.subscription
            if existing.status == MJPMSubscription.Status.ACTIVE:
                return Response(
                    {"detail": "Cette organisation a déjà un abonnement actif."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        except MJPMSubscription.DoesNotExist:
            pass

        frontend_url = getattr(settings, "FRONTEND_URL", "https://app.restassured.fr")
        stripe.api_key = _stripe_secret_key()
        checkout_session = stripe.checkout.Session.create(
            mode="subscription",
            customer_email=request.user.email,
            line_items=[
                {
                    "price_data": {
                        "currency": "eur",
                        "unit_amount": 2500,
                        "recurring": {"interval": "month"},
                        "product_data": {"name": "Accès mandataire RestAssured (€25/mois)"},
                    },
                    "quantity": 1,
                }
            ],
            metadata={
                "org_id": str(org.id),
                "subscription_type": "mjpm_org",
            },
            success_url=f"{frontend_url}/mjpm/success?session_id={{CHECKOUT_SESSION_ID}}",
            cancel_url=f"{frontend_url}/mjpm/checkout",
        )
        return Response({"checkout_url": checkout_session["url"]})


class MJPMWardCreateView(APIView):
    """
    POST /api/v1/mjpm/wards/

    Creates a Guardian vault (vault_type=MJPM) + the linked MJPMMeasure for
    a new ward, then syncs the org's Stripe ward-fee subscription item
    (creates it at quantity=1 if this is the organisation's first active
    ward, otherwise increments the existing item's quantity).

    Body: {"ward_name": str, "mandate_type": one of MJPMMeasure.MandateType}
    Security: IsAuthenticated + IsActiveMJPM (ward-mutation gate — requires
    organisation.is_active, not just the practitioner role).
    """

    permission_classes = [IsAuthenticated, IsActiveMJPM]

    def post(self, request: Request) -> Response:
        org: MJPMOrganisation = request.user.mjpm_organisation
        serializer = MJPMWardCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            vault = Vault.objects.create(
                vault_type=Vault.VaultType.MJPM,
                owner=request.user,
                ward_name=serializer.validated_data["ward_name"],
                mjpm_organisation=org,
            )
            measure = MJPMMeasure.objects.create(
                organisation=org,
                vault=vault,
                mandate_type=serializer.validated_data["mandate_type"],
            )
            AuditLog.objects.create(
                vault=vault,
                actor=request.user,
                action=AuditLog.Action.MJPM_WARD_ADDED,
                metadata={"measure_id": str(measure.id), "mandate_type": measure.mandate_type},
                ip_address=_get_client_ip(request),
            )
            _sync_mjpm_ward_fee(org)

        return Response(
            {"measure_id": str(measure.id), "vault_id": str(vault.id)},
            status=status.HTTP_201_CREATED,
        )


class MJPMWardCloseView(APIView):
    """
    POST /api/v1/mjpm/wards/{measure_id}/close/

    Transitions an MJPMMeasure from ACTIVE to one of the CLOSED_* statuses
    and syncs the org's Stripe ward-fee quantity down (or deletes the item
    entirely if this was the organisation's last active ward).

    Body: {"reason": "death" | "recovery" | "other"}
    404 (never 403) for measures belonging to another organisation.
    Security: IsAuthenticated + IsActiveMJPM.
    """

    permission_classes = [IsAuthenticated, IsActiveMJPM]

    REASON_TO_STATUS = {
        "death": MJPMMeasure.MeasureStatus.CLOSED_DEATH,
        "recovery": MJPMMeasure.MeasureStatus.CLOSED_RECOVERY,
        "other": MJPMMeasure.MeasureStatus.CLOSED_OTHER,
    }

    def post(self, request: Request, measure_id) -> Response:
        org: MJPMOrganisation = request.user.mjpm_organisation
        try:
            measure = MJPMMeasure.objects.get(id=measure_id, organisation=org)
        except (MJPMMeasure.DoesNotExist, ValueError):
            raise Http404

        if measure.status != MJPMMeasure.MeasureStatus.ACTIVE:
            return Response(
                {"detail": "Cette mesure n'est pas active."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reason = request.data.get("reason", "")
        new_status = self.REASON_TO_STATUS.get(reason)
        if new_status is None:
            return Response(
                {"detail": "reason doit être 'death', 'recovery' ou 'other'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            measure.status = new_status
            measure.closed_at = timezone.now()
            measure.save(update_fields=["status", "closed_at", "updated_at"])
            AuditLog.objects.create(
                vault=measure.vault,
                actor=request.user,
                action=AuditLog.Action.MJPM_WARD_CLOSED,
                metadata={"measure_id": str(measure.id), "reason": reason},
                ip_address=_get_client_ip(request),
            )
            _sync_mjpm_ward_fee(org)

        return Response({"measure_id": str(measure.id), "status": measure.status})


# ---------------------------------------------------------------------------
# Session 12 — Registration, email verification, password reset, KYC, ceremony
# ---------------------------------------------------------------------------

class AuthRegisterThrottle(UserRateThrottle):
    scope = "auth_register"


class PasswordResetThrottle(UserRateThrottle):
    scope = "password_reset"


class KycSessionThrottle(UserRateThrottle):
    scope = "kyc_session"


class RegisterView(APIView):
    """
    POST /api/v1/auth/register/

    Creates a User + UserProfile(role=family_user, email_verified=False) and
    sends a Resend verification email. Returns 201 with {user_id}.

    Security:
    - No authentication (public endpoint).
    - AuthRegisterThrottle: 10 POST/hour per IP.
    - Password validated via Django AUTH_PASSWORD_VALIDATORS.
    - Email uniqueness checked in serializer.
    """

    permission_classes = []
    authentication_classes = []
    throttle_classes = [AuthRegisterThrottle]

    def post(self, request: Request) -> Response:
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response({"user_id": user.id}, status=status.HTTP_201_CREATED)


class EmailVerifyView(APIView):
    """
    GET /api/v1/auth/verify-email/?token=<signed>

    Verifies the TimestampSigner token (salt='email-verification', 24 h max_age),
    sets email_verified=True, and emits EMAIL_VERIFIED audit log. Idempotent.
    Returns 200 JSON so the frontend SPA can handle the redirect.
    """

    permission_classes = []
    authentication_classes = []

    def get(self, request: Request) -> Response:
        from django.core import signing  # noqa: PLC0415

        token = request.query_params.get("token", "")
        signer = signing.TimestampSigner(salt="email-verification")
        try:
            user_pk = signer.unsign(token, max_age=86400)
        except signing.SignatureExpired:
            return Response({"detail": "Lien expiré."}, status=status.HTTP_400_BAD_REQUEST)
        except signing.BadSignature:
            return Response({"detail": "Lien invalide."}, status=status.HTTP_400_BAD_REQUEST)

        from django.contrib.auth import get_user_model  # noqa: PLC0415
        User = get_user_model()
        try:
            user = User.objects.select_related("profile").get(pk=user_pk)
        except User.DoesNotExist:
            return Response({"detail": "Lien invalide."}, status=status.HTTP_400_BAD_REQUEST)

        profile = getattr(user, "profile", None)
        if profile is not None and not profile.email_verified:
            profile.email_verified = True
            profile.save(update_fields=["email_verified"])
            AuditLog.objects.create(
                vault=None,
                actor=user,
                action=AuditLog.Action.EMAIL_VERIFIED,
                metadata={},
                ip_address=_get_client_ip(request),
            )

        return Response({"email_verified": True})


class EmailVerifyResendView(APIView):
    """
    POST /api/v1/auth/verify-email/resend/

    Re-sends the verification email for the authenticated user if not yet verified.
    Throttled via auth_register scope (shared with registration).
    """

    permission_classes = [IsAuthenticated]
    throttle_classes = [AuthRegisterThrottle]

    def post(self, request: Request) -> Response:
        from django.core import signing  # noqa: PLC0415
        from core.serializers import _send_email  # noqa: PLC0415

        user = request.user
        profile = getattr(user, "profile", None)
        if profile is not None and profile.email_verified:
            return Response({"detail": "E-mail déjà vérifié."}, status=status.HTTP_200_OK)

        signer = signing.TimestampSigner(salt="email-verification")
        token = signer.sign(str(user.pk))
        app_url = getattr(settings, "APP_URL", "http://localhost:3001")
        verify_url = f"{app_url}/verify-email?token={token}"

        _send_email(
            to=user.email,
            subject="Vérifiez votre adresse e-mail — RestAssured",
            html=(
                f"<p>Cliquez sur le lien ci-dessous pour activer votre compte (valable 24 h) :</p>"
                f"<p><a href='{verify_url}'>{verify_url}</a></p>"
            ),
        )
        return Response({"detail": "E-mail de vérification renvoyé."}, status=status.HTTP_200_OK)


class PasswordResetRequestView(APIView):
    """
    POST /api/v1/auth/password-reset/

    Sends a signed reset link. Always returns 200 regardless of whether the
    email exists — prevents user enumeration.

    Security:
    - No authentication (public endpoint).
    - PasswordResetThrottle: 5 POST/hour per IP.
    - AuditLog: PASSWORD_RESET_REQUESTED (only if email matched).
    """

    permission_classes = []
    authentication_classes = []
    throttle_classes = [PasswordResetThrottle]

    def post(self, request: Request) -> Response:
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            {"detail": "Si cet e-mail est enregistré, un lien de réinitialisation a été envoyé."},
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    """
    POST /api/v1/auth/password-reset/confirm/

    Validates the signed token (1 h) and sets the new password.

    Security:
    - No authentication (public endpoint).
    - PasswordResetThrottle: 5 POST/hour per IP (same scope, re-used).
    - AuditLog: PASSWORD_RESET_COMPLETED on every success.
    """

    permission_classes = []
    authentication_classes = []
    throttle_classes = [PasswordResetThrottle]

    def post(self, request: Request) -> Response:
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"detail": "Mot de passe réinitialisé."}, status=status.HTTP_200_OK)


class CeremonyCompleteView(APIView):
    """
    POST /api/v1/vaults/{vault_id}/ceremony/complete/

    Called by the browser after runKeyCeremony() succeeds and both shards B and C
    are escrowed. The server verifies both escrows exist, then emits
    MEK_GENERATED + SHARD_A_STORED as server-implied attestation events.

    The browser-side MEK split cannot be independently verified; these events
    assert only that the ceremony API calls completed successfully. They are
    idempotent — a duplicate call returns 200 without duplicate log entries.

    Security:
    - IsAuthenticated + IsFamilyUser: vault owner only.
    - get_owned_vault: 404 for non-owners.
    - CeremonyCompleteThrottle: own scope (20/hour), not shared with
      shard_ceremony — this call is idempotent verify-and-attest, never
      shard storage, so it doesn't need shard_ceremony's tighter budget.
      Sharing it left no room for the frontend's own retry-on-failure loop.
    """

    permission_classes = [IsAuthenticated, IsFamilyUser]
    throttle_classes = [CeremonyCompleteThrottle]

    def post(self, request: Request, vault_id) -> Response:
        vault = get_owned_vault(request, vault_id)

        with transaction.atomic():
            # Lock the vault's escrow rows for the whole check-and-attest. This
            # serializes ceremony/complete against (a) a second concurrent
            # complete and (b) a concurrent ceremony/reset — which also takes
            # select_for_update on these rows — so the idempotency decision and
            # the attestation write cannot interleave.
            escrows = list(ShareEscrow.objects.select_for_update().filter(vault=vault))
            holders = {e.shard_holder for e in escrows}
            has_b = ShareEscrow.ShardHolder.RESTASSURED in holders
            has_c = ShareEscrow.ShardHolder.NOTAIRE in holders
            if not (has_b and has_c):
                return Response(
                    {"detail": "Shards B et C doivent être escrowés avant la fin de la cérémonie."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Idempotency keyed on ceremony *generation*, resolved by ORDERING
            # rather than counting: the current generation is already attested iff
            # a MEK_GENERATED exists *after* the most recent CEREMONY_RESET (or
            # ever, if there has been no reset). Counting (mek > reset) breaks when
            # a reset precedes any completion — escrows are created by independent
            # store endpoints, so a vault can be reset before ceremony/complete is
            # ever called, permanently offsetting the counter.
            last_reset_at = (
                AuditLog.objects.filter(
                    vault=vault, action=AuditLog.Action.CEREMONY_RESET
                )
                .order_by("-created_at")
                .values_list("created_at", flat=True)
                .first()
            )
            mek_qs = AuditLog.objects.filter(
                vault=vault, action=AuditLog.Action.MEK_GENERATED
            )
            if last_reset_at is not None:
                mek_qs = mek_qs.filter(created_at__gt=last_reset_at)
            if mek_qs.exists():
                return Response({"status": "already_complete"}, status=status.HTTP_200_OK)

            AuditLog.objects.create(
                vault=vault,
                actor=request.user,
                action=AuditLog.Action.MEK_GENERATED,
                metadata={"implied_by": "ceremony_complete"},
                ip_address=_get_client_ip(request),
            )
            AuditLog.objects.create(
                vault=vault,
                actor=request.user,
                action=AuditLog.Action.SHARD_A_STORED,
                metadata={"implied_by": "ceremony_complete"},
                ip_address=_get_client_ip(request),
            )

        return Response({"status": "complete"}, status=status.HTTP_200_OK)


class CeremonyResetView(APIView):
    """
    POST /api/v1/vaults/{vault_id}/ceremony/reset/

    Recovery for an abandoned Shard C hand-off (review finding #4). If the notaire
    never took custody of Shard C (delivered_at is null) AND the vault has no
    documents, delete the B + C escrows so the owner can re-run the key ceremony
    from scratch — a fresh MEK + fresh A/B/C. This is the re-sharing recovery
    pattern (invalidate old shares, mint new): because the vault is empty, no
    secret is ever reconstructed and no party ever holds a 2-of-3 quorum.

    Refuses (409) if C custody is already confirmed, or the vault has content
    (re-keying encrypted content would require re-encryption — not supported here).
    Audit is append-only: the reset is recorded, prior events are preserved.

    Security:
    - IsAuthenticated + IsFamilyUser: vault owner only (get_owned_vault → 404).
    - ShardCeremonyThrottle: 5/hour/user.
    """

    permission_classes = [IsAuthenticated, IsFamilyUser]
    throttle_classes = [ShardCeremonyThrottle]

    def post(self, request: Request, vault_id) -> Response:
        vault = get_owned_vault(request, vault_id)

        with transaction.atomic():
            escrows = list(ShareEscrow.objects.select_for_update().filter(vault=vault))

            # Empty-vault guard re-checked *inside* the locking transaction: a
            # document uploaded between an outside-the-lock check and the escrow
            # deletion would be encrypted under the old MEK and orphaned by the
            # re-key. Re-keying content is not supported here — refuse (409).
            if vault.documents.exists():
                return Response(
                    {"detail": "Réinitialisation impossible : le coffre contient déjà des documents."},
                    status=status.HTTP_409_CONFLICT,
                )

            c_escrow = next(
                (e for e in escrows if e.shard_holder == ShareEscrow.ShardHolder.NOTAIRE),
                None,
            )
            if c_escrow is not None and c_escrow.delivered_at is not None:
                return Response(
                    {"detail": "Réinitialisation impossible : la clé du notaire a déjà été remise."},
                    status=status.HTTP_409_CONFLICT,
                )

            # No escrows → nothing to reset. Don't pollute the append-only trail
            # with a CEREMONY_RESET that reset nothing (would also desync the
            # generation counter CeremonyCompleteView relies on).
            if not escrows:
                return Response({"status": "nothing_to_reset"}, status=status.HTTP_200_OK)

            for e in escrows:
                _delete_shard(e.shard_hash)  # clears the Shard B blob; C is hash-only
                e.delete()
            AuditLog.objects.create(
                vault=vault,
                actor=request.user,
                action=AuditLog.Action.CEREMONY_RESET,
                metadata={"reset_by": str(request.user.id)},
                ip_address=_get_client_ip(request),
            )

        return Response({"status": "reset"}, status=status.HTTP_200_OK)


class KycSessionView(APIView):
    """
    POST /api/v1/vaults/{vault_id}/kyc/session/

    Creates a Stripe Identity VerificationSession for the vault owner and
    returns the client_secret for the stripe.verifyIdentity() browser call.

    The VerificationSession ID is stored as a SHA-256 hash in AuditLog metadata.
    No PII from Stripe is stored in the RestAssured database — only the hash.

    Security:
    - IsAuthenticated + IsFamilyUser: vault owner only.
    - get_owned_vault: 404 for non-owners.
    - KycSessionThrottle: 10 POST/hour/user.
    - AuditLog: KYC_INITIATED with hashed session_id only.
    - STRIPE_SECRET_KEY read at call time; never at module load.
    """

    permission_classes = [IsAuthenticated, IsFamilyUser]
    throttle_classes = [KycSessionThrottle]

    def post(self, request: Request, vault_id) -> Response:
        vault = get_owned_vault(request, vault_id)
        stripe.api_key = _stripe_secret_key()

        session = stripe.identity.VerificationSession.create(
            type="document",
            metadata={"vault_id": str(vault.id)},
            options={"document": {"require_matching_selfie": True}},
        )

        session_id_hash = hashlib.sha256(session["id"].encode()).hexdigest()
        AuditLog.objects.create(
            vault=vault,
            actor=request.user,
            action=AuditLog.Action.KYC_INITIATED,
            metadata={"session_id_hash": session_id_hash},
            ip_address=_get_client_ip(request),
        )

        return Response(
            {"client_secret": session["client_secret"]},
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------------------
# Session 13 — Death Declaration throttle
# ---------------------------------------------------------------------------


class DeathDeclarationThrottle(UserRateThrottle):
    """3 per hour — most sensitive action in the system."""
    scope = "death_declaration"


# ---------------------------------------------------------------------------
# Session 13 — Helper: get vault scoped to the requesting notaire
# Defence-in-depth: ORM filter + explicit check, 404 always (never 403).
# ---------------------------------------------------------------------------


def _get_assigned_notaire_vault(request: Request, vault_id) -> Vault:
    """
    Returns the vault if:
      1. The vault exists.
      2. The requesting user is an active notaire.
      3. The notaire is assigned to this vault (vault.notaire == notaire).
    Raises Http404 in all failure cases — never 403.
    """
    try:
        vault = Vault.objects.get(id=vault_id)
    except Vault.DoesNotExist:
        raise Http404
    try:
        notaire = request.user.notaire_profile
    except Exception:
        raise Http404
    if vault.notaire_id != notaire.id:
        raise Http404
    return vault


# ---------------------------------------------------------------------------
# Session 13 — Death Declaration endpoint
# POST/GET /api/v1/notaires/vaults/{id}/death-declaration/
# ---------------------------------------------------------------------------


class DeathDeclarationView(APIView):
    """
    POST — notaire declares a vault owner's death.
          Rate-limited: 3/hour (DeathDeclarationThrottle).
          Idempotent: returns 409 if declaration already exists for this vault.
          Transitions Vault.trigger_state:
            Solo / Proche / MJPM:  LIVE → FULLY_TRIGGERED
            À deux 1st death: LIVE → HALF_TRIGGERED
            À deux 2nd death: HALF_TRIGGERED → FULLY_TRIGGERED

    GET  — returns the current declaration status.
    """

    permission_classes = [IsActiveNotaire]
    throttle_classes = [DeathDeclarationThrottle]

    def get(self, request: Request, vault_id) -> Response:
        vault = _get_assigned_notaire_vault(request, vault_id)
        decls = DeathDeclaration.objects.filter(vault=vault)
        if not decls.exists():
            return Response(
                {"detail": "Aucune déclaration de décès pour ce coffre."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(DeathDeclarationDetailSerializer(decls, many=True).data)

    def post(self, request: Request, vault_id) -> Response:
        vault = _get_assigned_notaire_vault(request, vault_id)

        # Idempotency — one declaration per notaire per vault (unique_together: vault + declared_by)
        existing = DeathDeclaration.objects.filter(vault=vault, declared_by=request.user).first()
        if existing:
            return Response(
                {
                    "code": "DECLARATION_ALREADY_EXISTS",
                    "detail": "Une déclaration de décès existe déjà pour ce coffre.",
                    "declaration": DeathDeclarationDetailSerializer(existing).data,
                },
                status=status.HTTP_409_CONFLICT,
            )

        serializer = DeathDeclarationCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        with transaction.atomic():
            decl = DeathDeclaration.objects.create(
                vault=vault,
                declared_by=request.user,
                acte_de_deces_hash=data["acte_de_deces_hash"],
                date_of_death=data["date_of_death"],
            )
            AuditLog.objects.create(
                vault=vault,
                actor=request.user,
                action=AuditLog.Action.DEATH_DECLARED,
                metadata={
                    "declaration_id": str(decl.id),
                    "date_of_death": str(data["date_of_death"]),
                },
                ip_address=_get_client_ip(request),
            )

            # --- TriggerState transition ---
            prev_state = vault.trigger_state
            if vault.vault_type == Vault.VaultType.A_DEUX:
                # À deux: first death → HALF_TRIGGERED; second → FULLY_TRIGGERED
                if vault.trigger_state == Vault.TriggerState.LIVE:
                    vault.trigger_state = Vault.TriggerState.HALF_TRIGGERED
                elif vault.trigger_state == Vault.TriggerState.HALF_TRIGGERED:
                    vault.trigger_state = Vault.TriggerState.FULLY_TRIGGERED
                # Already FULLY_TRIGGERED or CLOSED: no transition
            else:
                # Solo, Proche, MJPM, and any other type: skip HALF_TRIGGERED
                if vault.trigger_state == Vault.TriggerState.LIVE:
                    vault.trigger_state = Vault.TriggerState.FULLY_TRIGGERED

            if vault.trigger_state != prev_state:
                vault.save(update_fields=["trigger_state", "updated_at"])
                AuditLog.objects.create(
                    vault=vault,
                    actor=request.user,
                    action=AuditLog.Action.TRIGGER_STATE_CHANGED,
                    metadata={
                        "from": prev_state,
                        "to": vault.trigger_state,
                        "declaration_id": str(decl.id),
                    },
                    ip_address=_get_client_ip(request),
                )

        return Response(
            DeathDeclarationDetailSerializer(decl).data,
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------------------
# Session 13 — Closure Letters endpoint
# POST/GET /api/v1/vaults/{id}/closure-letters/
# ---------------------------------------------------------------------------


class ClosureLettersView(APIView):
    """
    POST — dispatch closure letters via La Poste LReL.
          Requires vault.trigger_state == FULLY_TRIGGERED.
          Body: [{"recipient_name": "...", "recipient_type": "bank"}, ...]
          Calls dispatch_lrel() for each letter (mock mode when key absent).

    GET  — list all closure letters for this vault.
    """

    permission_classes = [IsAuthenticated]

    def get(self, request: Request, vault_id) -> Response:
        vault = get_owned_vault(request, vault_id)
        letters = ClosureLetter.objects.filter(vault=vault)
        return Response(ClosureLetterDetailSerializer(letters, many=True).data)

    def post(self, request: Request, vault_id) -> Response:
        from core.services.laposte import dispatch_lrel

        vault = get_owned_vault(request, vault_id)

        if vault.trigger_state != Vault.TriggerState.FULLY_TRIGGERED:
            return Response(
                {
                    "code": "VAULT_NOT_TRIGGERED",
                    "detail": (
                        "Les lettres de clôture ne peuvent être envoyées que lorsque le "
                        "coffre est en état FULLY_TRIGGERED."
                    ),
                    "current_state": vault.trigger_state,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        recipients = request.data if isinstance(request.data, list) else [request.data]
        if not recipients:
            return Response(
                {"detail": "Fournissez au moins un destinataire."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = ClosureLetterCreateSerializer(data=recipients, many=True)
        serializer.is_valid(raise_exception=True)

        created_letters = []
        with transaction.atomic():
            for item in serializer.validated_data:
                letter = ClosureLetter.objects.create(
                    vault=vault,
                    recipient_name=item["recipient_name"],
                    recipient_type=item["recipient_type"],
                )
                created_letters.append(letter)

        # Dispatch outside the transaction so DB records exist before HTTP calls.
        # Pass the authenticated user as actor (fix #13) so the
        # CLOSURE_LETTER_DISPATCHED AuditLog records WHO authorized the dispatch.
        for letter in created_letters:
            dispatch_lrel(letter, actor=request.user)

        return Response(
            ClosureLetterDetailSerializer(created_letters, many=True).data,
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------------------
# Session 14 — Arweave document archival
# ---------------------------------------------------------------------------


class DocumentArchiveView(APIView):
    """
    POST /api/v1/vaults/{vault_id}/documents/{doc_id}/archive/

    Archives the encrypted document to Arweave via the chain sidecar.
    Requires vault ownership (404 not 403 for non-owners).

    Request body:
      { "encrypted_bytes_b64": "<base64-encoded encrypted bytes>" }

    Response:
      { "tx_id": "...", "gateway_url": "...", "content_hash": "..." }

    Security:
      - Only encrypted bytes go to Arweave — verified by checking content_hash
        (SHA-256 of received bytes) is computed here, not from client.
      - tx_id is public by design: Arweave is a public ledger; document is
        unreadable without the vault key.
      - Always 404 not 403 for ownership failures.
    """

    permission_classes = [IsAuthenticated]

    def post(self, request: Request, vault_id, doc_id) -> Response:
        vault = get_owned_vault(request, vault_id)

        try:
            doc = Document.objects.get(id=doc_id, vault=vault)
        except Document.DoesNotExist:
            raise Http404

        if doc.deleted_at is not None:
            return Response(
                {"detail": "Ce document a été supprimé."},
                status=status.HTTP_410_GONE,
            )

        if doc.arweave_tx_id:
            return Response(
                {"detail": "Ce document est déjà archivé.", "tx_id": doc.arweave_tx_id},
                status=status.HTTP_409_CONFLICT,
            )

        encrypted_bytes_b64 = request.data.get("encrypted_bytes_b64", "")
        if not encrypted_bytes_b64:
            return Response(
                {"detail": "encrypted_bytes_b64 requis."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            encrypted_bytes = base64.b64decode(encrypted_bytes_b64, validate=True)
        except Exception:
            return Response(
                {"detail": "encrypted_bytes_b64 doit être du Base64 valide."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Compute content_hash server-side — client cannot influence it
        content_hash = hashlib.sha256(encrypted_bytes).hexdigest()

        try:
            result = _arweave_upload(str(doc.id), encrypted_bytes)
        except RuntimeError as exc:
            return Response(
                {"detail": f"Échec de l'archivage Arweave: {exc}"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        tx_id = result["tx_id"]
        gateway_url = result["gateway_url"]

        with transaction.atomic():
            doc.arweave_tx_id = tx_id
            doc.content_hash = content_hash
            doc.save(update_fields=["arweave_tx_id", "content_hash", "updated_at"])
            AuditLog.objects.create(
                vault=vault,
                actor=request.user,
                action=AuditLog.Action.DOCUMENT_ARCHIVED,
                metadata={
                    "document_id": str(doc.id),
                    "document_name": doc.name,
                    "tx_id": tx_id,
                    "gateway_url": gateway_url,
                    "content_hash": content_hash,
                    "mock": result.get("mock", False),
                },
            )

        return Response(
            {"tx_id": tx_id, "gateway_url": gateway_url, "content_hash": content_hash},
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------------------
# Session 18 — Recovery Case + Fee (internal helpers)
# ---------------------------------------------------------------------------


def _route_checkout_completed(event: dict, request: Request) -> Response:
    """
    Routes checkout.session.completed to the correct handler based on metadata.

    Routing order (branched on metadata keys):
      1. recovery_case_id present → recovery fee payment
      2. vault_type present       → vault purchase (Session 19)
      3. subscription_type=maintenance → maintenance sub (Session 19)
      4. subscription_type=mjpm_org    → MJPM org subscription
      5. no match                 → silently return 200

    Do NOT include recovery_case_id in vault/maintenance/mjpm checkout metadata.
    """
    metadata = event.get("data", {}).get("object", {}).get("metadata", {})
    if metadata.get("recovery_case_id"):
        return _handle_recovery_fee_webhook(event, request)
    if metadata.get("vault_type"):
        return _handle_vault_purchase_webhook(event, request)
    if metadata.get("subscription_type") == "maintenance":
        return _handle_maintenance_webhook(event, request)
    if metadata.get("subscription_type") == "mjpm_org":
        return _handle_mjpm_subscription_webhook(event, request)
    return Response(status=status.HTTP_200_OK)


def _handle_vault_purchase_webhook(event: dict, request: Request) -> Response:
    """
    Handle checkout.session.completed where metadata contains vault_type.
    Creates Vault, VaultOwnership, and AuditLog records for the purchaser.
    """
    session_obj = event.get("data", {}).get("object", {})
    metadata = session_obj.get("metadata", {})
    vault_type = metadata.get("vault_type", "")
    user_id = metadata.get("user_id", "")
    plenitude = metadata.get("plenitude", "false").lower() == "true"
    notaire_id = metadata.get("notaire_id", "")

    User = get_user_model()
    try:
        user = User.objects.get(id=user_id)
    except (User.DoesNotExist, ValueError):
        return Response(status=status.HTTP_200_OK)

    if vault_type not in [Vault.VaultType.SOLO, Vault.VaultType.A_DEUX, Vault.VaultType.PROCHE]:
        return Response(status=status.HTTP_200_OK)

    notaire = None
    if notaire_id:
        try:
            notaire = NotairePartner.objects.get(id=notaire_id, is_active_partner=True)
        except (NotairePartner.DoesNotExist, ValueError):
            pass

    plenitude_purchased = plenitude or vault_type == Vault.VaultType.PROCHE

    with transaction.atomic():
        vault = Vault.objects.create(
            owner=user,
            vault_type=vault_type,
            notaire=notaire,
            plenitude_chosen=plenitude_purchased,
            plenitude_purchased=plenitude_purchased,
        )
        VaultOwnership.objects.create(
            vault=vault,
            user=user,
            role=VaultOwnership.Role.PRIMARY_OWNER,
            granted_by=user,
        )
        AuditLog.objects.create(
            vault=vault,
            actor=user,
            action=AuditLog.Action.VAULT_CREATED,
            metadata={"vault_type": vault_type, "via_stripe_checkout": True},
            ip_address=_get_client_ip(request),
        )
        if notaire is not None:
            AuditLog.objects.create(
                vault=vault,
                actor=user,
                action=AuditLog.Action.NOTAIRE_ASSIGNED,
                metadata={"notaire_id": str(notaire.id), "etude_name": notaire.etude_name},
                ip_address=_get_client_ip(request),
            )

    return Response(status=status.HTTP_200_OK)


def _handle_maintenance_webhook(event: dict, request: Request) -> Response:
    """
    Handle checkout.session.completed where metadata contains subscription_type=maintenance.
    Creates or updates a MaintenanceSubscription for the vault.
    """
    session_obj = event.get("data", {}).get("object", {})
    metadata = session_obj.get("metadata", {})
    vault_id = metadata.get("vault_id", "")
    stripe_subscription_id = session_obj.get("subscription", "")
    stripe_session_id = session_obj.get("id", "")

    try:
        vault = Vault.objects.get(id=vault_id)
    except (Vault.DoesNotExist, ValueError):
        return Response(status=status.HTTP_200_OK)

    with transaction.atomic():
        MaintenanceSubscription.objects.update_or_create(
            vault=vault,
            defaults={
                "status": MaintenanceSubscription.Status.ACTIVE,
                "stripe_subscription_id": stripe_subscription_id or "",
                "amount_cents": 6900,
            },
        )
        AuditLog.objects.create(
            vault=vault,
            actor=None,
            action=AuditLog.Action.MAINTENANCE_SUBSCRIPTION_CREATED,
            metadata={"vault_id": str(vault.id), "stripe_session_id": stripe_session_id},
            ip_address=_get_client_ip(request),
        )

    return Response(status=status.HTTP_200_OK)


def _handle_mjpm_subscription_webhook(event: dict, request: Request) -> Response:
    """
    Handle checkout.session.completed where metadata contains
    subscription_type=mjpm_org. Creates the org's MJPMSubscription with the
    Stripe subscription/customer/org-fee-item IDs. The ward-fee item does
    not exist yet at this point — it's added by _sync_mjpm_ward_fee() when
    the first ward is registered.

    Only sets status=ACTIVE when creating the row for the first time. Stripe
    does not guarantee webhook delivery order — if a customer.subscription
    event (handled by _handle_mjpm_subscription_lifecycle_webhook) already
    set a terminal status like CANCELLED, a late/redelivered
    checkout.session.completed for the same org must not stomp it back to
    ACTIVE. Status changes after creation are the lifecycle webhook's job
    only.
    """
    session_obj = event.get("data", {}).get("object", {})
    metadata = session_obj.get("metadata", {})
    org_id = metadata.get("org_id", "")
    stripe_subscription_id = session_obj.get("subscription", "")
    stripe_customer_id = session_obj.get("customer", "")

    try:
        org = MJPMOrganisation.objects.get(id=org_id)
    except (MJPMOrganisation.DoesNotExist, ValueError):
        return Response(status=status.HTTP_200_OK)

    org_fee_item_id = ""
    if stripe_subscription_id:
        stripe.api_key = _stripe_secret_key()
        try:
            stripe_sub = stripe.Subscription.retrieve(stripe_subscription_id)
            items = stripe_sub.get("items", {}).get("data", [])
            if items:
                org_fee_item_id = items[0]["id"]
        except stripe.error.StripeError:
            # Non-fatal: the subscription is still created/updated below with
            # org_fee_item_id left blank rather than failing the whole webhook
            # (Stripe will not retry a 200, so failing here would permanently
            # lose the subscription record over a transient lookup error).
            pass

    with transaction.atomic():
        existing = MJPMSubscription.objects.filter(organisation=org).first()
        if existing is None:
            MJPMSubscription.objects.create(
                organisation=org,
                status=MJPMSubscription.Status.ACTIVE,
                stripe_subscription_id=stripe_subscription_id or "",
                stripe_customer_id=stripe_customer_id or "",
                org_fee_stripe_item_id=org_fee_item_id,
            )
        else:
            existing.stripe_subscription_id = stripe_subscription_id or existing.stripe_subscription_id
            existing.stripe_customer_id = stripe_customer_id or existing.stripe_customer_id
            existing.org_fee_stripe_item_id = org_fee_item_id or existing.org_fee_stripe_item_id
            existing.save(update_fields=[
                "stripe_subscription_id", "stripe_customer_id", "org_fee_stripe_item_id", "updated_at",
            ])
        AuditLog.objects.create(
            vault=None,
            actor=None,
            action=AuditLog.Action.MJPM_SUBSCRIPTION_CREATED,
            metadata={"org_id": str(org.id)},
            ip_address=_get_client_ip(request),
        )

    return Response(status=status.HTTP_200_OK)


_STRIPE_STATUS_TO_MJPM_STATUS = {
    "active": MJPMSubscription.Status.ACTIVE,
    "past_due": MJPMSubscription.Status.PAST_DUE,
    "trialing": MJPMSubscription.Status.TRIALING,
    "canceled": MJPMSubscription.Status.CANCELLED,
    "unpaid": MJPMSubscription.Status.PAST_DUE,
    "incomplete_expired": MJPMSubscription.Status.CANCELLED,
}


def _handle_mjpm_subscription_lifecycle_webhook(event: dict, request: Request) -> Response:
    """
    Handle customer.subscription.updated / customer.subscription.deleted for
    an MJPM org's subscription. Matched by stripe_subscription_id — silently
    ignored if no MJPMSubscription has that ID (e.g. the event belongs to a
    MaintenanceSubscription instead, which this handler never touches).
    """
    sub_obj = event.get("data", {}).get("object", {})
    stripe_subscription_id = sub_obj.get("id", "")

    try:
        mjpm_sub = MJPMSubscription.objects.get(stripe_subscription_id=stripe_subscription_id)
    except (MJPMSubscription.DoesNotExist, ValueError):
        return Response(status=status.HTTP_200_OK)

    if event["type"] == "customer.subscription.deleted":
        new_status = MJPMSubscription.Status.CANCELLED
    else:
        new_status = _STRIPE_STATUS_TO_MJPM_STATUS.get(
            sub_obj.get("status", ""), mjpm_sub.status
        )

    if new_status == mjpm_sub.status:
        return Response(status=status.HTTP_200_OK)

    with transaction.atomic():
        prev_status = mjpm_sub.status
        mjpm_sub.status = new_status
        if new_status == MJPMSubscription.Status.CANCELLED:
            mjpm_sub.cancelled_at = timezone.now()
            mjpm_sub.save(update_fields=["status", "cancelled_at", "updated_at"])
        else:
            mjpm_sub.save(update_fields=["status", "updated_at"])
        AuditLog.objects.create(
            vault=None,
            actor=None,
            action=AuditLog.Action.MJPM_SUBSCRIPTION_STATUS_CHANGED,
            metadata={
                "org_id": str(mjpm_sub.organisation_id),
                "from": prev_status,
                "to": new_status,
            },
            ip_address=_get_client_ip(request),
        )

    return Response(status=status.HTTP_200_OK)


def _handle_recovery_fee_webhook(event: dict, request: Request) -> Response:
    """
    Handle checkout.session.completed where metadata contains recovery_case_id.
    Sets RecoveryFee.paid = True, transitions RecoveryCase → PAID, creates audit logs.
    This is the sole shard C release unlock — not subscription status. See PRODUCT.md.
    """
    session_obj = event.get("data", {}).get("object", {})
    metadata = session_obj.get("metadata", {})
    recovery_case_id = metadata.get("recovery_case_id")

    if not recovery_case_id:
        return Response(status=status.HTTP_200_OK)

    try:
        rc = RecoveryCase.objects.select_related("vault").get(id=recovery_case_id)
    except RecoveryCase.DoesNotExist:
        return Response(status=status.HTTP_200_OK)

    try:
        rf = rc.recovery_fee
    except RecoveryFee.DoesNotExist:
        return Response(status=status.HTTP_200_OK)

    if rf.paid:
        return Response(status=status.HTTP_200_OK)

    payment_intent_id = session_obj.get("payment_intent", "")

    with transaction.atomic():
        rf.paid = True
        rf.paid_at = timezone.now()
        if payment_intent_id:
            rf.stripe_payment_intent_id = payment_intent_id
        rf.save(update_fields=["paid", "paid_at", "stripe_payment_intent_id", "updated_at"])

        rc.status = RecoveryCase.Status.PAID
        rc.save(update_fields=["status", "updated_at"])

        AuditLog.objects.create(
            vault=rc.vault,
            actor=None,
            action=AuditLog.Action.RECOVERY_FEE_PAID,
            metadata={
                "recovery_case_id": str(rc.id),
                "fee_amount": str(rf.fee_amount),
                "stripe_payment_intent_id": payment_intent_id,
            },
            ip_address=_get_client_ip(request),
        )
        AuditLog.objects.create(
            vault=rc.vault,
            actor=None,
            action=AuditLog.Action.SHARD_RELEASE_UNLOCKED,
            metadata={"recovery_case_id": str(rc.id)},
            ip_address=_get_client_ip(request),
        )

    return Response(status=status.HTTP_200_OK)


# ---------------------------------------------------------------------------
# Session 18 — Recovery Case endpoints (notaire only)
# ---------------------------------------------------------------------------


class RecoveryCaseView(APIView):
    """
    GET  /api/v1/notaires/vaults/{vault_id}/recovery/
         Returns current RecoveryCase + RecoveryFee (if exists).
         404 if no RecoveryCase exists.

    POST /api/v1/notaires/vaults/{vault_id}/recovery/
         Opens a RecoveryCase. Status = OPEN.
         Does NOT check subscription or billing status — see PRODUCT.md.
         409 if RecoveryCase already exists.

    Security: IsActiveNotaire. 404 (never 403) for cross-notaire access.
    """

    permission_classes = [IsActiveNotaire]

    def get(self, request: Request, vault_id) -> Response:
        vault = _get_assigned_notaire_vault(request, vault_id)
        try:
            rc = vault.recovery_case
        except RecoveryCase.DoesNotExist:
            return Response(
                {"detail": "Aucun dossier de récupération pour ce coffre."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(RecoveryCaseDetailSerializer(rc).data)

    def post(self, request: Request, vault_id) -> Response:
        vault = _get_assigned_notaire_vault(request, vault_id)

        try:
            existing = vault.recovery_case
            return Response(
                {
                    "code": "RECOVERY_CASE_ALREADY_EXISTS",
                    "detail": "Un dossier de récupération existe déjà pour ce coffre.",
                    "recovery_case": RecoveryCaseDetailSerializer(existing).data,
                },
                status=status.HTTP_409_CONFLICT,
            )
        except RecoveryCase.DoesNotExist:
            pass

        serializer = RecoveryCaseCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            rc = RecoveryCase.objects.create(
                vault=vault,
                initiated_by=request.user,
                status=RecoveryCase.Status.OPEN,
                death_verified_at=serializer.validated_data.get("death_verified_at"),
            )
            AuditLog.objects.create(
                vault=vault,
                actor=request.user,
                action=AuditLog.Action.RECOVERY_CASE_OPENED,
                metadata={
                    "recovery_case_id": str(rc.id),
                    "death_verified_at": str(rc.death_verified_at) if rc.death_verified_at else None,
                },
                ip_address=_get_client_ip(request),
            )

        return Response(RecoveryCaseDetailSerializer(rc).data, status=status.HTTP_201_CREATED)


class RecoveryCaseApproveView(APIView):
    """
    POST /api/v1/notaires/vaults/{vault_id}/recovery/approve/

    Transitions RecoveryCase: AWAITING_DOCS → APPROVED.
    Sets approved_at, approved_by. Creates RECOVERY_CASE_STATUS_CHANGED audit log.
    400 if status is not AWAITING_DOCS.

    Security: IsActiveNotaire. 404 (never 403) for cross-notaire access.
    """

    permission_classes = [IsActiveNotaire]

    def post(self, request: Request, vault_id) -> Response:
        vault = _get_assigned_notaire_vault(request, vault_id)

        try:
            rc = vault.recovery_case
        except RecoveryCase.DoesNotExist:
            raise Http404

        if rc.status != RecoveryCase.Status.AWAITING_DOCS:
            return Response(
                {
                    "code": "INVALID_STATUS_TRANSITION",
                    "detail": "Seul un dossier en statut AWAITING_DOCS peut être approuvé.",
                    "current_status": rc.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        prev_status = rc.status
        with transaction.atomic():
            rc.status = RecoveryCase.Status.APPROVED
            rc.approved_at = timezone.now()
            rc.approved_by = request.user
            rc.save(update_fields=["status", "approved_at", "approved_by", "updated_at"])
            AuditLog.objects.create(
                vault=vault,
                actor=request.user,
                action=AuditLog.Action.RECOVERY_CASE_STATUS_CHANGED,
                metadata={
                    "recovery_case_id": str(rc.id),
                    "from": prev_status,
                    "to": rc.status,
                },
                ip_address=_get_client_ip(request),
            )

        return Response(RecoveryCaseDetailSerializer(rc).data)


class RecoveryFeeView(APIView):
    """
    POST /api/v1/notaires/vaults/{vault_id}/recovery/fee/

    Creates RecoveryFee and initiates Stripe Checkout session (mode=payment).
    Computes fee: 1.5% of estate_value, floor €300, cap €5,000.
    Requires RecoveryCase.status = APPROVED.
    409 if RecoveryFee already exists.

    Security: IsActiveNotaire. 404 (never 403) for cross-notaire access.
    """

    permission_classes = [IsActiveNotaire]

    def post(self, request: Request, vault_id) -> Response:
        vault = _get_assigned_notaire_vault(request, vault_id)

        try:
            rc = vault.recovery_case
        except RecoveryCase.DoesNotExist:
            raise Http404

        if rc.status != RecoveryCase.Status.APPROVED:
            return Response(
                {
                    "code": "RECOVERY_CASE_NOT_APPROVED",
                    "detail": "Le dossier doit être en statut APPROVED avant de créer les frais.",
                    "current_status": rc.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if hasattr(rc, "recovery_fee"):
            try:
                existing_fee = rc.recovery_fee
                return Response(
                    {
                        "code": "RECOVERY_FEE_ALREADY_EXISTS",
                        "detail": "Les frais de récupération ont déjà été créés pour ce dossier.",
                        "fee_amount": str(existing_fee.fee_amount),
                    },
                    status=status.HTTP_409_CONFLICT,
                )
            except RecoveryFee.DoesNotExist:
                pass

        serializer = RecoveryFeeCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        estate_value = serializer.validated_data["estate_value"]
        fee_amount = RecoveryFee.compute_fee(estate_value)
        fee_cents = int(fee_amount * 100)

        stripe.api_key = _stripe_secret_key()
        app_url = getattr(settings, "APP_URL", "http://localhost:3001")
        checkout_session = stripe.checkout.Session.create(
            mode="payment",
            line_items=[
                {
                    "price_data": {
                        "currency": "eur",
                        "unit_amount": fee_cents,
                        "product_data": {
                            "name": "Frais de récupération RestAssured",
                            "description": f"1,5 % de la succession (plancher €300 / plafond €5 000)",
                        },
                    },
                    "quantity": 1,
                }
            ],
            metadata={
                "recovery_case_id": str(rc.id),
                "vault_id": str(vault.id),
            },
            success_url=f"{app_url}/coffre/recovery/success?session_id={{CHECKOUT_SESSION_ID}}",
            cancel_url=f"{app_url}/coffre/recovery/cancel",
        )

        with transaction.atomic():
            rf = RecoveryFee.objects.create(
                recovery_case=rc,
                estate_value=estate_value,
                fee_amount=fee_amount,
                stripe_checkout_session_id=checkout_session["id"],
                paid=False,
            )
            rc.status = RecoveryCase.Status.PAYMENT_PENDING
            rc.save(update_fields=["status", "updated_at"])
            AuditLog.objects.create(
                vault=vault,
                actor=request.user,
                action=AuditLog.Action.RECOVERY_FEE_PAYMENT_INITIATED,
                metadata={
                    "recovery_case_id": str(rc.id),
                    "fee_amount": str(fee_amount),
                    "estate_value": str(estate_value),
                    "stripe_checkout_session_id": checkout_session["id"],
                },
                ip_address=_get_client_ip(request),
            )

        return Response(
            {
                "checkout_url": checkout_session["url"],
                "fee_amount": str(rf.fee_amount),
                "estate_value": str(rf.estate_value),
            },
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------------------
# Session 19 — Notaire directory
# ---------------------------------------------------------------------------

from rest_framework.pagination import PageNumberPagination  # noqa: E402


class NotaireDirectoryPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"


class NotaireDirectoryView(APIView):
    """
    GET /api/v1/notaires/directory/

    Returns paginated list of active NotairePartner records.
    Family users only — NOTAIRE and MJPM roles are blocked (403).
    Supports ?city=Lyon filter (case-insensitive contains).
    No private fields (no stripe_connect_account_id, siret, user email).
    """

    permission_classes = [IsAuthenticated, IsFamilyUserOnly]

    def get(self, request: Request) -> Response:
        qs = NotairePartner.objects.filter(is_active_partner=True).order_by("city", "display_name")

        city = request.query_params.get("city", "").strip()
        if city:
            qs = qs.filter(city__icontains=city)

        paginator = NotaireDirectoryPagination()
        page = paginator.paginate_queryset(qs, request)
        serializer = NotaireDirectorySerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


# ---------------------------------------------------------------------------
# Session 19 — Client invite (notaire → family user)
# ---------------------------------------------------------------------------


class ClientInviteView(APIView):
    """
    POST /api/v1/notaires/clients/invite/

    Notaire sends an invitation email to a prospective client.
    Permission: IsActiveNotaire
    409 if UserProfile already exists for this email.
    409 if pending invite from this notaire already exists.
    """

    permission_classes = [IsActiveNotaire]

    def post(self, request: Request) -> Response:
        serializer = ClientInviteCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"]
        first_name = serializer.validated_data["first_name"]
        last_name = serializer.validated_data["last_name"]

        User = get_user_model()
        if User.objects.filter(email=email).exists():
            return Response(
                {"code": "USER_ALREADY_EXISTS", "detail": "Un compte existe déjà pour cet email."},
                status=status.HTTP_409_CONFLICT,
            )

        notaire: NotairePartner = request.user.notaire_profile
        if ClientInvite.objects.filter(notaire=notaire, email=email, accepted=False).exists():
            return Response(
                {"code": "INVITE_ALREADY_PENDING", "detail": "Une invitation est déjà en attente."},
                status=status.HTTP_409_CONFLICT,
            )

        invite = ClientInvite.objects.create(
            notaire=notaire,
            email=email,
            first_name=first_name,
            last_name=last_name,
        )

        frontend_url = getattr(settings, "FRONTEND_URL", "https://app.restassured.fr")
        accept_url = f"{frontend_url}/invites/{invite.token}/accept"
        send_mail(
            subject="Votre notaire vous invite sur RestAssured",
            message=(
                f"Bonjour {first_name},\n\n"
                f"Votre notaire {notaire.etude_name} vous invite à créer votre coffre RestAssured.\n\n"
                f"Cliquez ici pour accepter l'invitation :\n{accept_url}\n\n"
                f"Ce lien expire dans 30 jours."
            ),
            from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "no-reply@restassured.fr"),
            recipient_list=[email],
            fail_silently=True,
        )

        return Response(
            {
                "invite_id": str(invite.id),
                "email": invite.email,
                "expires_at": invite.expires_at.isoformat(),
            },
            status=status.HTTP_201_CREATED,
        )


class ClientInviteListView(APIView):
    """
    GET /api/v1/notaires/clients/invites/

    Returns all ClientInvite records for the authenticated notaire.
    Permission: IsActiveNotaire
    """

    permission_classes = [IsActiveNotaire]

    def get(self, request: Request) -> Response:
        notaire: NotairePartner = request.user.notaire_profile
        invites = notaire.client_invites.order_by("-created_at")
        return Response(ClientInviteListSerializer(invites, many=True).data)


class ClientInviteAcceptView(APIView):
    """
    POST /api/v1/invites/{token}/accept/

    Public endpoint — the token IS the credential.
    404 if token not found.
    410 if expired or already accepted.
    Creates User + UserProfile(role=FAMILY_USER) if no account exists.
    Marks invite accepted.
    Creates AuditLog NOTAIRE_CLIENT_INVITED (vault=None).
    """

    permission_classes = []
    authentication_classes = []

    def post(self, request: Request, token: str) -> Response:
        try:
            invite = ClientInvite.objects.select_related("notaire").get(token=token)
        except ClientInvite.DoesNotExist:
            raise Http404

        if invite.accepted or invite.is_expired():
            return Response(
                {"detail": "Cette invitation a expiré ou a déjà été utilisée."},
                status=status.HTTP_410_GONE,
            )

        User = get_user_model()
        user_created = False

        with transaction.atomic():
            if not User.objects.filter(email=invite.email).exists():
                user = User.objects.create_user(
                    username=invite.email,
                    email=invite.email,
                    first_name=invite.first_name,
                    last_name=invite.last_name,
                )
                from core.models import UserProfile  # noqa: PLC0415
                UserProfile.objects.create(
                    user=user,
                    role="family_user",
                    email_verified=False,
                )
                user_created = True

            invite.accepted = True
            invite.accepted_at = timezone.now()
            invite.save(update_fields=["accepted", "accepted_at"])

            AuditLog.objects.create(
                vault=None,
                actor=None,
                action=AuditLog.Action.NOTAIRE_CLIENT_INVITED,
                metadata={
                    "notaire_id": str(invite.notaire.id),
                    "invite_email": invite.email,
                    "user_created": user_created,
                },
                ip_address=_get_client_ip(request),
            )

        return Response({"user_created": user_created, "email": invite.email})


# ---------------------------------------------------------------------------
# Session 19 — Stripe vault checkout
# ---------------------------------------------------------------------------

# Vault prices in cents (one-time)
_VAULT_PRICES: dict[str, int] = {
    "solo": 17900,
    "a_deux": 29900,
    "proche": 34900,
}
_PLENITUDE_PRICE_CENTS = 10000  # €100


class VaultCheckoutView(APIView):
    """
    POST /api/v1/vaults/checkout/

    Creates a Stripe Checkout session (mode=payment) for vault purchase.
    Family users only.
    Does NOT include recovery_case_id in metadata — avoids triggering the
    recovery fee webhook branch.

    # TODO: Stripe Connect transfer after CSN clearance
    """

    permission_classes = [IsAuthenticated, IsFamilyUser]

    def post(self, request: Request) -> Response:
        serializer = VaultCheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        vault_type = serializer.validated_data["vault_type"]
        plenitude = serializer.validated_data["plenitude"]
        notaire: NotairePartner | None = serializer.validated_data.get("notaire_id")

        # PROCHE always includes Plénitude
        if vault_type == Vault.VaultType.PROCHE:
            plenitude = True

        base_cents = _VAULT_PRICES[vault_type]
        line_items = [
            {
                "price_data": {
                    "currency": "eur",
                    "unit_amount": base_cents,
                    "product_data": {"name": f"RestAssured — Coffre {vault_type.upper()}"},
                },
                "quantity": 1,
            }
        ]

        if plenitude:
            line_items.append({
                "price_data": {
                    "currency": "eur",
                    "unit_amount": _PLENITUDE_PRICE_CENTS,
                    "product_data": {
                        "name": "Plénitude — honoraires notaire",
                        "description": "Service notarial de désignation et dépôt de Shard C",
                    },
                },
                "quantity": 1,
            })
            # TODO: Stripe Connect transfer after CSN clearance (deontologie notariale)

        frontend_url = getattr(settings, "FRONTEND_URL", "https://app.restassured.fr")
        stripe.api_key = _stripe_secret_key()
        checkout_session = stripe.checkout.Session.create(
            mode="payment",
            line_items=line_items,
            metadata={
                "vault_type": vault_type,
                "user_id": str(request.user.id),
                "plenitude": str(plenitude).lower(),
                "notaire_id": str(notaire.id) if notaire else "",
            },
            success_url=f"{frontend_url}/vault/success?session_id={{CHECKOUT_SESSION_ID}}",
            cancel_url=f"{frontend_url}/vault/checkout",
        )

        return Response({"checkout_url": checkout_session["url"]})


# ---------------------------------------------------------------------------
# Session 19 — Maintenance subscription checkout
# ---------------------------------------------------------------------------


class MaintenanceCheckoutView(APIView):
    """
    POST /api/v1/vaults/{vault_id}/maintenance/checkout/

    Creates a Stripe Checkout session (mode=subscription) for the annual
    Maintenance du coffre at €69/year.
    Permission: IsAuthenticated + vault owner only.
    400 if vault already has an ACTIVE MaintenanceSubscription.
    Does NOT include recovery_case_id in metadata.
    """

    permission_classes = [IsAuthenticated, IsFamilyUser]

    def post(self, request: Request, vault_id) -> Response:
        vault = get_owned_vault(request, vault_id)

        try:
            existing = vault.maintenance_subscription
            if existing.status == MaintenanceSubscription.Status.ACTIVE:
                return Response(
                    {"detail": "Ce coffre a déjà un abonnement de maintenance actif."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        except MaintenanceSubscription.DoesNotExist:
            pass

        frontend_url = getattr(settings, "FRONTEND_URL", "https://app.restassured.fr")
        stripe.api_key = _stripe_secret_key()
        checkout_session = stripe.checkout.Session.create(
            mode="subscription",
            line_items=[
                {
                    "price_data": {
                        "currency": "eur",
                        "unit_amount": 6900,
                        "recurring": {"interval": "year"},
                        "product_data": {"name": "Maintenance du coffre RestAssured (€69/an)"},
                    },
                    "quantity": 1,
                }
            ],
            metadata={
                "vault_id": str(vault.id),
                "subscription_type": "maintenance",
            },
            success_url=f"{frontend_url}/vault/success?session_id={{CHECKOUT_SESSION_ID}}",
            cancel_url=f"{frontend_url}/vault/checkout",
        )

        return Response({"checkout_url": checkout_session["url"]})


def _handle_identity_verified(event: dict, request: Request) -> Response:
    """
    Handle identity.verification_session.verified webhook.

    Flow:
      1. Extract session_id from event data (never logged).
      2. Derive session_id_hash = sha256(session_id) — only hash stored.
      3. Look up vault via metadata.vault_id set at KycSessionView creation time.
      4. Create Identity record (status=VERIFIED) for vault owner — idempotent.
      5. Emit KYC_COMPLETED AuditLog.

    Idempotent: if Identity(provider_verification_id=hash) already exists and
    is VERIFIED, skip creation and return 200.
    """
    obj = event.get("data", {}).get("object", {})
    session_id = obj.get("id", "")
    metadata = obj.get("metadata", {})
    vault_id_str = metadata.get("vault_id", "")

    if not session_id or not vault_id_str:
        return Response(status=status.HTTP_200_OK)

    session_id_hash = hashlib.sha256(session_id.encode()).hexdigest()

    try:
        vault = Vault.objects.select_related("owner").get(id=vault_id_str)
    except (Vault.DoesNotExist, ValueError):
        return Response(status=status.HTTP_200_OK)

    user = vault.owner

    # Idempotent: Stripe delivers webhooks at-least-once. get_or_create + the
    # partial unique constraint on (user, provider, provider_verification_id)
    # makes concurrent re-deliveries safe; the audit log is written only when a
    # new Identity is actually created.
    try:
        _identity, created = Identity.objects.get_or_create(
            user=user,
            provider=Identity.Provider.STRIPE_IDENTITY,
            provider_verification_id=session_id_hash,
            defaults={
                "status": Identity.Status.VERIFIED,
                "verified_at": timezone.now(),
            },
        )
    except IntegrityError:
        # Lost a race against a concurrent delivery — already recorded.
        return Response(status=status.HTTP_200_OK)

    if created:
        AuditLog.objects.create(
            vault=vault,
            actor=user,
            action=AuditLog.Action.KYC_COMPLETED,
            metadata={"session_id_hash": session_id_hash},
            ip_address=_get_client_ip(request),
        )

    return Response(status=status.HTTP_200_OK)
