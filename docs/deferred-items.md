# RestAssured — Deferred Items

Canonical source for work that is known, scoped, and intentionally deferred.
Items are grouped by area. Update this file as dependencies are resolved — do
not rely on memory across sessions.

See `docs/session-log.md` for what has been built. See `SPEC.md` and
`CLAUDE.md` (Session scope index + OUT-OF-SCOPE list) for the full build
sequence and session gating.

---

## TOOLING / INFRASTRUCTURE

### Version control for `~/.claude/` global tooling

`~/.claude/` (hooks, skills, CLAUDE.md) has no version control since the
accidental `$HOME/.git` was removed 2026-07-02. The skill-write hook fix that
day (`~/.claude/hooks/intercept-skill-writes.sh`, see session-log
`Tooling/config — 2026-07-02 (cont'd)`, commit `45e92de`) is exactly the kind
of change that wants a diff trail — currently its only durable record is the
session log. Every future hook or skill edit lands with no rollback path and no
diff: trust the session log, or nothing.

**Action required (next time global tooling gets touched):** stand up a small,
deliberate dotfiles repo scoped to `~/.claude/` **only** — explicit allowlist
of `hooks/`, `skills/`, `CLAUDE.md`, `settings.json`, not the whole `$HOME`.
The scoping matters: the removed `$HOME/.git` was dangerous precisely because a
stray `git add` hashed home-dir contents (`.ssh`, `.aws`). A `~/.claude/`-only
repo with a strict `.gitignore` (or an allowlist-first `git add`) gives the
global tooling real history and rollback without re-creating that footgun.

---

## FRONTEND / WWW

### Extract a shared `useRovingFocus` hook (3 consumers)

Three `apps/www` components now carry a near-identical arrow-key roving-focus
keyboard handler, each added in place during the HeroUI-polish pass (see
session-log, and the in-code `NOTE` comments in each file):

- `apps/www/src/components/sections/FaqAccordion.tsx` — accordion triggers;
  arrow/Home/End move **focus only** (selection is independent).
- `apps/www/src/components/sections/AudienceSection.tsx` — 2 tabs;
  arrow/Home/End move focus **and** select (automatic activation).
- `apps/www/src/components/sections/TimelineSection.tsx` — 4 step tabs; same
  focus-and-select shape as AudienceSection.

The duplication crossed the "copied twice → extract" threshold at the third
consumer, but extracting mid-pass would have meant re-opening two
already-committed step files — deliberately deferred to keep each step's scope
clean (consistent with every other extraction call in the pass; Button was
extracted only because 22 consumers already existed).

**Design question to resolve first:** the accordion moves focus *only*, while
the two tab widgets move focus *and* change selection. A clean hook needs an
optional `onActivate?(index)` callback — pass it for the tabs (automatic
activation), omit it for the accordion. Confirm that single-axis variance
covers all three before generalising further (avoid designing options no
consumer needs).

**Action required (its own propose → diff → gate cycle, not a graft onto other
work):** add `apps/www/src/lib/useRovingFocus.ts` (local, not `packages/ui` —
no cross-app consumer yet), returning `{ refs, onKeyDown }` over an item count
with wrap + Home/End and the optional `onActivate`; retrofit all three files;
run `pnpm typecheck + lint + build`. Revisit a `packages/ui` home only when
apps/app needs the same behavior.
