# RestAssured — Session Log

---

## Session 1 — Monorepo Bootstrap (2026-06-01)

**Commit:** `c749653`
**Branch:** `main`

**Completed:**
- pnpm + Turborepo monorepo, 6 workspace packages
- `apps/www` + `apps/app`: Next.js 16.2.6, Tailwind v4.3.0, App Router, TypeScript strict
- `api/`: Django 5.1.15 + DRF 3.17.1 + SimpleJWT + drf-spectacular, UserProfile/Role model,
  initial migration applied, `manage.py check` → 0 issues
- `services/chain/`: Node.js sidecar stub (Sessions 14–16 fill this)
- `packages/types`: VaultType, VaultRole, MandateType, UserRole enums + 8 feature flag keys
- `packages/ui`: Button + Card components (shadcn-style, cva-backed)
- `packages/crypto`: stub only — Session 4 builds this
- OpenFeature SDK wired end-to-end: Django `core/flags.py` (InMemoryProvider) +
  Next.js `FeatureFlags.tsx`. All 8 deferred-integration flags defined, all `false`
- CLAUDE.md with session scope index and crypto constraints

**Known deviations:**
- Postgres 14 in dev (spec targets 16). Functionally identical for Sessions 1–13.
  Upgrade before Session 14.
- `packages/crypto` stub only — no crypto libraries installed.
- shadcn/ui components written by hand (Button, Card); full registry in Session 3.

---

## Session 2 — Marketing Pages (2026-06-01)

**Branch:** `session/2-marketing-pages`

**Completed:**

- `apps/www/src/app/globals.css`: brand tokens added (`--ra-navy`, `--ra-sky`, `--ra-cream`,
  `--ra-navy-2`), mapped into Tailwind v4 `@theme`; `scroll-behavior: smooth`
- `apps/www/src/components/layout/Nav.tsx`: sticky top bar, logo wordmark, nav links
  (Familles / Notaires / Équipe), CTA → app.restassured.fr. Mobile: links hidden (Session 3 adds hamburger)
- `apps/www/src/components/layout/Footer.tsx`: dark navy footer, three-column layout
  (brand, product links, legal links + disclaimer)
- `apps/www/src/app/layout.tsx`: Nav + Footer wired; OpenGraph + metadataBase set
- `apps/www/src/app/page.tsx`: Full homepage — hero (navy, dual CTA), trust bar, how-it-works
  (scroll target `#comment-ca-marche`), vault type cards with pricing, security/technical trust
  section, household CTA ("Et votre conjoint(e) ?")
- `apps/www/src/app/familles/page.tsx`: 4 high-urgency segments (blended family, unmarried couple,
  stale beneficiaries, self-employed), how-it-works, vault matcher, Heartbeat explanation,
  pricing table, 5-question FAQ grounded in USER-RESEARCH objections, bottom CTA
- `apps/www/src/app/notaires/page.tsx`: B2B hero (4-6h → <30 min), ROI Calculator (client
  component), pre-filled case file checklist, Ciclade demo (sample data, "Démonstration" label),
  Plénitude honoraire explainer, partner sign-up form (mailto: → Session 6 replaces with API)
- `apps/www/src/components/notaires/RoiCalculator.tsx`: "use client" — 3 sliders
  (dossiers/mo, hours/dossier, rate €/h), live calculation, no backend
- `apps/www/src/app/equipe/page.tsx`: 4 team cards (Toyosi, Larry, Bunmi, CTO placeholder),
  Paris&Co incubateur section, company legal info card
- `apps/www/src/app/mentions-legales/page.tsx`: Standard French SAS mentions légales
  (éditeur, hébergement, propriété intellectuelle, responsabilité, cookies, droit applicable)
- `apps/www/src/app/politique-de-confidentialite/page.tsx`: GDPR-compliant privacy policy
  (data table with bases légales, encryption explanation, retention periods, user rights incl.
  Arweave cryptographic shredding note, sub-processors table)
- `apps/app/public/sw.js`: manual service worker — cache-first for `/_next/static/`,
  network-first with offline fallback for HTML routes, skips `/api/*`
- `apps/app/src/components/PwaRegistrar.tsx`: SW registration (production only)
- `apps/app/src/components/IosInstallBanner.tsx`: iOS Safari install instructions
  (Share → Add to Home Screen), sessionStorage dismiss, UA detection
