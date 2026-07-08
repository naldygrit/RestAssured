# Kit Testament €79 — Design

**Status:** Approved for planning (brainstorming session, 2026-07-08)
**Context:** Adopted in principle by the 2026-07-07 pricing-ladder review (see `SPEC.md` §6, "Ladder decisions"), scoping deferred to its own session. This is that session.

## What it is

A standalone €79 entry product for people not ready to buy a full Coffre. A guided questionnaire generates a personalized *testament olographe* template plus an assurance-vie beneficiary clause template, delivered as a downloadable PDF, with a checklist for the physical steps (handwriting, then mailing the signed paper to a notaire for deposit, who can register it at FCDDV on request) that actually make it legal.

**Fully creditable toward any Coffre within 12 months** — the €79 comes off the vault price if the buyer later upgrades. Notaire/FCDDV fees are paid by the client directly and are never inside the €79. The word "kit" never appears on vault/Coffre pages (naming firewall, already locked).

## Why this scope, and why now

The Coffre marketing pages already promise "Modèle de testament olographe personnalisé" as included — but no template-generation logic exists anywhere in the codebase yet. This session scopes and builds that engine for Kit specifically. **Reusing the same engine inside the Coffre dashboard later is a real, noted opportunity — not part of this build.** Don't let it creep in.

## 1. Product & legal shape

The core legal fact shaping everything else: under Code civil Article 970, a *testament olographe* must be entirely handwritten, dated, and signed by the testator. **The PDF Kit delivers is a template to copy by hand, not the legal document itself** — a typed page has zero legal force even if signed. This is the opposite of Farewill's UK model (PDF → print → sign with witnesses → the PDF-derived paper *is* the will); worth being explicit about since it's the natural reference point and doesn't transfer.

The existing legal disclaimer already lives in `fr.json` ("Un testament numérique est-il valide en France ?") and must be reused verbatim on the Kit delivery page, not rewritten.

After download: a checklist for next steps — mail the signed paper to a notaire for deposit, who registers it at FCDDV on request. Checked against `SPEC.md` (§2.3, and the existing pre-paid-mail-to-notaire mechanism already described there): **only a notaire can register at FCDDV** — the original phrasing ("mail-in FCDDV registration, and/or notaire deposit") wrongly implied these were two independent, separable paths; they're one mechanism, not two. No bundled notaire appointment (that's Plénitude's job).

## 2. Checkout & account flow

**Guest checkout** — email + payment only, no signup form first. New `KitCheckoutView`, Stripe Checkout Session in `payment` mode, mirroring `VaultCheckoutView`'s existing pattern for how the session itself is built — but not its permission class. Checked against the code: `VaultCheckoutView` requires `[IsAuthenticated, IsFamilyUser]`; a Kit checkout has to work for a browser with no session at all, so `KitCheckoutView` uses `permission_classes = [AllowAny]`. Worth naming explicitly rather than leaving implicit — every other endpoint touched this session got a stated permission-class decision, and this is the only anonymous-writable endpoint in this codebase. The "already authenticated buyer" case below is just an optional branch inside this same `AllowAny` view (`request.user.is_authenticated` check), not a separate permission tier.

`KitCheckoutView` also needs `throttle_classes` — checked, and this codebase applies **zero throttling by default** (no global `DEFAULT_THROTTLE_CLASSES`; every view opts in individually). Every other public/anonymous endpoint that matters (register, login, password reset) throttles itself explicitly, though two existing ones (`EmailVerifyView`, `ClientInviteAcceptView`) already slipped through without one — `KitCheckoutView` would have been a third if left unspecified. Reuse `StripeSessionThrottle` (`scope = "stripe_session"`, rate `20/hour`, `api_views.py:667`) rather than defining a new class — it already exists for exactly this "creates a Stripe Checkout Session" shape (currently wired only to the notaire Connect `StripeSessionView`), and as a `UserRateThrottle` subclass it falls back to IP-based limiting for anonymous requests automatically, so it works unmodified for a guest checkout.

This deliberately diverges from Coffre's login-first flow: Kit is the low-commitment, still-deciding entry point, exactly where forced pre-payment signup costs the most (research: 24–30% abandonment from forced account creation; Stripe's own fulfillment guidance recommends creating accounts via webhook, never depending on a post-payment redirect).

- **If the buyer is already authenticated** at checkout time (e.g., an existing customer buying a Kit for someone else), skip the guest path — attach the `KitPurchase` to `request.user` directly, no webhook-side account creation needed.
**Webhook routing.** Checked `_route_checkout_completed`: it dispatches purely on fixed-priority `session.metadata` key checks (`recovery_case_id` → `vault_type` → `subscription_type == "maintenance"` → **silent no-op, no logging, no error** if nothing matches). The Kit checkout session must set a metadata key `_route_checkout_completed` doesn't already use for something else — `purchase_type: "kit"` (not `subscription_type`, which already means something specific: a *recurring* subscription, and Kit is one-time) — and a new `elif metadata.get("purchase_type") == "kit":` branch dispatching to the Kit handler. Without this, a Kit purchase would fall through the existing silent no-op fallback: money collected, nothing created, no error anywhere.

