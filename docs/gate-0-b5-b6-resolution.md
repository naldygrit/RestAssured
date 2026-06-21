# GATE-0 — B5 / B6 Design Resolution (DRAFT)

> **Status:** DRAFT design pass — NOT yet locked. Companion to
> `docs/gate-0-shard-c-custody.md`, which records B5 and B6 as the two **open
> engineering design problems** that must have "an owner and a written
> resolution" before implementation proceeds past the sealed-box primitive.
> This document is that written resolution, at draft maturity.
>
> **Owner:** Build (Claude Code + founder).
> **Lock gate (before this becomes binding):** `/council` (high-stakes
> architecture) + `crypto-audit` skill + `/ultrareview`. No `packages/crypto`
> code may be written against this until it is locked.
> **No new cryptography is authored here.** Both resolutions reuse the already-
> approved libsodium `crypto_box_seal` primitive and the existing on-chain
> audit-anchor infrastructure. Integrators, not authors.

---

## Council ratification — CONDITIONAL (2026-06-21)

This resolution was pressure-tested via `/council` (5 advisors across GPT-5.2,
DeepSeek-R1, Gemini-2.5-pro, Claude-Opus-4.5, Grok-4.3; two-model anonymous peer
review; GDPR Art. 32 multi-model tripwire passed). The council did **NOT** bless
the draft as written — it **conditionally ratified a stricter version**. The
conditions below are binding amendments; the body sections are reconciled to them.

### D1 (B5) — ratified as a TIME-BOXED pilot decision, conditional on:
1. **Honest blast-radius residual** — state the exact exposure (reconstruction of
   that vault's key, not mere exposure of C). See the rewritten "Residual" section.
2. **In-runtime signed-bundle verification** added as the one genuinely
   *preventive* control. On-chain anchoring, first-party SRI, and WebAuthn
   proof-of-seal are demoted to transparency/forensics (detect & attribute, NOT
   prevent). The out-of-band notaire fingerprint remains the real web control.
3. **Native / independently-audited client committed to v1.1, NOT v2** — a native
   client demonstrably exists as an alternative, so "irreducible" is fragile under
   Art. 32 "state of the art"; shrink the exposure window.
4. **DPIA/AIPD is a prerequisite** — mandatory for succession data; must document
   rejected alternatives incl. "why not native now."

### D2 (B6 provision-once) — ratified ONLY in the constrained form, conditional on:
1. **Daily access MUST bind to a hardware-backed passkey / WebAuthn credential —
   never a password.** This is the hinge: it keeps the model two-factor (device +
   hardware credential) and eIDAS-2-aligned rather than a password-manager
   downgrade. Without it, provision-once is rejected.
2. **Single provisioned device per user for the pilot; recovery = full notaire
   re-bootstrap** (a new ceremony), not a credential reset.
3. **Fragment rotation on every re-bootstrap** — generate new A/B/C; the old
   server share B is irretrievably deleted; old shards invalidated. (Without
   rotation a stolen shard stays valid forever.)
4. **The death path stays notaire-legal-evidence-gated (B3).** Provision-once
   governs LIVING access only and must never become a post-mortem bypass.

### Unverified — route to counsel (do not rely on)
A council advisor produced specific but **UNVERIFIED** regulatory citations (an
"ANSSI web-app recommendation mandating native clients," a "Vroom" CNIL fine,
"décret 2022-1075 art. 3," a Dutch-hotline fine). Treat as leads only — the
*direction* (supply-chain JS bypasses SRI; ANSSI is skeptical of browser crypto)
is independently sound; the *citations* are not confirmed. Two questions were
added to `docs/legal/counsel-brief.md` (§A4 vault qualification, §C4 browser-crypto
acceptability) to verify these and the legality of provision-once.

---

## The invariant we are defending

> A passive compromise of RestAssured infrastructure must not be sufficient to
> reconstruct the vault key, and RA must never see plaintext Shard C — **at rest
> OR in transit during a live access**.

The sealed-box primitive secured C **at rest**. B5 and B6 are the two places
that invariant can still leak:

- **B5** — the *integrity of the code* RA serves to seal C (active-adversary,
  ceremony time).
- **B6** — the *delivery path* of C to a living user after the notaire decrypts
  it (must not route plaintext through RA).

Neither is solved by the primitive. Both are addressed below.

---

## B5 — Client integrity ("RA serves the encrypting JS")

### Threat (restated)

RA serves the JavaScript that seals Shard C in the browser. A compromised RA,
CDN, or build pipeline can serve a modified bundle that (a) exfiltrates plaintext
C before sealing, (b) substitutes the notaire public key with an attacker key
(overlaps B1), or (c) dual-seals C to an attacker key. So "RA cannot decrypt C"
is an **at-rest, passive-adversary** statement only.

This is the irreducible problem of *all* web-delivered end-to-end encryption
(Proton, Bitwarden web, WhatsApp Web all face it). The honest goal is
**risk-reduction + detection + accountability**, not elimination. We resolve it
as defense-in-depth with a named residual and a v2 escape hatch.

### Resolution — five layers

**Layer 1 — Shrink and lock the served surface (passive / CDN compromise).**
- The key ceremony lives on its own minimal route with its own **frozen, minimal
  bundle** ("ceremony bundle") — the smaller the reviewable surface, the better.
  No analytics, no third-party scripts on that route.
- **Subresource Integrity (SRI)** hashes on every script/style on the ceremony
  route.
- **Strict Content-Security-Policy:** `default-src 'none'`; `script-src 'self'`
  with per-build hashes, **no `unsafe-inline`, no `unsafe-eval`**; `connect-src`
  allowlisted to the RA API origin and the notaire relay only. This alone kills
  injected-inline-script and exfil-to-arbitrary-domain variants.

**Layer 2 — Make the served bundle verifiable and accountable (active / RA
compromise).**
- **Reproducible builds**: the ceremony bundle builds deterministically from a
  tagged source commit; the bundle hash is published.
- **Anchor the ceremony-bundle hash on-chain** at each release, reusing the
  existing `AuditAnchor` / Solana+Base infrastructure RA already runs. This gives
  an append-only, independently-auditable record of "the bundle hash that was
  live at time T" — a poor-man's key-transparency log built from infra we own,
  at near-zero cost. A tampered just-in-time bundle would not match the anchored
  hash.
- (v2) Optional third-party bundle-pinning verifier (cf. Meta "Code Verify" for
  WhatsApp Web) for users who want active per-load verification.

**Layer 3 — Defeat key-substitution out-of-band (overlaps B1).**
- The notaire's public-key **fingerprint** is published through a channel
  **outside the RA bundle** — e.g. the Chambre des notaires directory entry
  and/or a printed card handed to the client at the étude.
- During the ceremony the client verifies the displayed fingerprint **against
  that independent source**. Critical subtlety: this only works if the value the
  user checks does not originate from the (possibly malicious) bundle — a phone
  call to the notaire, a printed card, or a second device. We mandate at least
  one genuinely-independent confirmation for pilot.

**Layer 4 — Proof-of-seal / non-repudiation.**
- The client signs `(ciphertext_hash ‖ notaire_pubkey_fingerprint ‖ vault_id ‖
  created_at)` with the user's WebAuthn credential at deposit (this is the
  GATE-0 R2 integrity model). The notaire later countersigns a receipt over
  `(ciphertext_hash ‖ escrow_id ‖ ts)`. Together these let a notaire prove "this
  blob was sealed to MY key K at time T," making substitution retroactively
  provable.

