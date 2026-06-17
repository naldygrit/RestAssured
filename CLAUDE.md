# RestAssured — Project Context for Claude Code

## What this project is

RestAssured is a Smart Will Vault that orchestrates the transmission of personal
legacies in France. A cryptographic protocol (WebCrypto + Shamir 2-of-3 + ERC-4337
+ Arweave + ZK commitments + L2 audit anchoring) wrapped in a notaire-anchored
legal product. Full spec: `SPEC.md` (v1.1, 1,087 lines).

## Build philosophy — non-negotiable

**Integrators of audited cryptography, never authors.**

All crypto operations use mature, audited SDKs:
- `shamir-secret-sharing` (Privy, Cure53 + Zellic audited) — Shamir 2-of-3
- `@noble/hashes` — Argon2id KDF
- `@noble/curves` — Pedersen commitments
- `snarkjs` + `circom` — Merkle tree commitments where needed
- Alchemy Account Kit / ZeroDev — ERC-4337 smart accounts

`packages/crypto/` is the only place in the monorepo that may import
cryptographic libraries. No other package writes crypto code.

Run `/ultrareview` before any commit that touches `packages/crypto/` or
`services/chain/`. No exceptions.

## Monorepo map

```
apps/www/       → restassured.fr        Next.js 16 marketing site
apps/app/       → app.restassured.fr    Next.js 16 vault PWA
api/            → api.restassured.fr    Django 5.1 + DRF + Postgres
services/chain/ → chain.restassured.fr  Node.js sidecar (Arweave, L2, ERC-4337)
packages/ui/    → @restassured/ui       shadcn/ui components + brand tokens
packages/types/ → @restassured/types    Shared TypeScript types + flag keys
packages/crypto/→ @restassured/crypto   Crypto primitives (Session 4+)
```

Python commands: `api/.venv/bin/python3.12 manage.py <command>`

## Session scope index

| Session | Area |
|---|---|
| 1 (done) | Monorepo bootstrap, Django skeleton, OpenFeature wired |
| 2 | Marketing pages (www): homepage, /familles, /notaires, /equipe, legal pages |
| 3 | Brand system + shared UI package refinement, PWA service worker |
| 4 | `packages/crypto`: WebCrypto AES-GCM, Argon2id KDF, Shamir 2-of-3 |
| 5 | Django models: Vault, VaultOwnership, Document, Beneficiary, ConditionalPermission, ShareEscrow, AuditLog, Identity |
| 6 | Auth flow: registration, login, email (Resend), Stripe Identity KYC, Stripe Connect notaire onboarding |
| 7 | Vault onboarding wizard — composable across all 4 vault types |
| 7b | Multi-owner mechanics: Joint co-signature, Family collaborators, Guardian operation |
| 8 | Beneficiary designation + Conditional Permission Logic matrix |
| 9 | Shamir key ceremony + first crypto integration |
| 10 | Notaire onboarding dashboard |
| 11 | Death declaration trigger + INSEE bulk file ingestion |
| 12 | Sorting Hat: post-mortem key release, pre-filled 2705-SD |
| 13 | Phase 4b: closure letters via La Poste API |
| 14 | Arweave document storage (services/chain) |
| 15 | L2 audit log Merkle root anchoring (Base/Optimism) |
| 16 | ERC-4337 smart account provisioning for heirs |
| 17 | Heir post-mortem access flow |
| 18 | ZK commitments for metadata integrity |
| 19 | Atomic Payout Escrow architecture (Lemonway/Mangopay) |
| 20 | Phase 4 reconciliation + notaire accounting |
| 21 | Notaire Pro subscription tier |
| 22 | End-to-end integration test of full crypto flow |
| 23 | Security audit documentation |
| 24 | Security audit by contracted French infosec consultant (€5-15K, non-skippable) |
| 25 | Soft launch prep |

## What is OUT OF SCOPE until named session

