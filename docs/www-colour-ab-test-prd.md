# PRD — www Colour-Register A/B Test (dark vs light)

**Status:** ready-for-agent · **Branch:** `session/13-death-trigger` is parked — do NOT push
**Area:** `apps/www` (marketing site) · **Created:** 2026-06-22

## Problem Statement

The RestAssured marketing site currently ships in a single dark colour register
(forest background, ivory/gold text). We believe a lighter, parchment-based
register — the one explored in the Figma Make prototype — may convert visitors
better (warmer, less funereal, more "notarial/premium-stationery"). We don't
know which register converts better, and we don't want to guess. We want real
data from real visitors, with confidence that any difference is caused by the
colour register and nothing else.

## Solution

Run a clean A/B experiment on the homepage that holds **everything constant
except colour register**:

- **Control (A):** the current dark register.
- **Variant (B):** a light register using the Figma palette
  (bg `#F5F0E8`, text `#1C1917`, surface `#FAFAF7`, brand/wordmark `#1B4332`
  ra-forest, accent amber, border forest @15%).

Same copy, same sections, same layout, same components — only the colour tokens
differ. Visitors are bucketed 50/50; we measure primary-CTA conversion. Because
the site has no theming layer today (colours are hardcoded inline), the variant
cannot be built without first tokenising colour. That tokenisation is a net win
regardless of which register wins.

## User Stories

1. As a cold visitor, I want the page to render in its assigned register with no
   flash of the other register, so that my first impression isn't a jarring flicker.
2. As a visitor in the control bucket, I want to see exactly today's dark site,
   so that the control is a true baseline.
3. As a visitor in the variant bucket, I want a coherent light register where
   every surface, text tone, border, and accent is intentional (not a half-themed
   page), so that the variant is a fair test of the idea.
4. As a returning visitor, I want to stay in the same bucket across visits, so
   that my experience is consistent and the data isn't polluted.
5. As a visitor on either register, I want the RestAssured wordmark legible and
   on-brand — ivory/gold on dark, ra-forest on light — so that the brand reads
   correctly in both.
6. As a visitor using a screen reader or high-contrast mode, I want both registers
   to meet WCAG AA contrast, so that neither variant degrades accessibility.
7. As a visitor on mobile, I want the assigned register applied identically on the
   carousel/mobile components, so that the test is consistent across breakpoints.
8. As a product owner, I want the experiment wired to PostHog with a primary CTA
   metric, so that I can read a statistically meaningful result.
9. As a product owner, I want secondary metrics (vault-card clicks, scroll depth,
   bounce), so that I understand *why* a register wins, not just that it did.
10. As a product owner, I want to kill or ship either variant via a flag without a
    code deploy, so that I can act on the result quickly.
11. As an engineer, I want a single semantic token layer so that future colour
    changes happen in one place, not across ~13 components.
12. As an engineer, I want the dark token values to reproduce the current site
    pixel-for-pixel, so that tokenisation is provably non-breaking before the
    variant exists.
13. As an engineer, I want the light token values centralised, so that adjusting
    the variant palette is a token edit, not a component sweep.
14. As an engineer, I want the variant decided server-side, so that SSR output
    already carries the correct `data-theme` and there is no hydration mismatch.
15. As a designer, I want the open accent decision (keep `#c4a050` gold vs adopt
    Figma `#D97706` amber in light mode) made explicitly, so that the test isolates
    the variable we intend.

## Implementation Decisions

**Seams (highest-level, prefer existing):**

- **Token seam — `apps/www/src/app/globals.css`.** The existing Tailwind v4
  `@theme inline` block is the single highest seam. Introduce semantic tokens
  (`--ra-bg`, `--ra-surface`, `--ra-text`, `--ra-text-muted`, `--ra-border`,
  `--ra-accent`, `--ra-logo`, …) layered *over* the existing brand constants.
  Dark values on `:root`; light values on `[data-theme="light"]`.
- **Application seam — `<html>` element in the root layout.** A single
  `data-theme` attribute flips the whole register. No per-component theme logic.