- `apps/app/src/app/layout.tsx`: PwaRegistrar + IosInstallBanner wired

**Content decisions:**
- Copy grounded in USER-RESEARCH synthesis: protection outcomes ("protéger ce que vous avez
  construit") not legal categories ("succession planning"). Notaire as trust anchor surfaced
  in first paragraph on every page (9/10 profiles unprompted).
- Ciclade demo clearly labelled "Démonstration — données fictives". Live CDC integration in v2.
- Partner sign-up form uses mailto: (placeholder). Session 6 replaces with Resend/DRF endpoint.
- privacy@restassured.fr noted as placeholder not yet operational — deferred-items gate.

**Deferred to Session 3:**
- next-intl i18n routing (flat French routes used for now)
- Full shadcn component library pass
- Animations and transitions
- Nav hamburger menu for mobile
- Transparent-to-white nav scroll effect
- SVG logo (wordmark used)
- Team photos (initial avatar used)

---

## Session 3 — Brand System Pass (2026-06-02)

**Commits:** `98aaa6b`, `e775b8b`, `623e3d1`
**Branch:** `session/3-brand-system`

**Completed:**

- `packages/ui/src/styles/tokens.css`: canonical brand token file — forest green (`#0f1a0a`),
  amber (`#c4a050`), ivory (`#e8d9b0`), parchment (`#f9f6f0`), dark-1/dark-2, sky + opacity
  steps + border vars. Both apps import via `@restassured/ui/styles/tokens.css`.
- Both apps: new Tailwind `@theme` tokens (`ra-forest`, `ra-amber`, `ra-ivory`, `ra-parchment`,
  `ra-sky`, `ra-dark-1`, `ra-dark-2`, `ra-navy`); backward-compat aliases preserved.
- `apps/www/src/app/layout.tsx`: Playfair Display + Cormorant Garamond via `next/font`,
  wrapped in `MotionConfig reducedMotion="user"` (WCAG-compliant).
- `next-intl` routing: `routing.ts`, `request.ts`, `messages/fr.json`, `next.config.ts`
  `withNextIntl`; all pages moved to `app/[locale]/` with `setRequestLocale`;
  `localePrefix "never"` keeps URLs clean (no `/fr/` visible).
- Motion layer (`apps/www`): `FadeUp`, `StaggerIn`/`StaggerItem` components.
- Interactive sections (all `"use client"`, `page.tsx` stays server):
  - `HeroHeadline`: 3-line stagger y:20→0, spring stiffness:60 damping:20
  - `HowItWorksCards`: whileInView per card, badge delay +0.15
  - `TimelineSection`: 5-step post-mortem flow; dot scale:0→1, SVG pathLength:0→1,
    detail card animates on active change
  - `VaultCardsSection`: fade-up stagger 0.08s/card, whileHover scale:1.02
  - `HeartbeatSection`: click-to-verify fingerprint pulse, border → amber on confirm
  - `FaqAccordion`: AnimatePresence height:0→auto, chevron rotate 0→180°
- Homepage section order: hero → trust bar → how it works → timeline → vault cards →
  couple → heartbeat → security → FAQ
- Nav: forest green bg, Cormorant amber wordmark, sky CTA, mobile hamburger (AnimatePresence
  dropdown), scroll-driven backdrop-blur via `useEffect` + direct DOM mutation (no re-renders)
- Vault names updated per SPEC §5: Joint→Conjoint, Family→Proches, Guardian→Protection (€220)
- `/equipe`: three founders only, no CTO placeholder; SAS RestAssured
- Footer: FCDDV + Plénitude + SAS legal chips
- `apps/www` build: all pages SSG, TypeScript clean, exits 0
- Design review pass (`623e3d1`): spring physics tuned, GPU hover (`will-change:transform`),
  CTA press states (`active:scale-[0.97]`), eyebrow copy, Phosphor icon swap

**Decisions:**
- Tokens canonical in `packages/ui`, not per-app — single source of truth across www + app.
- `MotionConfig reducedMotion="user"` at root catches all motion components globally.
- SVG logo deferred — text wordmark `Rest<span amber>Assured</span>` pending design decision.
- Team photos deferred — placeholder avatars used.

---

## Session 4 — Crypto + Vault Selector (2026-06-04)

**Commits:** `859c4ee`
**Branch:** `session/4-crypto-vault-selector`

**Completed:**

- `packages/crypto/src/index.ts`: full implementation
  - `split(secret, n, threshold)` + `combine(shares)` — Shamir 2-of-3 via `shamir-secret-sharing`
    (Cure53 + Zellic audited)
  - `derive(password, salt, opts)` — Argon2id KDF via `@noble/hashes` (t=3/m=64MiB/p=4 default)
  - `encrypt(key, plaintext)` + `decrypt(key, ciphertext)` — AES-256-GCM via WebCrypto
  - `randomBytes(n)` — `crypto.getRandomValues`
  - `packages/crypto/tsconfig.json`: `lib: ["DOM"]` for WebCrypto types
- `apps/app/src/components/vault/VaultTypeSelector.tsx`: 4 vault cards (Solo / Conjoint /
  Proches / Protection), amber border + scale on select, AnimatePresence CTA reveal,
  MJPM advisor mailto route
- `apps/app/src/lib/auth.ts`: in-memory token scaffold, silentRefresh, postLogin/postLogout
  pattern (endpoints wired in Session 6)
- `apps/app/src/app/[locale]/connexion/page.tsx`: FranceConnect button (disabled, Session 6),
  titled CTA tooltip
- `apps/www/src/app/[locale]/partenaires/mjpm/page.tsx`: B2B landing for mandataires
  (MJPM/habilitation/tutelle), per-ward pricing, dashboard overview, mailto CTA
- Nav: AnimatePresence mobile dropdown with height/opacity exit animation
- `whileInView` margin `-50px` added to all viewport instances (HowItWorksCards, TimelineSection)

**Security constraint enforced:**
- `packages/crypto/` is the only place in the monorepo that imports cryptographic libraries.
- `/ultrareview` required before merging this package to main — noted in commit message.

**Deferred (GDPR audit findings):**
- 3 blocking gaps before pilot: notaire DPA, Art. 14 beneficiary notice, Art. 13 privacy
  policy completeness. Addressed in Session 5.

---

## Session 5 — Copy Audit + GDPR Legal Templates (2026-06-04)

**Commits:** `f481b1f`
**Branch:** `session/4-crypto-vault-selector`

**Completed:**

- Copy (5 priority changes, `page.tsx`):
  - Vault Solo: strip Shamir/Shard C jargon → outcome language
  - Vault Conjoint: remove "Sequential Release", union-libre urgency lead
  - Step 02: expand FCDDV on first use, remove "Shard C"
  - Security H2: → "Même nous ne pouvons pas lire votre testament"
  - Hero subhead: → "Vos proches reçoivent ce que vous leur avez destiné"
- `docs/legal/notaire-dpa-template.md`: Art. 28 DPA (FR+EN parallel), Shard C retention
  clause, notaire-as-processor obligations. DRAFT — requires legal counsel before use.
- `docs/legal/art14-beneficiary-notice.md`: <200-word Art. 14 email template for designated
  beneficiaries, legitimate interest basis, CNIL rights. DRAFT.
- `apps/www/src/app/[locale]/conditions-generales/page.tsx`: CGU — 11 articles, account
  creation, vault deletion + cryptographic shredding Art. 17 RGPD note, governing law
  (Tribunal judiciaire de Paris). Draft disclaimer on-page.
- `apps/www/src/components/layout/Footer.tsx`: CGU link added
- `apps/app/src/lib/api.ts`: `apiFetch` with 401 → silentRefresh → single-retry pattern
- `apps/app/src/lib/auth.ts`: architecture comment (no-Clerk rationale: EU-hosted, GDPR
  sub-processor risk, FranceConnect compatibility)
- `docs/marketing/video-brief.md`: 60s founder-to-camera brief, 8-beat FR script, filming
  checklist

**Decisions:**
- No Clerk/Auth0/external auth provider — Django + SimpleJWT with HttpOnly cookies (EU-hosted,
  no sub-processor risk, FranceConnect-compatible).

---

## Session 6 — Auth Wiring + Mobile Carousel + Admin Invite (2026-06-04)

**Commits:** `37e8d1d`, `02e434f`
**Branch:** `session/4-crypto-vault-selector`

**Completed:**

- Vault tier architecture (`37e8d1d`): removed Proches, renamed Conjoint → À deux (€250 for
  two), added MJPM (Sur devis) as outlined B2B card. Synced across www, app, familles, types.
- Mobile carousel (`VaultCardsMobile.tsx`): Embla carousel, 85vw cards, reactive pagination
  dots (Embla `select` event), spring entrance animations. Desktop: unchanged 4-col grid.
- Full auth wiring (`apps/app`):
  - `AuthContext.tsx`: loading state, silentRefresh on mount, login/logout actions
  - `middleware.ts`: refresh_token cookie check → redirect to /connexion, intl-aware
  - `connexion/page.tsx`: live form, `postLogin` → `login()` → dashboard
  - `dashboard/page.tsx`: email display, 4-step vault progress indicator, logout
  - `[locale]/layout.tsx`: wrapped in `<AuthProvider>`
- Django admin invite (`api/`):
  - `AdminInvitation` model: UUID token, 72h expiry, `used` flag
  - `create_and_send_invite()`: Resend email + console fallback in DEBUG
  - `invite_views.py`: GET renders HTML form, POST sets password + creates UserProfile
    (ADMIN_STAFF) + marks used + logs in → /admin/
  - `AdminInvitationAdmin` + `send_admin_invite_action` on User admin
  - Migration `0002_admininvitation.py`
- Trust strip (`TrustStrip.tsx`): CSS `@keyframes` marquee 30s, hover-pause,
  amber chips on forest-green bg. Inserted above hero section.
- Copy pass: À deux pricing/desc, MJPM outcome language, 5 HIGH jargon items resolved.

---

## Session 6b — Hardening, A11y, Tests (2026-06-05 → 2026-06-06)

**Commits:** `76446b8`, `95b2394`, `efe19d6`, `b7639a2`, `eb8a59b`, `1fc03a1`, `f657634`, `02655b9`
**Branch:** `session/4-crypto-vault-selector`

**Completed:**

GDPR remediation:
- DPA: Art. 28(3)(f) DPIA-assistance clause, Art. 30 RoPA note
- Art. 14 notice: added recipients (notaire), specific legitimate interest, restriction right
- Privacy policy: Art. 22 automated-decision disclosure, dpo@ mailbox, Backblaze EU entry
- CGU: cross-link to Politique de confidentialité
- `docs/legal/gdpr-gap-register.md`: 17 findings tracked (8 fixed, 4 deferred to named
  sessions, 3 require counsel). Known open item: crypto-shredding as Art. 17 erasure
  (EDPB 02/2025 examines; requires legal counsel — do not claim compliance until confirmed).

Security hardening (code-review ultra findings):
- `CookieTokenObtainPairView` / `CookieTokenRefreshView` / `LogoutView`: HttpOnly refresh
  cookie, refresh stripped from body, rotation on refresh, cleared on logout
- Invite flow: refuses 400 if user already exists (no password hijack vector)
- Invite resend: `created_at = timezone.now()` — 72h window actually restarts
- `send_admin_invite` management command (CLI fallback for invite creation)
- CSRF token embedded in set-password form (was 403-blocked in production)
- `SITE_URL` setting for invite links
- CORS production default: `app.restassured.fr,restassured.fr` (was empty string → `['']`)
- `AUTH_COOKIE_DOMAIN` setting + `.env.example` placeholder

Build/lint green:
- Removed redundant `proxy.ts` (Next.js 16 middleware/proxy conflict)
- Disabled `react/no-unescaped-entities` (noise for FR copy)
- Converted internal `<a>` → `<Link>`, removed unused imports

A11y:
- `useReducedMotion()` gates all `motion/*` entry animations (FadeUp, StaggerIn,
  TimelineSection, VaultCardsSection, HeartbeatSection)
- Focus rings: `focus-visible:ring-2` on all interactive elements; ring color
  `ra-forest` on light backgrounds (WCAG 2.4.11 ≥3:1), `ra-amber` on dark
- Trust strip: `prefers-reduced-motion` → `animation: none`; symmetric
  `inline-flex` + `mx-2` chip spacing for seamless -50% loop seam
- Heartbeat: idle continuous pulse `scale:[1,1.04,1] repeat:Infinity`, disabled
  under reduced-motion; button size increased (h-36 w-24 → sm:h-44 sm:w-28)
- MJPM mobile card background: `#1a2410` (was transparent on dark bg)

Tests:
- `packages/crypto/src/__tests__/crypto.test.ts`: 16 vitest tests — randomBytes,
  split/combine round-trips, threshold enforcement (RangeError <2), Argon2id
  determinism + salt-sensitivity, AES-GCM tamper detection + wrong-key rejection,
  E2E vault key split→combine→decrypt
- `api/core/tests.py`: 3 Django TestCase classes — `CookieAuthTest` (HttpOnly cookie,
  refresh not in body), `InviteHijackTest` (400 on existing user),
  `InviteExpiryResetTest` (created_at resets on resend)

Nav layout:
- Wordmark extracted from pill → standalone far-left `<Link>` (`pointer-events-auto`)
- Header: `flex items-center justify-between px-6 py-4`
- Pill: `hidden md:flex` — nav links + CTA only
- Mobile dropdown: `absolute top-full right-4 mt-2` (anchored to right)

**Open items for next session:**
- Visual QA pass (Playwright blocked — missing `libnspr4`/`libnss3` system libs in
  this WSL environment; requires `sudo apt-get install libnss3 libnspr4 libasound2`)
- Aura design reference files (Cedar Lodges + SourceFuse Archival) — user to re-share
  attachments; store in `docs/design/`
- Session 7: Vault onboarding wizard (`apps/app`)

---

## Session 4b — Design Synthesis + MJPM Scoping (2026-06-06)

**Commits:** `12f344e`, `6c7cba7`
**Branch:** `session/4-crypto-vault-selector`

**Completed:**

Nav + vault card polish (commit `12f344e`):
- Three-zone nav: wordmark far-left, links pill `absolute left-1/2 -translate-x-1/2`
  (perfectly centred), CTA `ml-auto` standalone far-right; `h-14` height
- Vault cards: `rounded-xl` (12px) on both desktop grid and mobile carousel
- MJPM routing: `mailto:` → `/partenaires/mjpm` in `VaultCardsSection`,
  `VaultCardsMobile`, and `VaultTypeSelector` (app)
- MJPM in nav as fourth link; `/partenaires/mjpm` page created with €29/ward pricing
- Hero subhead: `"Une fois."` → `"Transmission incluse à vie."` (plain text)
- Security card 3 body: shortened to "Votre notaire détient sa clé. Votre coffre vous survit."

Design synthesis from 14 reference sites (Mercury, Stripe, Pitch, Ledger, Framer,
Clerk, Doctolib, Monocle, Patek, Cartier, Linear, Liveblocks, Resend, Qonto):
- Mercury: product mock floats on dark bg with radial glow — applied to couple section
- Pitch: featured tier gets warmer background (not a badge) — applied to À deux
- Liveblocks/Ledger: ≤2-line card bodies — applied to all 3 security cards
- Qonto: full site scraped (homepage, pricing, security, invoicing, open-an-account);
  key patterns: trust scores above fold, add-ons below tier cards, feature list
  in expandable rows

Design changes (commit `6c7cba7`):
- Couple section mock vault card: `#1a2410` container box removed; data floats on
  ra-forest with `radial-gradient(ellipse 320px 240px, rgba(196,160,80,0.07))` glow
- À deux tier: `urgent: true` → warmer `#1f2d14` bg on desktop + mobile (vs `#1a2410`)
- Security card bodies trimmed to ≤2 lines each

MJPM product scoping decision:
- **Should RA offer Proxima-style case management? → Later.**
  Proxima (case scheduling, court reports, admin tracking) and RA (cryptographic vault,
  FCDDV transmission, notaire key ceremony) solve different problems. Position as
  complementary: MJPMs use Proxima to run their practice + RA for the transmission vault.
  Adding case management before the vault is proven would be premature scope expansion.
  Revisit after strong MJPM pilot traction.

**Known open items:**
- Playwright blocked: missing `libnspr4`/`libnss3`/`libasound2` — user to
  `sudo apt-get install libnss3 libnspr4 libasound2`
- MJPM pricing (€29/ward/year): set without a valid comparable benchmark —
  transmission vault is a distinct value from case management; revisit once
  pilot data available
- Session 7: Vault onboarding wizard (`/coffre/nouveau` in `apps/app`)