- **Arweave, Backblaze B2** — Session 14. Do not import arweave or ardrive-core-js before Session 14.
- **L2 / viem / blockchain writes** — Session 15.
- **ERC-4337, Alchemy Account Kit, ZeroDev** — Session 16.
- **PSP real money flows** (Lemonway/Mangopay) — Session 19+, gated on legal review.
- **Full document-level ZK proofs** — post-Series A. ZK commitments over metadata only in v1.
- **FranceConnect** — v1.1, post-DINUM Datapass approval.
- **DSP2 / AISP open banking** — v1.1, post-AISP partnership + ACPR counsel sign-off (UNSETTLED).
- **Capacitor native wrappers** — v1.1, Sessions 26-28.
- **Ciclade live CDC API** — v2, post-CDC partnership.
- **Genapi/iNot real API push** — v2, post-partnership.

If a request builds any of the above before its named session, push back and ask.

## Security non-negotiables

- Never write cryptographic primitives. Use the audited SDKs listed above.
- Never hardcode secrets, API keys, or credentials. Fail at use, not at server start.
- Defence in depth on every API view: `get_queryset()` filtering AND `check_object_permissions()`.
- CORS wildcard never acceptable when credentials are involved.
- Flag any security concern before implementing. If a security skill fires, read it before proceeding.
- Run `/ultrareview` before any commit touching `packages/crypto/` or `services/chain/`.

## Workflow

- Per-command-approval: present each command and wait for explicit approval.
- Full file review for load-bearing files (models.py, settings.py, flags.py, any crypto file) before writing.
- Python: `api/.venv/bin/python3.12 manage.py <command>` — shell activation does not persist.
- Postgres 14 in dev. Production target is Postgres 16. Upgrade before Session 14.
- Sessions append to `docs/session-log.md` (create this file in Session 2).
- Superuser creation: `api/.venv/bin/python3.12 manage.py createsuperuser`.

## Known deviations from spec

- **Postgres 14 in dev** (spec targets 16). Functionally identical for Sessions 1-13.
  Upgrade to PG16 before Session 14 (Arweave integration). See SPEC.md §7.2.
- **shadcn/ui components written by hand** in `packages/ui` (Session 1 baseline:
  Button, Card). Full shadcn registry used in Session 3 brand pass.

## Skills (auto-use, no permission needed)
- gdpr: any compliance, privacy, or legal document work
- eu-ai-act: any AI governance questions
- copywriting + deai: any copy work on www pages
- impeccable + design-taste-frontend + emil-design-eng + high-end-visual-design: ALL design work
- skillguard: before installing any new skill
- django-security + owasp-security + owasp-audit + api-audit + crypto-audit + secrets-audit: any auth, API, or crypto code
- security-scan + security-guidance: any deployment or infrastructure change
- council: any high-stakes architectural, legal, pricing, or sequencing decision
- improve-codebase-architecture: any structural refactor or new package addition
- to-prd + to-issues: any new feature scoping or session planning
- retro: end of every session, before writing the session log entry

## MCPs (auto-use)
- playwright: screenshots, E2E testing, visual pass after any www change
- firecrawl: web research (legal, notaire APIs, competitor analysis, regulatory)
- context7: library documentation lookups before using any new dependency

## gstack skills (auto-use once installed at ~/.claude/skills/gstack)
- /plan-eng-review: BEFORE starting any session that touches crypto, API architecture, or shared packages — run this first, lock the architecture before writing code
- /review: AFTER every feature, BEFORE every commit — required gate, not optional
- /security: AFTER Session 9 (Shamir), Session 11 (auth/JWT), Session 13 (Concierge/La Poste) — OWASP + STRIDE audit
- /browse: QA any www or app UI change in a real browser with screenshots
- /freeze + /guard: any session where multiple Claude instances may run in parallel (Sessions 9-13)
- /retro: end of every session alongside the retro skill
- /ceo: before adding any feature or scope change mid-session
- /design-review: after any visual change to apps/www or apps/app

## Standing rules (apply every session, no exceptions)
- Always web search before answering any technical, legal, or product question
- Always run full design bench on any visual work (impeccable + design-taste-frontend + emil-design-eng + high-end-visual-design)
- Auto-use installed skills without asking permission
- pnpm lint + typecheck + build must pass before any commit
- /ultrareview before committing any changes to packages/crypto
- Run /plan-eng-review before writing any code in a new session touching crypto or API architecture
- Run /review before every commit
- Per-command approval workflow — present plan, wait for explicit approval, never batch multiple operations without approval between them