**Layer 5 — The real upgrade path (honest).**
- A **native or independently-audited client** (mobile/desktop, installed once,
  app-store-reviewed) removes the "RA reships the crypto code every load" problem
  entirely. GATE-0 already names this as the ultimate B5 mitigation. **Committed
  to v1.1** (moved up from v2 by council 2026-06-21 — see ratification conditions).

### Pilot decision (amended by council 2026-06-21)

Ship Layers **1 + 3 + 4** (buildable now) plus a new **Layer 1b — in-runtime
signed-bundle verification**: ship an embedded verification public key; the app
refuses to execute a ceremony bundle whose detached signature does not verify,
loaded via a pinned thin bootstrap. This is the one control that materially
*prevents* (not merely detects) a swapped ceremony bundle short of a native
client. **Layer 2 (on-chain bundle-hash anchor) ships as transparency / forensics
ONLY** — it detects and attributes, it does NOT prevent, and must not be
positioned to users, notaires, or regulators as a mitigation that closes the
residual. Layer 5 (native / independently-audited client) is committed to **v1.1,
not v2**. Full third-party verifier is v2.

### Residual — DO NOT claim solved (exact blast radius, per council 2026-06-21)

State the residual with its TRUE blast radius, not a softened version. RA holds
share B in a form RA can decrypt; it holds only opaque ciphertext of C, so RA
alone has one effective share and cannot reconstruct. The exposure is therefore
**not** "RA can read C" and **not** merely "an attacker sees C" — it is:

> **Ceremony-time capture of C combined with RA-held decryptable B reconstructs
> that vault key, non-retroactively, bounded to vaults created in the compromise
> window.**

