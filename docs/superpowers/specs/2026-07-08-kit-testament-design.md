# Kit Testament €79 — Design

**Status:** Approved for planning (brainstorming session, 2026-07-08)
**Context:** Adopted in principle by the 2026-07-07 pricing-ladder review (see `SPEC.md` §6, "Ladder decisions"), scoping deferred to its own session. This is that session.

## What it is

A standalone €79 entry product for people not ready to buy a full Coffre. A guided questionnaire generates a personalized *testament olographe* template plus an assurance-vie beneficiary clause template, delivered as a downloadable PDF, with a checklist for the physical steps (handwriting, notaire deposit or FCDDV mail-in registration) that actually make it legal.

**Fully creditable toward any Coffre within 12 months** — the €79 comes off the vault price if the buyer later upgrades. Notaire/FCDDV fees are paid by the client directly and are never inside the €79. The word "kit" never appears on vault/Coffre pages (naming firewall, already locked).

## Why this scope, and why now

The Coffre marketing pages already promise "Modèle de testament olographe personnalisé" as included — but no template-generation logic exists anywhere in the codebase yet. This session scopes and builds that engine for Kit specifically. **Reusing the same engine inside the Coffre dashboard later is a real, noted opportunity — not part of this build.** Don't let it creep in.

## 1. Product & legal shape

The core legal fact shaping everything else: under Code civil Article 970, a *testament olographe* must be entirely handwritten, dated, and signed by the testator. **The PDF Kit delivers is a template to copy by hand, not the legal document itself** — a typed page has zero legal force even if signed. This is the opposite of Farewill's UK model (PDF → print → sign with witnesses → the PDF-derived paper *is* the will); worth being explicit about since it's the natural reference point and doesn't transfer.

The existing legal disclaimer already lives in `fr.json` ("Un testament numérique est-il valide en France ?") and must be reused verbatim on the Kit delivery page, not rewritten.

After download: a checklist for next steps — mail-in FCDDV registration, and/or notaire deposit. No bundled notaire appointment (that's Plénitude's job).

## 2. Checkout & account flow

**Guest checkout** — email + payment only, no signup form first. Stripe Checkout Session in `payment` mode, mirroring `VaultCheckoutView`'s existing pattern for how the session itself is built. This deliberately diverges from Coffre's login-first flow: Kit is the low-commitment, still-deciding entry point, exactly where forced pre-payment signup costs the most (research: 24–30% abandonment from forced account creation; Stripe's own fulfillment guidance recommends creating accounts via webhook, never depending on a post-payment redirect).

- **If the buyer is already authenticated** at checkout time (e.g., an existing customer buying a Kit for someone else), skip the guest path — attach the `KitPurchase` to `request.user` directly, no webhook-side account creation needed.
- **If anonymous:** on `checkout.session.completed`, the webhook creates `User` + `UserProfile(role=FAMILY_USER, email_verified=True)` (or links to an existing one by `email__iexact` match, matching this codebase's convention), and creates the `KitPurchase` row.
  - `role=FAMILY_USER` is required — `VaultCheckoutView` (the view this whole credit exists to feed into) gates on `IsFamilyUser`; without it, the eventual Coffre purchase 403s.
  - `email_verified=True` is set at creation, not left `False` pending a separate verification step: completing a Stripe payment tied to this email, followed by clicking the password-set link sent to the same address, is at least as strong a proof of ownership as this codebase's existing email-verification-link flow. Leaving it `False` would silently gate the buyer behind a step they were never asked to do.
  - **No magic-link auth** — that would mean building passwordless-session infrastructure from scratch, which doesn't exist anywhere in this codebase today and is a materially bigger lift than the rest of Kit. Instead, reuse the existing `signing.TimestampSigner`-based signed-link pattern (`EmailVerifyView`, `PasswordResetConfirmView`) to send a **password-set link** — same "nothing to type at checkout" friction reduction, zero new auth mechanism. Structurally this holds up: `User.objects.create_user(password=None)` already leaves the account with `set_unusable_password()`, and `PasswordResetConfirmSerializer`'s "validate token → set_password" logic doesn't care whether a usable password existed before.
  - **Don't reuse `PASSWORD_RESET_COMPLETED` for this.** Firing that action for an account that never had a password to reset is the same class of audit-trail mislabeling already caught twice in today's PR #2 review (a stale `SHARD_RELEASE_UNLOCKED` entry firing when nothing was unlocked; `own_notaire_email` misfiling under the wrong invite action). Add a distinct `KIT_ACCOUNT_ACTIVATED` (or similar) action — same one-line cost as adding any other `AuditLog.Action` choice, and it keeps the trail truthful.

This is a genuinely new account-creation *code path* (guest-checkout-triggers-user-creation), but it's assembled entirely from existing primitives (`User`/`UserProfile` creation, the existing signed-token pattern) — not a new subsystem. Build only what Kit needs; resist generalizing it into a "guest checkout system" nobody asked for.

## 3. Credit mechanic & data model

New `KitPurchase` model, same shape as `MaintenanceSubscription`/`RecoveryFee`:

```
KitPurchase
  id (uuid)
  user (FK)
  stripe_session_id
  purchased_at
  redeemed_at (nullable)
  redeemed_vault (FK to Vault, nullable)
```

At Coffre checkout (`VaultCheckoutView`), if `request.user` has one or more unredeemed `KitPurchase` rows within 12 months of `purchased_at`, take the **oldest unredeemed one (FIFO)** — stated explicitly rather than left ambiguous, since a user could plausibly have bought more than one (e.g., a gift). Reduce that vault tier's `price_data.unit_amount` by 7900 (cents) before creating the Checkout Session.

**Redemption race, and the fix — this is the same bug class as today's MJPM ward-fee Stripe sync issue, worth naming directly:** two concurrent Coffre-checkout-session creations for the same user could both read "an unredeemed KitPurchase exists," both apply the discount, and both later try to redeem the same row. On the vault-purchase webhook, wrap the redemption check in `select_for_update()` on the `KitPurchase` row inside the same `transaction.atomic()` block that creates the Vault — exactly the pattern already used for `MJPMSubscription` and `ShareEscrow` elsewhere in this file. Only mark `redeemed_at`/`redeemed_vault` once, inside that lock.

No Stripe coupon codes, no reliance on Stripe's customer-balance feature — confirmed via Stripe's own docs that customer balance does not apply to one-time `payment`-mode Checkout Sessions (only invoice-based flows), so the discount has to be computed server-side regardless. Everything server-computed and auditable, matching this codebase's `AuditLog`-everywhere convention.

## 4. Explicitly out of scope / gated

- **Counsel-gated, not decided here:** whether generating the personalized PDF forfeits the 14-day rétractation right (Farewill's UK terms claim this for their jurisdiction; French consumer law may or may not treat it the same way). No claim about this ships in copy until confirmed. Same counsel track as the existing GDPR×Arweave / testament-framing items.
- "Kit" never appears on vault/Coffre pages (existing naming firewall).
- No physical printed-copy-by-post option in v1 (unlike Farewill) — the PDF is a copy-by-hand template, not a final signed artifact, so post-delivery doesn't apply the same way.
- Notaire/FCDDV fees stay outside the €79, paid directly by the client (already locked).
- Reusing the template-generation engine inside the Coffre dashboard (noted opportunity, not this build).

## Open questions for implementation planning

- Exact PDF generation approach (server-side render vs. client-side) — not decided here, a planning-stage question.
- Exact wizard step sequence for the guided questionnaire (content parity with what Coffre's "included" template promises, but standalone) — content/copy work, likely its own pass.