## Security checklist (verify before every commit touching api/ or packages/crypto)
- [ ] Rate limiting applied to all authentication and key-operation endpoints (django-ratelimit or DRF throttle classes)
- [ ] No secrets, keys, or tokens in code, logs, or error messages — environment variables only
- [ ] All DRF API views have BOTH get_queryset ownership filtering AND check_object_permissions — defence in depth
- [ ] New endpoints return 404 (not 403) for resources belonging to other users — avoids leaking existence
- [ ] AuditLog entry created for every state-changing operation on Vault, Document, Beneficiary, ShareEscrow
- [ ] JWT (Session 11+): short-lived access tokens (15min max), rotating refresh tokens, httpOnly cookies
- [ ] Shamir endpoints (Session 9+): rate-limited, authenticated, audit-logged on every call, never log shard content
- [ ] ShareEscrow stores only shard_hash (SHA-256 hex, 64 chars) — never the shard itself
- [ ] /ultrareview passed before any packages/crypto commit

## Coding standards (verify before every commit)
- [ ] No hardcoded secrets, API keys, or credentials anywhere — fail at use, not at server start
- [ ] No hand-rolled crypto — audited SDKs only (shamir-secret-sharing, @noble/hashes, @noble/ciphers)
- [ ] TypeScript: no `any` types without explicit justification in a comment
- [ ] Django: every new model has Meta class, __str__, and readonly timestamps (created_at, updated_at)
- [ ] Django: migrations committed in the same commit as the model changes that require them — never separated
- [ ] React: no direct DOM mutation except in useEffect with cleanup — use refs + style for scroll handlers
- [ ] Motion: always import from "motion/react" not "framer-motion" — they are different packages
- [ ] CSS: use ra-* Tailwind tokens (ra-forest, ra-amber, ra-parchment, ra-ivory, ra-sky) — no raw hex in className, only in style prop where tokens don't exist
- [ ] Tests: every new API endpoint gets at least: success case, authentication required case, ownership/404 case, audit log created case
- [ ] Zone.Identifier files: never commit — add *.Zone.Identifier to .gitignore if found

## Canonical folder structure (do not create directories outside this map without approval)
apps/
  www/src/
    app/[locale]/          — page routes only, no business logic
    components/
      layout/              — Nav, Footer
      motion/              — FadeUp, ScrollReveal, MotionProvider
      sections/            — homepage + shared section components
      notaires/            — notaire-specific components (RoiCalculator etc)
  app/src/
    app/[locale]/          — vault PWA routes
    components/
      vault/               — vault-specific components
    providers/             — AuthContext, FeatureFlags
api/
  core/                    — models, views, api_views, serializers, tests, admin, permissions, urls, flags
  restassured_api/         — Django project settings, wsgi, asgi, urls
packages/
  crypto/src/              — crypto primitives only (randomBytes, split, combine, derive, encrypt, decrypt) — no business logic here
  types/src/               — shared TypeScript types and enums (vault.ts, user.ts, feature-flags.ts)
  ui/                      — shared React component library
services/
  chain/src/               — Arweave/chain sidecar only
docs/
  legal/                   — legal research documents
  marketing/               — marketing copy documents
  session-log.md           — append-only session log

## Blocked skills (do not install or reinstall)
- gstack (garrytan/gstack) — skillguard CRITICAL: data exfiltration (line 903), privilege escalation (line 451), obfuscated payload (line 577). Do not reinstall.

## Session discipline
- Run /plan-eng-review at the start of every session before any code changes touching crypto or API architecture
- Run /ultrareview before any commit touching packages/crypto
- Run /review before every commit
- Run /retro at the end of every session and append to docs/session-log.md
- Use /fast for mechanical tasks (boilerplate, migrations, fixtures) to preserve token budget
- On session start: read CLAUDE.md, read SPEC.md, read last 5 entries in docs/session-log.md, run git log --oneline -5
- On session end: produce a concise session summary and append to docs/session-log.md