Unpacked: an active compromise of the RA-served JavaScript *at the moment of
sealing* can capture plaintext C; combined with the RA-held, RA-decryptable share
B, that reconstructs THAT vault's key. The exposure is **non-retroactive** —
already-sealed C blobs stay safe because each seal uses a fresh ephemeral key —
and is **bounded** to vaults whose ceremony occurs during the compromise window.
This precise framing is what makes the DPIA defensible and the disclosure honest.
Even with every layer, a determined adversary who compromises the build/signing
pipeline AND defeats in-runtime signature verification AND the out-of-band
fingerprint check, at ceremony time, can still achieve it. It is irreducible for
web-delivered E2EE; the native client (**v1.1**) is what closes it.

Mandatory user/notaire-facing claim:

> RA cannot **passively** read or reconstruct your vault. Reconstruction requires
> an **active, targeted, ceremony-time** compromise of the code we serve — which
> our controls make **detectable after the fact** — and it can **never** affect
> vaults already created. A native client (planned for v1.1) removes this last
> window.

B5 stays a **TRACKED residual** in the gate register even after pilot ship.

---

## B6 — A+C live-access "last mile"

### Threat (restated)

After the notaire decrypts Shard C in their dashboard, how does the **living**
user obtain C to reconstruct the vault key **without RA ever seeing plaintext
C**? The naive path — notaire decrypts → POSTs plaintext C to RA → RA pushes to
the user — is **FORBIDDEN**: it reintroduces "RA sees C" and voids the whole fix.

### Resolution — sealed-envelope relay (RA relays ciphertext only)

The reconstruction needs two shards on one device. The living user already holds
**A** (their device); they need **C**. So C must travel notaire → user's device,
**sealed**, with RA as a dumb relay of *ciphertext and public keys only*.

**Mechanism (reuses `crypto_box_seal` — no new crypto):**

1. **User device** generates an **ephemeral X25519 transport keypair** for this
   access session. The private part **never leaves the device**.
2. The user **WebAuthn-signs the transport public key** (binds it to the
   authenticated user). RA relays the signed transport pubkey to the notaire
   dashboard. *RA sees a public key + a signature — no secret.*
3. **Notaire dashboard (client-side)** verifies the transport-key binding,
   decrypts C with the notaire private key, and **re-seals C to the user's
   transport public key** (`crypto_box_seal`). RA relays the sealed envelope.
   *RA sees ciphertext only.*
4. **User device** opens the envelope with the transport private key (still
   local), obtaining C, and reconstructs the vault key from **A + C entirely on
   the device**. RA never saw plaintext C; the notaire never saw A.

RA's total view across the flow: two public keys, one signature, one sealed
ciphertext. No plaintext, ever.

### Why this shape

