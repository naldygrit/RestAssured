"""
Django settings for RestAssured API.

Session 1: Foundation — auth, CORS, DRF, OpenFeature, Postgres.
Full model schema built in Session 5.
"""

from datetime import timedelta
from pathlib import Path

import os
import sys
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent

# Fail at use if SECRET_KEY is not set — never fall back to a default in any env.
SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]

DEBUG = os.environ.get("DEBUG", "False").lower() == "true"

APPEND_SLASH = False

ALLOWED_HOSTS = os.environ.get("ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")

# Public base URL of the API — used to build admin-invite links in emails.
# Env-driven; localhost default for dev only. No trailing slash.
SITE_URL = os.environ.get("SITE_URL", "http://localhost:8000").rstrip("/")

# Public base URL of the Next.js app frontend — used to build email links that
# land on a UI page rather than the raw API. No trailing slash.
APP_URL = os.environ.get("APP_URL", "http://localhost:3001").rstrip("/")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",
    "drf_spectacular",
    # Local
    "core.apps.CoreConfig",
]

MIDDLEWARE = [
    # CorsMiddleware must be first — before any middleware that can generate responses.
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "core.middleware.JurisdictionMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "restassured_api.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "restassured_api.wsgi.application"

# ---------------------------------------------------------------------------
# Database — PostgreSQL (dev: PG14, production target: PG16 per SPEC §7.2)
# Upgrade to PG16 before Session 14 (Arweave integration).
# ---------------------------------------------------------------------------
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.environ.get("DB_NAME", "restassured_dev"),
        "USER": os.environ.get("DB_USER", "restassured"),
        "PASSWORD": os.environ.get("DB_PASSWORD", ""),
        "HOST": os.environ.get("DB_HOST", "localhost"),
        "PORT": os.environ.get("DB_PORT", "5432"),
    }
}

# Use SQLite in-memory when running tests locally.
# The restassured PG user lacks CREATEDB; a superuser grant is required for
# CI/production test runs. Until then, SQLite covers unit and integration tests.
if "test" in sys.argv:
    DATABASES["default"] = {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": ":memory:",
    }

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "fr-fr"
TIME_ZONE = "Europe/Paris"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# ---------------------------------------------------------------------------
# Django REST Framework
# ---------------------------------------------------------------------------
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_THROTTLE_RATES": {
        # Session 9: key ceremony endpoints — key ceremonies are rare, seal releases rarer
        "shard_ceremony": "5/hour",
        "shard_release": "3/hour",
        # ceremony/complete is idempotent read-and-attest (verifies B+C escrows
        # exist, emits attestation events) — never stores/accepts shard material,
        # unlike shard_ceremony's other endpoints. A single ceremony run already
        # spends 2 shard_ceremony units before calling this; sharing the same
        # 5/hour bucket left no room for the frontend's own transient-failure
        # retry loop. Separate, more generous scope since retrying an idempotent
        # verify-and-attest call carries none of shard_ceremony's risk.
        "ceremony_complete": "20/hour",
        # Notaire confirms out-of-band custody of Shard C — bounded but generous
        # (a notaire may confirm several dossiers in one sitting)
        "shard_confirm": "30/hour",
        # Session 10: notaire registration and Stripe session creation
        "notaire_register": "10/hour",
        "stripe_session": "20/hour",
        # Session 11: MJPM organisation registration
        "mjpm_register": "10/hour",
        # Session 12: auth endpoints
        "auth_register": "10/hour",
        # Login — brute-force / credential-stuffing guard, keyed per trusted-hop IP.
        "auth_login": "10/minute",
        "password_reset": "5/hour",
        "kyc_session": "10/hour",
        # Session 13: death declaration — most sensitive action in the system
        "death_declaration": "3/hour",
        # Consumer dashboard read — generous; a read, but bounded against scraping
        "vault_read": "120/minute",
    },
    # Trusted reverse-proxy hop count. DRF (and _get_client_ip, which delegates
    # to DRF's get_ident) picks the client IP as the NUM_PROXIES-th address from
    # the RIGHT of X-Forwarded-For — the address the outermost trusted proxy
    # actually observed — so a client-prepended XFF cannot spoof the throttle key
    # or the audit-log IP. 0 (default) = no proxy, use REMOTE_ADDR. Set to the
    # real proxy count in production (OVH/Coolify edge → typically 1).
    "NUM_PROXIES": int(os.environ.get("NUM_PROXIES", "0")),
}

