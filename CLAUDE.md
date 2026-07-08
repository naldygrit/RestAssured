# RestAssured Project Guidelines

Extends `~/.claude/CLAUDE.md`. Rules here apply only in this repo. On conflict, project rules win.

---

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

---

## Karpathy rules — highest signal for this repo

**I. Read first** — before touching any file in `packages/crypto`, `api/core`, or auth flows, read it. Check what's already imported. Never reach for a library that's been replaced.

**V. Verification** — when fixing a bug in crypto, auth, or payout logic, write the failing test first, watch it fail, then fix. The test is the only proof you fixed the cause. If something in `packages/crypto` is hard to test, that is a design signal, not a skip.

**VII. Debugging** — read the full error and stack trace. Reproduce before changing anything. One change at a time. Never null-check an unexpected null in a Shamir or escrow path — find out why it's null.

**VIII. Dependencies** — every new package in `packages/crypto` or `api/` is permanent code you don't control. Check `@noble/hashes`, `@noble/ciphers`, `shamir-secret-sharing` before reaching for anything new. When you do add one, say why in the commit message.

**IX. Communication** — on any CAUTION task, say what you did and why. Flag concerns even when you did exactly what was asked. "I am not sure this endpoint is rate-limited" is useful; "I think this should work" is not.

**X. Common failure modes** — Kitchen Sink, Wrong Abstraction, Optimistic Path, Runaway Refactor. In this repo the most dangerous is Optimistic Path: the happy path works, the 400/500/revocation/timeout cases are TODOs. They are not optional on any auth, crypto, or payment endpoint.

---

## Session discipline

* Run `/plan-eng-review` at the start of every session before any code changes touching crypto or API architecture
* Run `/ultrareview` before any commit touching `packages/crypto`
* Run `/review` before every commit
* Run `/retro` at the end of every session and append to `docs/session-log.md`
* Use `/fast` for mechanical tasks (boilerplate, migrations, fixtures) to preserve token budget
* On session start: read CLAUDE.md, read SPEC.md, read last 5 entries in `docs/session-log.md`, run `git log --oneline -5`
* On session end: produce a concise session summary and append to `docs/session-log.md`

---

## Skills (RestAssured-specific — auto-use, no permission needed)

* copywriting + deai: any copy work on www pages — RestAssured voice, French legal register, `coffre-fort numérique` terminology
* improve-codebase-architecture: any structural refactor or new package addition
* to-prd + to-issues: any new feature scoping or session planning
* retro: end of every session, before writing the session log entry

Design bench (design-taste-frontend, emil-design-eng, high-end-visual-design, redesign-existing-projects) and the security audit bench (briiirussell suite + owasp-security) are global — see `~/.claude/CLAUDE.md`. No need to re-trigger here; they auto-fire on any design or auth/API/crypto work in this repo too.

---

## gstack skills (auto-use once installed at `~/.claude/skills/gstack`)

* `/plan-eng-review`: BEFORE starting any session that touches crypto, API architecture, or shared packages — lock the architecture before writing code
* `/review`: AFTER every feature, BEFORE every commit — required gate, not optional
* `/security`: AFTER Session 9 (Shamir), Session 11 (auth/JWT), Session 13 (Concierge/La Poste) — OWASP + STRIDE audit
* `/browse`: QA any www or app UI change in a real browser with screenshots
* `/freeze` + `/guard`: any session where multiple Claude instances may run in parallel (Sessions 9–13)
* `/retro`: end of every session alongside the retro skill
* `/ceo`: before adding any feature or scope change mid-session
* `/design-review`: after any visual change to apps/www or apps/app

---

## Standing rules (apply every session, no exceptions)

* Auto-use installed skills without asking permission (design bench and security bench are global — see `~/.claude/CLAUDE.md`)
* `pnpm lint + typecheck + build` must pass before any commit
* `/ultrareview` before committing any changes to `packages/crypto`
* `/plan-eng-review` before writing any code in a new session touching crypto or API architecture
* `/review` before every commit

---

## Security checklist (verify before every commit touching api/ or packages/crypto)

- [ ] Rate limiting applied to all authentication and key-operation endpoints (django-ratelimit or DRF throttle classes)
- [ ] No secrets, keys, or tokens in code, logs, or error messages — environment variables only
- [ ] All DRF API views have BOTH `get_queryset` ownership filtering AND `check_object_permissions` — defence in depth
- [ ] New endpoints return 404 (not 403) for resources belonging to other users — avoids leaking existence
- [ ] AuditLog entry created for every state-changing operation on Vault, Document, Beneficiary, ShareEscrow
- [ ] JWT (Session 11+): short-lived access tokens (15min max), rotating refresh tokens, httpOnly cookies
- [ ] Shamir endpoints (Session 9+): rate-limited, authenticated, audit-logged on every call, never log shard content
- [ ] ShareEscrow stores only `shard_hash` (SHA-256 hex, 64 chars) — never the shard itself
- [ ] `/ultrareview` passed before any `packages/crypto` commit

---

## Coding standards (verify before every commit)

- [ ] No hardcoded secrets, API keys, or credentials anywhere — fail at use, not at server start
- [ ] No hand-rolled crypto — audited SDKs only (`shamir-secret-sharing`, `@noble/hashes`, `@noble/ciphers`)
- [ ] TypeScript: no `any` types without explicit justification in a comment
- [ ] Django: every new model has `Meta` class, `__str__`, and readonly timestamps (`created_at`, `updated_at`)
- [ ] Django: migrations committed in the same commit as the model changes that require them — never separated
- [ ] React: no direct DOM mutation except in `useEffect` with cleanup — use refs + style for scroll handlers
- [ ] Motion: always import from `"motion/react"` not `"framer-motion"` — they are different packages
- [ ] CSS: use `ra-*` Tailwind tokens (`ra-forest`, `ra-amber`, `ra-parchment`, `ra-ivory`, `ra-sky`) — no raw hex in `className`, only in `style` prop where tokens don't exist
- [ ] Tests: every new API endpoint gets at least: success case, authentication required case, ownership/404 case, audit log created case
- [ ] Zone.Identifier files: never commit — add `*.Zone.Identifier` to `.gitignore` if found

---

## Design locks (do not propose alternatives unless asked)

* Color system: forest green / sky / amber three-layer — use `ra-*` tokens only
* Typography: Playfair Display (display) / Geist (body) — locked
* Terminology: `"coffre-fort numérique"` / NF203 language — fixed, not up for rephrasing
* When building new packages/ui components, consult HeroUI's source
  (via Context7, library ID `/llmstxt/heroui_react_llms_txt` — v3) for
  compound-component structure and React Aria accessibility patterns.
  Port the pattern by hand into ra-* tokens — never install
  @heroui/react as a dependency.

---

## Canonical folder structure (do not create directories outside this map without approval)

```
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
```

---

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