- **Reconstruction happens on exactly one device** (the user's), which already
  holds A. C is the only thing that moves, and it moves sealed.
- **Reuses the audited primitive** (`crypto_box_seal` again), consistent with
  "integrators not authors."
- The notaire never receives A; the user never exposes C to RA.

### Operational model — provision-once, not every-unlock (RATIFIED WITH CONDITIONS, council 2026-06-21)

GATE-0 sets living access = A+C but also rejects putting a second party "in every
login" (the reason 3-of-3 was rejected). The sealed-envelope relay above says
*how* C reaches the user; it does not say *how often*. Those reconcile only one way:

> **A+C delivery is the new-device bootstrap / recovery path, not the routine
> unlock path.** On a successful A+C reconstruction the user device re-protects
> everyday vault access under the user's own credential (passkey / vault password).
> Subsequent logins on that provisioned device use the user credential — the
> notaire is **not** in routine unlocks. A+C runs again only to provision a new
> device or recover after device loss.

**Why:** the threshold model's real jobs — prevent RA-unilateral reconstruction
and gate death access — are both preserved. Routine living access being the
user's own credential is the operable design; a notaire approval on every login
is not a consumer product.

**The tradeoff, stated honestly (this is the load-bearing choice):** once C has
been delivered and the key reconstructed, that provisioned device can derive the
vault key going forward, so "2-of-3 protects the live device" weakens to "the
user's own credential protects everyday access" on that device. This materially
shapes daily security posture, so it is flagged for **founder / council
ratification before build**, not silently assumed. (The step-1 ephemeral
transport keypair is therefore per *bootstrap* event — forward-secret per
provisioning, with no notaire round-trip on routine access.)

**Council conditions (binding, 2026-06-21):** provision-once is ratified ONLY
with daily access bound to a **hardware-backed passkey / WebAuthn credential,
never a password** — this is what keeps the model two-factor (device + hardware
credential) and eIDAS-2-aligned rather than the password-manager downgrade the
council's expansionist advisor (correctly) warned against. Pilot scope is a
**single provisioned device** per user; **recovery is a full notaire re-bootstrap**
(new ceremony) that **rotates all fragments** (new A/B/C, old server share B
irretrievably deleted, old shards invalidated). The **death path stays
notaire-legal-evidence-gated (B3)** — this model governs LIVING access only and
must never become a post-mortem bypass. Provision-once legality is also contingent
on the vault's legal qualification (counsel question §A4) — see the ratification
section and `docs/legal/counsel-brief.md`.

### Rejected alternatives

- **Plaintext C via RA** — forbidden (reintroduces RA-sees-C). Non-starter.
- **WebRTC peer-to-peer** (notaire ↔ user direct, RA only signalling) — RA
  wouldn't even relay the ciphertext, but it requires both parties online
  simultaneously, NAT traversal, and TURN servers (which, if RA-run, collapse
  back to "RA relays" anyway). Sealed-envelope relay is simpler and equally
  safe, since RA relaying a blob sealed to the *user's* key leaks nothing.
  **Deferred to v2** if real-time simultaneity is ever wanted.
- **Ship A to the notaire** — worse trust posture (notaire shouldn't hold A);
  rejected.

### Residual — DO NOT claim solved

The transport-key binding (step 2) defends against an RA **man-in-the-middle**
that swaps the transport pubkey, but only as strongly as the user↔notaire
identity binding does — the **same trust anchor as B1/B5**. If RA can forge the
WebAuthn binding *and* the notaire does not independently verify it, a relay-MITM
is theoretically possible. Mitigation is shared with B5 Layer 3 (out-of-band /
anchored verification). Disclose honestly; keep tracked.

The notaire-side re-seal (step 3) runs in the notaire dashboard bundle, so it
**inherits the B5 client-integrity caveat** for the notaire's browser. Same five
layers apply to the notaire route.

---

## Shared dependencies & reuse

- **B1 (pubkey↔identity binding)** is the common trust anchor under both B5
  Layer 3 and B6 step 2. Resolving B1 well (attest pubkey to verified
  notaire/étude identity, store + display fingerprint, audit-log the binding)
  strengthens both. B1 is a separate Build item but should be designed
  alongside these.
- **Sealed-box primitive** (`crypto_box_seal`) is reused for both the at-rest
  seal (Phase 2) and the B6 re-seal. One audited call, two uses.
- **AuditAnchor infra** (Solana + Base) is reused as the B5 Layer-2 bundle-hash
  transparency log. No new chain integration.

## Buildable-now vs v2

| | Pilot (buildable now) | v2 |
|---|---|---|
| **B5** | strict CSP + isolated ceremony bundle; **in-runtime signed-bundle verification** (the one preventive control); out-of-band notaire fingerprint; SRI + on-chain bundle-hash anchor *(transparency/forensics only — NOT a mitigation, do not oversell)* | **Native / independently-audited client (committed v1.1, moved up from v2)**; third-party bundle-pinning verifier; full key-transparency log |
| **B6** | Ephemeral transport keypair + WebAuthn-bound; **daily access bound to a hardware passkey (never a password)**; notaire client-side re-seal; RA ciphertext-only relay; on-device A+C reconstruction; single-device + **re-bootstrap recovery with fragment rotation** | WebRTC P2P path (if real-time simultaneity wanted); multi-device |

## Lock gate (what must happen before this is binding)

1. `/council` — high-stakes architecture review. **✓ DONE 2026-06-21** —
   conditional ratification (see "Council ratification" section at top). Both
   decisions amended, not blessed as drafted.
2. `crypto-audit` skill pass over the B6 re-seal flow and the transport-key
   binding specifically (replay, key-reuse, MITM, downgrade).
3. `/ultrareview` before any `packages/crypto` change implementing the B6
   re-seal helper.
4. Cross-check the residual-disclosure copy with the **counsel-side B5 honesty
   requirement** already noted in `docs/legal/counsel-brief.md` §C.

## Open sub-questions for reviewers

1. **B5 Layer 2:** ~~is anchoring the bundle hash on-chain meaningfully better~~
   **RESOLVED by council (2026-06-21):** anchoring is transparency/forensics
   (detect & attribute), NOT prevention, and must not be sold as a mitigation.
   The preventive control is **in-runtime signed-bundle verification** (Layer 1b).
   Keep the anchor as a cheap public transparency record, nothing more.
2. **B6 step 2:** is WebAuthn the right binding for the transport key, or should
   the transport key be derived from / signed by the user's existing vault
   credential? Trade-off: ceremony complexity vs. binding strength.
3. **B6 session model:** resolved by the provision-once operational model — the
   ephemeral transport keypair is per *bootstrap* event (forward secrecy per
   provisioning, no notaire round-trip on routine access). Confirm this over a
   per-device-persistent key at ratification.
4. **Notaire-route integrity:** do we need the *same* five B5 layers on the
   notaire dashboard, or a lighter set given notaires are a smaller, vetted,
   contractually-bound population?
5. Does any of this change the **A+B-disabled-for-pilot** stance? (It should not
   — A+B stays OFF until a real eIDAS-substantial re-verify exists.)