# ---------------------------------------------------------------------------
# SimpleJWT — 15min access / 7 day refresh (SPEC security model)
# ROTATE_REFRESH_TOKENS + BLACKLIST_AFTER_ROTATION: each refresh issues a new
# token and invalidates the old one — stolen refresh tokens cannot be reused.
# ---------------------------------------------------------------------------
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
    "TOKEN_OBTAIN_SERIALIZER": "core.serializers.CustomTokenObtainPairSerializer",
}

# ---------------------------------------------------------------------------
# Auth refresh cookie
# The refresh token is delivered as an HttpOnly cookie (never in the JSON body
# or JS-readable storage); the access token is returned in the body and held
# in-memory by the client. The Next.js middleware reads the cookie's presence
# as a session proxy. In production, AUTH_COOKIE_DOMAIN must be the parent
# domain (e.g. ".restassured.fr") so app.* and api.* subdomains share it; in
# dev it stays host-only (works across localhost ports).
# ---------------------------------------------------------------------------
AUTH_COOKIE_NAME = "refresh_token"
AUTH_COOKIE_SECURE = not DEBUG
# Lax (not Strict): the refresh cookie is the middleware's session-presence
# signal, and Strict withholds it on cross-site top-level navigation — a
# logged-in user arriving via an email/verify or notaire-invite link would be
# bounced to login. Lax sends it on top-level GET nav but still withholds on
# cross-site POST/subrequests; the refresh flow is a same-origin fetch, so CSRF
# exposure is nil. (app.*/api.* are same-site under the shared registrable
# domain, so Strict never gated our own subdomains — it only broke real
# cross-site arrivals.)
AUTH_COOKIE_SAMESITE = "Lax"
AUTH_COOKIE_DOMAIN = os.environ.get("AUTH_COOKIE_DOMAIN") or None

# ---------------------------------------------------------------------------
# drf-spectacular (OpenAPI)
# ---------------------------------------------------------------------------
SPECTACULAR_SETTINGS = {
    "TITLE": "RestAssured API",
    "DESCRIPTION": "Coffre-fort testamentaire intelligent — API v1",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
}

# ---------------------------------------------------------------------------
# CORS — locked to frontend origins; wildcard never acceptable with credentials.
# ---------------------------------------------------------------------------
if DEBUG:
    CORS_ALLOWED_ORIGINS = [
        "http://localhost:3000",  # apps/www dev
        "http://localhost:3001",  # apps/app dev
    ]
else:
    CORS_ALLOWED_ORIGINS = os.environ.get(
        "CORS_ALLOWED_ORIGINS",
        "https://app.restassured.fr,https://restassured.fr",
    ).split(",")

CORS_ALLOW_CREDENTIALS = True

# ---------------------------------------------------------------------------
# OpenFeature — in-memory provider for v1.
# All deferred-integration flags default False.
# See core/flags.py for flag definitions and activation conditions.
# ---------------------------------------------------------------------------
OPENFEATURE_PROVIDER = "in_memory"

