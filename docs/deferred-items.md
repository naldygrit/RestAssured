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

---

### Drop `${API_BASE}` prefix on the 3 cross-origin API callers (same class as B2)

`apps/app` mostly calls `apiFetch("/api/v1/...")` with **relative** paths, which
the `next.config.ts` rewrite proxies same-origin to Django (no CORS, first-party
cookie). Three callers instead prepend `${API_BASE}` where
`API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"`:

- `apps/app/src/components/vault/KycVerificationWidget.tsx`
- `apps/app/src/app/[locale]/verify-email/page.tsx`
- `apps/app/src/app/[locale]/coffre/nouveau/page.tsx`

**Same severity as B2, same failure mode.** `NEXT_PUBLIC_API_URL` is set nowhere
in the repo (no env example, no deploy config) and `NEXT_PUBLIC_*` inlines at
**build** time — so a production build defaults these three to
`http://localhost:8000`, which does not exist in the user's browser. This is the
exact bug B2 fixed for the server-side rewrite, still latent on the browser side.

**Fix (its own propose → diff → gate cycle):** drop the `${API_BASE}` prefix so
these three call relative `/api/*` like every other caller and ride the same
rewrite — do **NOT** set `NEXT_PUBLIC_API_URL`. Setting it would repoint the
browser cross-origin, reintroducing the CORS + SameSite-cookie coupling that D5
deliberately kept out of scope. Removing the prefix is strictly a
consistency/no-cross-origin change. After the change, `NEXT_PUBLIC_API_URL`
should be deleted entirely so the dead default can't mislead.

---

## API / BACKEND

### Vault-purchase webhook is not idempotent — Stripe redelivery duplicates a Vault

`_handle_vault_purchase_webhook` (`api/core/api_views.py`) calls
`Vault.objects.create(...)` unconditionally on every `checkout.session.completed`
it routes. Stripe delivers webhooks **at-least-once**, so a routine redelivery of
one paid vault-purchase session creates a **second** `Vault` + `VaultOwnership` +
`VAULT_CREATED` audit row for the same payment. Surfaced by the Kit Testament
whole-branch review (2026-07-08); it is **pre-existing** — the Kit branch did not
introduce it, and the Kit credit *redemption* embedded in this handler *is*
correctly idempotent (guarded by `redeemed_at is None` under
`select_for_update()`), so a redelivery does not double-redeem a credit; only the
Vault itself duplicates.

Not caught by tests today because SQLite is the test DB and the existing retry
test (`test_retry_does_not_double_redeem`) captures `Vault.objects.get(owner=user)`
*before* the second delivery and never re-asserts the count. On real Postgres a
later `.get(owner=user)` would raise `MultipleObjectsReturned`.

**Why deferred (not fixed in the Kit branch):** the proper fix is a schema change
to an existing money path — add `stripe_session_id` (unique) to `Vault`, a
migration, and switch the handler to `get_or_create(stripe_session_id=...)`,
matching the pattern `_handle_maintenance_webhook` (`update_or_create`) and the new
`_handle_kit_purchase_webhook` (`get_or_create`) already use. That is a distinct
CAUTION surface from Kit and was deliberately scoped out (user decision,
2026-07-08).

**Action required (own ticket):** add `Vault.stripe_session_id` (unique) +
migration; make vault creation `get_or_create`-keyed on it; strengthen
`test_retry_does_not_double_redeem` to assert `Vault.objects.filter(owner=user).count() == 1`
after the second delivery. Note the same handler's `user_id` lookup catches only
`(User.DoesNotExist, ValueError)` — add `ValidationError` there too for the
Postgres non-UUID case (the Kit handler's equivalent lookup was already hardened
this way in commit `d8543c7`).

---

## DEPLOY (production env config — stakes, not just var names)

`.env.example` records that these variables exist and what they're called;
this section records **what breaks silently if they're wrong**, because neither
of these errors the way a missing credential would. Same pattern as G1 and the
CUSTODY_DOWNGRADE alerting gap: the reference lives in `.env.example`, the stakes
live here.

