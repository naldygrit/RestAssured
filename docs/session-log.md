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