# ---------------------------------------------------------------------------
# Session 9 / 25 — Shamir shard storage + custody
#
# Encrypted shard blobs are stored on the local filesystem at SHARD_STORAGE_DIR.
# At-rest custody is envelope encryption (core/services/shard_custody.py): each
# shard's DEK is wrapped by a KEK held in OVHcloud KMS — sovereign, HSM-backed,
# colocated with the OVH/Coolify workload. Filesystem exposure alone reveals
# nothing without live KMS Decrypt access.
#
# OVHcloud KMS is enabled by these env vars (read at call time, never at boot —
# fail at use, not at server start). When OKMS_BASE_URL/OKMS_ID/OKMS_KEY_ID are
# unset, shard_custody falls back to a SECRET_KEY-derived dev KEK (local/test):
#   OKMS_BASE_URL          e.g. https://eu-west-rbx.okms.ovh.net
#   OKMS_ID                the OKMS instance UUID
#   OKMS_KEY_ID            the AES KEK key id (created in the OVH control panel)
#   OKMS_CLIENT_CERT_FILE  mTLS client certificate path
#   OKMS_CLIENT_KEY_FILE   mTLS client private key path
# Run `manage.py rewrap_shards` after enabling KMS to migrate legacy blobs.
# ---------------------------------------------------------------------------
SHARD_STORAGE_DIR = os.environ.get("SHARD_STORAGE_DIR", str(BASE_DIR / "dev-shards"))

# ---------------------------------------------------------------------------
# Session 10 — Stripe Connect Accounts v2
# Keys are read at call time in api_views.py — never accessed at module load.
# Provide STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY, and
# STRIPE_CONNECT_WEBHOOK_SECRET in the environment (or .env for dev).
# stripe_connect_account_id is NEVER returned in any API response.
# ---------------------------------------------------------------------------
# (No settings assignment here — views read os.environ at call time to ensure
# the server fails at the first relevant request, not at startup, which is
# appropriate for optional-in-dev credentials.)

# ---------------------------------------------------------------------------
# Session 13 — La Poste LReL + INSEE
#
# LA_POSTE_API_KEY   — Okapi X-Okapi-Key for LReL dispatch. When absent,
#                      dispatch_lrel() runs in mock mode (MOCK-{uuid} tracking
#                      ID, no HTTP call). Get key from developer.laposte.fr.
# LA_POSTE_SANDBOX   — Set "true" to route to Okapi sandbox environment.
# INSEE_FILE_URL     — URL of the monthly INSEE fichier des personnes décédées
#                      on data.gouv.fr. Required by ingest_insee_deaths command.
#                      Fails at command invocation, not at server start.
#
# None of these are accessed at module load — all are consumed at call time.
# ---------------------------------------------------------------------------
LA_POSTE_API_KEY: str | None = os.environ.get("LA_POSTE_API_KEY")
LA_POSTE_SANDBOX: bool = os.environ.get("LA_POSTE_SANDBOX", "false").lower() == "true"
# INSEE_FILE_URL is read at command invocation time in ingest_insee_deaths.py
# — no settings assignment needed; the management command reads os.environ directly.

# ---------------------------------------------------------------------------
# Session 14 — Arweave document storage (via chain sidecar)
#
# ARWEAVE_SIDECAR_URL — Internal URL of services/chain/ Node.js sidecar.
#                       When absent, upload_document() returns MOCK-{uuid}.
#                       Set to http://localhost:4000 in dev once sidecar runs.
# ARWEAVE_WALLET_JWK  — Arweave JWK wallet JSON string. Used by the sidecar
#                       (NOT by Django). Django never reads this.
# ARWEAVE_GATEWAY_URL — Public Arweave gateway for tx_id → URL.
#                       Default: https://arweave.net
#
# None accessed at module load. Read at call time in core/services/arweave.py.
# ---------------------------------------------------------------------------
ARWEAVE_SIDECAR_URL: str | None = os.environ.get("ARWEAVE_SIDECAR_URL")
ARWEAVE_GATEWAY_URL: str = os.environ.get("ARWEAVE_GATEWAY_URL", "https://arweave.net")