- **If anonymous:** on `checkout.session.completed`, the webhook creates `User` + `UserProfile(role=FAMILY_USER, email_verified=True)` (or links to an existing one by `email__iexact` match, matching this codebase's convention), and creates the `KitPurchase` row via `get_or_create(stripe_session_id=session.id, defaults={...})`, not a bare `.create()`. Confirmed via Stripe's own fulfillment docs: webhook delivery is at-least-once, not exactly-once — "your fulfill function might be called multiple times, possibly concurrently, for the same Checkout Session" — so a retried `checkout.session.completed` must not mint a second `KitPurchase` (and a second `User`) for one payment. Keying on `stripe_session_id`, which the reservation/redemption design above already treats as the natural identity for a `KitPurchase`, makes this idempotent for free.
  - `role=FAMILY_USER` is required — `VaultCheckoutView` (the view this whole credit exists to feed into) gates on `IsFamilyUser`; without it, the eventual Coffre purchase 403s.
  - `email_verified=True` is set at creation, not left `False` pending a separate verification step: completing a Stripe payment tied to this email, followed by clicking the password-set link sent to the same address, is at least as strong a proof of ownership as this codebase's existing email-verification-link flow. Leaving it `False` would silently gate the buyer behind a step they were never asked to do.
  - **No magic-link auth** — that would mean building passwordless-session infrastructure from scratch, which doesn't exist anywhere in this codebase today and is a materially bigger lift than the rest of Kit. Instead, reuse the existing `signing.TimestampSigner`-based signed-link pattern (`EmailVerifyView`, `PasswordResetConfirmView`) to send a **password-set link** — same "nothing to type at checkout" friction reduction, zero new auth mechanism. Structurally this holds up: `User.objects.create_user(password=None)` already leaves the account with `set_unusable_password()`, and `PasswordResetConfirmSerializer`'s "validate token → set_password" logic doesn't care whether a usable password existed before.
  - **Don't reuse `PASSWORD_RESET_COMPLETED` for this.** Firing that action for an account that never had a password to reset is the same class of audit-trail mislabeling already caught twice in today's PR #2 review (a stale `SHARD_RELEASE_UNLOCKED` entry firing when nothing was unlocked; `own_notaire_email` misfiling under the wrong invite action). Add a distinct `KIT_ACCOUNT_ACTIVATED` (or similar) action — same one-line cost as adding any other `AuditLog.Action` choice, and it keeps the trail truthful.

This is a genuinely new account-creation *code path* (guest-checkout-triggers-user-creation), but it's assembled entirely from existing primitives (`User`/`UserProfile` creation, the existing signed-token pattern) — not a new subsystem. Build only what Kit needs; resist generalizing it into a "guest checkout system" nobody asked for.

## 3. Credit mechanic & data model

New `KitPurchase` model, same shape as `MaintenanceSubscription`/`RecoveryFee`, plus one field this credit mechanic specifically requires:

```
KitPurchase
  id (uuid)
  user (FK)
  stripe_session_id
  purchased_at
  reserved_until (nullable, datetime)
  redeemed_at (nullable)
  redeemed_vault (FK to Vault, nullable, on_delete=PROTECT)
```

`on_delete=PROTECT` on `redeemed_vault`, not `CASCADE`: checked every existing FK from a billing/audit-trail model to `Vault` in this codebase — `MaintenanceSubscription.vault`, `AuditLog.vault`, `DeathDeclaration.vault`, `ClosureLetter.vault` — all use `PROTECT`. A vault with financial history attached must not become deletable just because something still references it; only the advisory, non-billing `INSEEDeathRecord.matched_vault` uses `SET_NULL`. `KitPurchase.redeemed_vault` is a billing record, so it follows `PROTECT`.

At Coffre checkout (`VaultCheckoutView`), if `request.user` has one or more `KitPurchase` rows within 12 months of `purchased_at` that are unredeemed **and unreserved** (`redeemed_at IS NULL AND (reserved_until IS NULL OR reserved_until < now)`), take the **oldest such one (FIFO)** — stated explicitly rather than left ambiguous, since a user could plausibly have bought more than one (e.g., a gift). Reduce that vault tier's `price_data.unit_amount` by 7900 (cents) before creating the Checkout Session.

**Redemption race, and why the fix has to sit at checkout-creation, not just at webhook time:** the discount is decided — baked into `price_data` — at session-creation, before any payment happens. The obvious first instinct is to guard this the same way `MJPMSubscription`/`ShareEscrow` guard their races elsewhere in this file: `select_for_update()` inside `transaction.atomic()` at webhook-confirmation time. That protects the *database row* from being redeemed twice, but not the *customer* from being charged twice at the discounted rate — two concurrent checkout-session creations (two tabs, two purchases close together) can both read "unredeemed Kit exists," both get the discount applied to their Stripe price, and both payments can succeed before either webhook runs. By the time the second webhook discovers the row is already claimed, Stripe has already collected the lower amount on a completed charge; there's no clean way to claw back the difference after a payment intent has succeeded.

Checked against the actual code: `VaultCheckoutView.post()` today has no `transaction.atomic()` and makes no DB write at all before calling `stripe.checkout.Session.create()` — it's a pure read-then-call-Stripe-then-return method. So this is a genuinely new pattern for this codebase, not a reuse of the MJPM/ShareEscrow one, and it's worth being explicit about that rather than waving it through as "same fix as before."

**The fix: reserve at checkout-creation, redeem at webhook.** Inside `transaction.atomic()`, `select_for_update()` the chosen `KitPurchase` row, re-confirm it's still unredeemed/unreserved, then set `reserved_until = now + 40 minutes` and `stripe_session_id` — all before calling Stripe. Pass `expires_at` explicitly on the Stripe Checkout Session, set to `now + 35 minutes`. The two windows are deliberately **not equal** — the requirement is that our reservation must outlast Stripe's own session, never the reverse, so `reserved_until` needs a margin above `expires_at`, not parity with it (if our reservation lapsed first, the row could be reassigned while the original Stripe session is still completable by the first user). 35 minutes for Stripe's own `expires_at`, not the bare 30-minute floor: confirmed via Stripe's docs that `expires_at` must be "between 30 minutes and 24 hours" from creation — sitting exactly on that minimum risks an intermittent API error from ordinary network latency between computing the timestamp and Stripe receiving the request. On the vault-purchase webhook, redemption becomes a direct lookup by `stripe_session_id` (already bound to exactly one `KitPurchase`) rather than a fresh FIFO read — set `redeemed_at`/`redeemed_vault` there, matched against the vault created in the same transaction. An abandoned reservation needs no cleanup job: `reserved_until` simply lapses and the row becomes selectable again on the next checkout.

**Audit actions — two more, not just `KIT_ACCOUNT_ACTIVATED`.** Checked the convention on `MaintenanceSubscription`/`RecoveryFee`: both log a dedicated `AuditLog.Action` at creation *and* at completion (`MAINTENANCE_SUBSCRIPTION_CREATED`; `RECOVERY_FEE_PAYMENT_INITIATED` → `RECOVERY_FEE_PAID`). This section already claimed "matching this codebase's `AuditLog`-everywhere convention" without actually naming the actions needed to satisfy that — the same gap as the `PASSWORD_RESET_COMPLETED` mislabeling caught earlier. Add `KIT_PURCHASE_CREATED` (logged on the Kit-purchase webhook, alongside — or combined with — `KIT_ACCOUNT_ACTIVATED` when the two coincide) and `KIT_CREDIT_REDEEMED` (logged on the vault-purchase webhook, at the same point `redeemed_at`/`redeemed_vault` are set).

No Stripe coupon codes, no reliance on Stripe's customer-balance feature — confirmed via Stripe's own docs that customer balance does not apply to one-time `payment`-mode Checkout Sessions (only invoice-based flows), so the discount has to be computed server-side regardless. Everything server-computed and auditable, matching this codebase's `AuditLog`-everywhere convention.

## 4. Explicitly out of scope / gated

- **Counsel-gated, not decided here:** whether generating the personalized PDF forfeits the 14-day rétractation right (Farewill's UK terms claim this for their jurisdiction; French consumer law may or may not treat it the same way). No claim about this ships in copy until confirmed. Same counsel track as the existing GDPR×Arweave / testament-framing items.
- **Refund handling for `KitPurchase` credits — not built, and worth naming rather than silently absorbing.** Checked: this codebase has zero refund-webhook handling for *any* one-time payment today — `RecoveryFee`, vault purchases, none of them react to a Stripe-dashboard refund (`charge.refunded` isn't even routed in `StripeWebhookView`). That's a pre-existing gap, not one this build introduces. But it's more exposed here: a refunded `RecoveryFee` at least already delivered its one-time access, while a refunded Kit purchase leaves a live, still-redeemable €79 credit sitting for up to 12 months — a real double-dip window. Building general refund-webhook handling is a bigger, cross-cutting lift than Kit itself warrants (same call as rejecting magic-link auth above). Stopgap until a general solution exists: support manually checks for and voids any unredeemed `KitPurchase` when processing a refund.
- "Kit" never appears on vault/Coffre pages (existing naming firewall).
- No physical printed-copy-by-post option in v1 (unlike Farewill) — the PDF is a copy-by-hand template, not a final signed artifact, so post-delivery doesn't apply the same way.
- Notaire/FCDDV fees stay outside the €79, paid directly by the client (already locked).
- Reusing the template-generation engine inside the Coffre dashboard (noted opportunity, not this build).

## Open questions for implementation planning

- Exact PDF generation approach (server-side render vs. client-side) — not decided here, a planning-stage question.
- Exact wizard step sequence for the guided questionnaire (content parity with what Coffre's "included" template promises, but standalone) — content/copy work, likely its own pass.
