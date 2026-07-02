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