- **Variant seam — the existing OpenFeature/PostHog flag layer** (wired in
  Session 1). One flag `www-colour-theme` resolved server-side in the root layout;
  its value sets `data-theme` before paint.

**Phases:**

1. **Tokenise (foundation).** Define the semantic token set. Dark values must
   reproduce the current site exactly (regression-safe). Light values from the
   Figma palette. Add `--ra-logo` (ivory/gold dark → ra-forest light).
2. **Migrate the merged page.** The homepage is an *alternating dark/light band*
   rhythm — dark bands (Hero, Couple, Trust, Timeline, Close CTA) over a
   parchment body, interleaved with already-light bands (How, Heartbeat). The
   light register flips those dark bands to light (uniform-light page); the
   light bands are unchanged. The **Footer is an always-dark anchor** — it keeps
   the forest register in both variants via `data-theme="dark"` (an element-level
   opt-out of the flip), a deliberate design decision. So the semantic tokens are **band-scoped**
   (`--band-bg`, `--band-text`, `--band-text-muted`, `--band-border`, `--band-logo`)
   applied to the dark-band sections — NOT a single global `--ra-bg`. In the dark
   register `--band-bg`=forest/`--band-text`=ivory; in the light register they
   resolve to parchment-ivory/forest (i.e. the same values the light bands already
   use). Replace hardcoded inline `rgba(...)` / hex / `bg-ra-forest` usages in the
   ~13 homepage components with these tokens. No copy/layout/section changes.
3. **Wire the A/B.** Resolve `www-colour-theme` server-side → `data-theme` on
   `<html>` (SSR, no flash). Bucket 50/50, sticky per visitor. Primary metric:
   primary-CTA click. Secondary: vault-card clicks, scroll depth, bounce.

**Open decision (resolve before Phase 2):** light-mode accent — keep our
`#c4a050` gold (purest register-only test) **or** adopt Figma `#D97706` amber
(true "Figma light" but adds an accent-hue variable). Recommendation: keep gold
for a clean single-variable test; A/B the amber separately later if desired.

## Testing Decisions

- **Good test = external behaviour, not implementation.** Assert rendered colour
  *roles* and the `data-theme` contract, not specific hex values scattered in JSX.
- **Tokenisation regression (Phase 1):** visual/DOM check that the dark register
  is unchanged after migration — the existing Playwright visual pass over the
  homepage is the prior art; capture before/after on `data-theme` unset.
- **Variant coherence (Phase 2):** Playwright screenshot of the homepage under
  `data-theme="light"` — no dark-on-dark or unthemed islands.
- **No-flash (Phase 3):** assert SSR HTML already contains the resolved
  `data-theme` (server-rendered), so there is no client-side theme swap.
- **Flag behaviour (Phase 3):** control bucket renders no `data-theme` (or
  `dark`); variant bucket renders `light`; bucket is sticky across requests.
- **Accessibility:** automated contrast check (AA) on both registers.

## Out of Scope

- Copy, section, or layout changes of any kind (would contaminate the variable).
- Theming `apps/app` (the vault PWA) — homepage only.
- A user-facing theme toggle / dark-mode preference — this is an experiment, not
  a feature; no `prefers-color-scheme` switch in v1.
- Theming interior marketing routes (`/coffres`, `/notaires`, `/decouvrir`, etc.)
  — the experiment runs on the homepage (the merged page) only; interior routes
  follow once a register wins.
- A second variable (the amber-hue test) — deferred.

## Further Notes

- The Figma prototype already ships a full semantic token system in its
  `globals.css` (`--background`, `--foreground`, `--card`, `--primary`, `--accent`,
  `--border`, …) — it is the reference for the light token values and validates
  the token approach.
- Phase 1 is independently valuable: even if the test is never run, a token layer
  removes ~13 components' worth of hardcoded colour debt.
- Branch is parked (counsel + lock gates) — land locally, do not push.
- Generate issues from this PRD via `to-issues` once an issue tracker is confirmed
  for the project (none configured at time of writing).