- **`NUM_PROXIES` (from B3, commit `368a30e`):** must be set to the real
  trusted-proxy hop count in prod (Coolify/OVH edge — **verify the actual count,
  don't assume 1**). If left at the default `0`, the login throttle and audit-log
  IP silently key on the **edge server's own IP** instead of the real client IP —
  B3's spoof-resistance fix is defeated with no error, no warning, just a throttle
  that no longer does what it was built to do (and every request appears to come
  from one IP). This is the "looks fine, isn't" failure class the whole audit has
  been hunting.

- **`ARWEAVE_COUNSEL_CLEARED` (from G1, commit `376206e`):** must remain **unset**
  (mock mode) until counsel formally clears the GDPR/LIL right-to-erasure conflict
  (pre-Session-14 gate — memory: `gdpr-arweave-erasure-conflict`). Setting this
  flag is a **legal decision, not a deploy convenience.** Concrete risk to guard
  against: a future deploy hits G1's boot-refusal, doesn't understand why, and
  sets `ARWEAVE_COUNSEL_CLEARED=true` just to get the server running — silently
  bypassing the exact legal gate G1 exists to enforce, and committing the product
  to writing un-erasable personal data to a public ledger. **The deploy runbook
  must require explicit written counsel sign-off before this flag is ever set** —
  not "the server wouldn't boot otherwise." The boot-error message itself was
  hardened (commit below) to say this in the failure path, but the runbook is the
  real control.

---

## CRYPTO-CUSTODY (Shard B envelope — from B1, commit `024bf9a`, 2026-07-03)

Surfaced by the B1 substitute-review council. B1 itself is committed + tested
(451 green); these are the residuals it deliberately did NOT fold in.

### Elevated — re-run `/ultrareview` on quota reset (BLOCKER on "fully reviewed")

`024bf9a` shipped under a substitute review (DeepSeek R1 + full council + human)
because `/ultrareview` was hard-capped and OpenRouter credits were exhausted
mid-gate. **Re-run `/ultrareview` the moment quota resets; treat any finding as
a hotfix on `024bf9a`.** Until then the commit is "reviewed-by-substitute," not
"gate-passed."

### Code follow-ups (own propose → diff → gate cycle)

- **Wire `CUSTODY_DOWNGRADE` to real alerting BEFORE ship.** `shard_custody._warn_downgrade`
  logs ERROR when a dev-KEK blob is served while OKMS is live — an active
  custody downgrade. There is no alerting sink yet (no Sentry/monitoring — see
  the frontend/observability gap). A log line nobody watches is not "loud"
  enough for a prod custody downgrade. **Hard pre-ship item.**
- **Harden `_in_test` test-detection repo-wide.** `shard_custody._in_test` (and
  the identical `audit_chain._in_test`) use `"test" in sys.argv or "pytest" in
  sys.modules` to relax the prod fail-closed guard. It's element-match (not
  substring, so `test_x`/gunicorn/celery don't trip it) and mirrors the vetted
  audit_chain idiom — but a fragile heuristic gates a prod crypto invariant.
  Harden both call sites together.
- **Wrap decrypt crypto exceptions in `ShardCustodyError`.** Pre-existing: raw
  `InvalidTag`/`ValueError` from `AESGCM.decrypt` escape to callers instead of
  the domain error type (existing tamper tests assert generic `Exception`).
  Low-risk cleanup, not a B1 change.
- **(Optional) environment/identity binding in the AAD** (peer-review idea): add
  a vault-instance/environment id to the header so a dev→prod copy or
  wrong-backup restore fails closed deterministically. B1 already fails closed
  for dev blobs via the kek_id mismatch; this extends it to OKMS blobs sharing a
  key across environments. Revisit if multi-environment blob movement becomes real.

### Deploy contract (launch-blockers — NOT commit-blockers)

Before `rewrap_shards`/v3 runs against any environment holding real shards:
- **Quiescence** during migration (freeze shard writes / maintenance window).
- **"No old-format remains" startup/health gate** after cutover (bounded local
  `*.enc` glob makes this tractable — not an object-store enumeration problem).
- **Backup/restore non-regression** — a restore must not reintroduce v1/v2 blobs
  behind the migration.
- **Monitoring** for old-format detection, migration failures, and KMS/decrypt
  errors (depends on the alerting-sink item above).
- **Production-like crash rehearsal** of `rewrap_shards` (crash around the
  durable-replace path) before trusting it on irreplaceable data.

### Counsel (launch — beyond the existing GDPR×Arweave review)

From the B1 council's Regulator lens (treat specific article citations as
counsel *leads*, not verified law):
- **SecNumCloud / "cloud au centre" (real launch concern).** OVHcloud OKMS may
  NOT be SecNumCloud-qualified (only OVH Hosted Private Cloud is); Thales HSM
  US-component exposure could weaken the French-sovereign-KMS claim. Confirm
  OKMS qualification vs. the product's sovereignty positioning before launch.
- **GDPR pseudonymity of header metadata.** A per-user `OKMS_KEY_ID` + KEK
  fingerprint in each blob header may be pseudonymous personal data (CNIL/EDPB
  linkability); erasability is preserved by the erasable `.enc` local storage,
  but govern backups/logs retention. Fold into the existing GDPR×Arweave counsel
  item.
- **Notarial custody qualification.** RestAssured holding a server-side key
  fragment raises a séquestre/fiducie question (untested); consider a *rescrit*.
  Retention conflict already known: Code du patrimoine 75-yr (100 if minor
  children) notarial-act retention overrides GDPR erasure (Art 17(3)(b)).
- **Post-launch DORA + NIS2** dual-reporting if the service scales to
  institutional clients.