def _require_arweave_counsel_clearance(sidecar_url, debug, counsel_cleared):
    """Fail closed at boot: refuse to start a production server with an Arweave
    sidecar configured (which switches arweave.py out of mock mode into real,
    immutable, public uploads) unless counsel has explicitly cleared the GDPR/LIL
    right-to-erasure conflict. Deliberate exception to this repo's fail-at-use
    convention — an immutable write cannot be walked back, so a deploy refusing to
    boot is far cheaper than discovering the gap at a grieving heir's first upload.
    Pure predicate so the four-combination matrix stays cheap to test without
    reloading settings."""
    if sidecar_url and not debug and not counsel_cleared:
        raise ImproperlyConfigured(
            "ARWEAVE_SIDECAR_URL is set but ARWEAVE_COUNSEL_CLEARED is not 'true'. "
            "Real Arweave uploads are immutable and public, and collide with "
            "GDPR/LIL right-to-erasure. This gate is a LEGAL sign-off, not a deploy "
            "convenience. Do NOT set ARWEAVE_COUNSEL_CLEARED=true just to make this "
            "error go away — that silently bypasses the erasure gate and commits the "
            "product to writing un-erasable personal data to a public ledger. Either "
            "unset ARWEAVE_SIDECAR_URL to stay in mock mode, or set the flag ONLY "
            "after counsel has formally cleared the conflict in the deploy runbook "
            "(pre-Session-14 gate)."
        )


_require_arweave_counsel_clearance(
    ARWEAVE_SIDECAR_URL,
    DEBUG,
    os.environ.get("ARWEAVE_COUNSEL_CLEARED", "").lower() == "true",
)

# ---------------------------------------------------------------------------
# Session 20/21 — Audit-log anchoring (via chain sidecar)
#
# CHAIN_SIDECAR_URL — Internal URL of services/chain/ Node.js sidecar
#                     (e.g. http://localhost:4000). When absent, anchor_batch()
#                     runs in mock mode (Django computes the Merkle root,
#                     records MOCK-SOLANA-{uuid}, no HTTP call).
# The sidecar itself runs Solana / L2 in mock mode when its own chain env vars
# (Solana keypair, L2_RPC_URL / L2_CONTRACT_ADDRESS) are unset.
# Read at call time in core/services/anchor.py — never at module load.
# ---------------------------------------------------------------------------
CHAIN_SIDECAR_URL: str | None = os.environ.get("CHAIN_SIDECAR_URL")
# Shared secret sent as X-Internal-Auth on every sidecar POST.
# Must match SIDECAR_AUTH_TOKEN in services/chain/.env. Unset = auth skipped.
CHAIN_SIDECAR_AUTH_TOKEN: str | None = os.environ.get("CHAIN_SIDECAR_AUTH_TOKEN")

# ---------------------------------------------------------------------------
# Session 23 — AuditLog HMAC chain
#
# AUDIT_CHAIN_HMAC_KEY — Secret key for HMAC-SHA256 chain on AuditLog entries.
#                        Must be set in production.
#                        If unset, a dev fallback is used with a startup warning.
#                        Rotate this key only with a full chain backfill —
#                        changing it invalidates all existing chain_hash values.
# ---------------------------------------------------------------------------
AUDIT_CHAIN_HMAC_KEY: str | None = os.environ.get("AUDIT_CHAIN_HMAC_KEY")

# ---------------------------------------------------------------------------
# Session 22 — Jurisdiction-gated architecture
#
# ACTIVE_JURISDICTIONS — comma-separated list of jurisdiction codes that are
#   active in this environment. The database (JurisdictionConfig.active) is the
#   source of truth; this env var is an OVERRIDE for testing only.
#   is_jurisdiction_active("fr") always returns True regardless of this setting.
#   Default: "fr" (France only, Phase 1).
# ---------------------------------------------------------------------------
ACTIVE_JURISDICTIONS: list[str] = os.environ.get(
    "ACTIVE_JURISDICTIONS", "fr"
).split(",")
