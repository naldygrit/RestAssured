# RestAssured — Session Handoff

> Claude Code reads this file at the start of every
> session. It is the single source of truth for
> project state. Update it at the end of every session
> before committing.

## Project

RestAssured — coffre-fort testamentaire numérique.
French digital succession vault, notaire-anchored.
Paris&Co Cohorte 2026. SIREN 102 783 156.
Team: Oluwatobi (CEO), Larry (CPO), Bunmi (CGO).

## Stack

Next.js 16 (apps/www — marketing site)
Django 5.1 + Postgres 16 (api/ — backend)
WebCrypto + Shamir 2-of-3 (key ceremony)
Stripe (payments — vault checkout + maintenance sub)
Arweave/Turbo (document archiving, live)
Monorepo: ~/code/restassured-s2
Python venv:
  /home/grit/code/restassured/api/.venv/bin/python3.12
Always cd to api/ before running manage.py commands.

## Current state

Sessions 1-19 complete.
Tests: 228 passing.
Head migration:
  0014_session19_notaire_directory_invite_checkout.
Last session (19) built:
  Notaire directory endpoint with city filter.
  ClientInvite model + token-based accept flow.
  GET /api/v1/notaires/directory/
  POST /api/v1/notaires/clients/invite/
  GET /api/v1/notaires/clients/invites/
  POST /api/v1/invites/{token}/accept/
  POST /api/v1/vaults/checkout/ (mode=payment)
  POST /api/v1/vaults/{vault_id}/maintenance/checkout/
    (mode=subscription)
  Webhook router extended — three branches:
    recovery_case_id → recovery fee handler
    vault_type (no recovery_case_id) → vault purchase
    subscription_type=maintenance → maintenance sub
  Stripe Connect transfer deferred (CSN clearance).
  plenitude_purchased field added to Vault.
  NotairePartner: city, departement, display_name,
    is_plenitude_capable fields added.

## Session roadmap

Session 20 — Solana/Anchor audit log (NEXT)
Session 21 — Solidity/Base AuditAnchor contract

Pending (not yet scheduled):
  www pricing audit — verify fr.json/en.json prices
    match locked pricing model across all pages.

## Key product decisions (locked)

Pricing model: one-time creation fee (€179 Solo /
  €299 À deux / €349 Proche) + optional annual
  Maintenance du coffre €69/year. No all-in
  subscription model. Decision from pricing council
  June 2026, recorded in PRODUCT.md.

Active-at-death policy: A vault created under the
  one-time model remains eligible for recovery and
  recovery fee collection regardless of maintenance
  subscription status, for the lifetime of
  RestAssured. See PRODUCT.md for full policy and
  engineering constraints.

Recovery fee: 1.5% of estate value, €300 floor,
  €5k cap. Paid from estate at death. Sole unlock
  for shard C release: RecoveryFee.paid = True.
  Never gated on subscription or maintenance status.

Plénitude: €100 one-time add-on, 100% to notaire,
  RA takes nothing. Stripe Connect transfer deferred
  pending CSN déontologie clearance (French avocat).
  Mandatory for Proche vault. Plénitude line item
  is built in checkout — Connect payout is TODO.

Concierge: €149 one-time. La Poste LReL subscription
  cancellation letters at death. NOT bank chasing.

Canal model: Solo / À deux / Proche (consumer).
  MJPM: €25/org/month + €2.50/ward/month (B2B).

Maintenance du coffre: €69/year. Consumer copy never
  says "Veille Testamentaire". Monthly heartbeat,
  NOT continuous monitoring.

## Stripe webhook routing (critical — do not break)

StripeWebhookView routes checkout.session.completed
by metadata key. All future checkout sessions must
follow this routing contract:
  recovery_case_id present → recovery fee payment
  vault_type present, no recovery_case_id → vault
    purchase (creates Vault + VaultOwnership)
  subscription_type=maintenance → MaintenanceSubscription
NEVER include recovery_case_id in vault or
maintenance checkout metadata.

## Pending legal hard stops (pre-production blocking)

1. Recovery fee classification — mandataires en
   successions scope, AMF/ACPR overlap, TVA treatment
   of 1.5% fee. French avocat required before first
   recovery case goes live.
2. Plénitude / CSN déontologie — notaire referral
   fee structure must be cleared before Stripe Connect
   transfer is built or notaire channel goes live.
3. Active-at-death policy — avocat confirmation
   required before production. Internal policy
   written in PRODUCT.md, needs legal sign-off.

## Key technical facts

Death trigger state machine: LIVE → HALF_TRIGGERED
  (À deux only) → FULLY_TRIGGERED → CLOSED.
  Solo/Proche skip HALF_TRIGGERED.

Shard model: Fragment A = user device, Fragment B =
  RestAssured server, Fragment C = notaire.
  Two of three needed to decrypt. Heir never holds
  a fragment. can_release_shard_c() in
  api/core/services/recovery.py.

Arweave wallet: services/chain/arweave-wallet.json
  (gitignored). Fund at turbo.ar.io before vault
  creation goes live (~$20).

Concierge letters: La Poste LReL (not LRE).
  Mock mode when LA_POSTE_API_KEY not set.

INSEE ingestion: python manage.py ingest_insee_deaths
  Audit-flag only. Zero auto-trigger path.

ClientInvite: token = secrets.token_urlsafe(48),
  expires 30 days, unique per (notaire, email).
  Accept endpoint is public (token IS the credential).
  Password reset flow required for new users to set
  their password after invite acceptance.

Dev environment ports (pinned):
  apps/www  → localhost:3000 (next dev --turbopack)
  apps/app  → localhost:3001 (next dev --turbopack --port 3001,
    set in apps/app/package.json)
  Django    → localhost:8000 (manage.py runserver 8000)
  Start all: pnpm dev from monorepo root + separate
    Django runserver.

apps/app API proxy: next.config.ts has rewrites +
  skipTrailingSlashRedirect: true to forward /api/*
  to http://localhost:8000/api/*. Django setting
  APPEND_SLASH = False to avoid POST redirect errors.
  apps/app/src/middleware.ts returns NextResponse.next()
  for /api/ paths — bypasses next-intl middleware so
  rewrites are reached.

Login serializer: CustomTokenObtainPairSerializer
  overrides __init__ to make 'username' optional and
  accepts 'email' field — maps email → username in
  validate(). Frontend sends email, not username.

apps/www uses src/proxy.ts (not src/middleware.ts) for
  next-intl locale routing. Do not create middleware.ts
  in apps/www — it conflicts.

Dashboard at /dashboard redirects to /coffre/nouveau
  when user has no vault (button CTA). Full wizard
  lives at apps/app/src/app/[locale]/coffre/nouveau/.

Dev superuser: admin@restassured.fr / ra-admin-2026
  (local only — never commit credentials).

## End-of-session update instructions

At the end of every session, Claude Code must update
this file before the final commit:
1. Bump "Current state" — tests count, head migration,
   last session description.
2. Advance "Session roadmap" — mark completed, update
   NEXT pointer.
3. Add any new locked decisions to "Key product
   decisions."
4. Add any new legal hard stops.
5. Add any new technical facts future sessions need.
Do not remove existing content unless superseded.
