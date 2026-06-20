# GATE-0 — Shard C Custody Redesign

> **Status:** GATE-0 (pre-code design lock). No implementation may begin on any
> item past the sealed-box primitive until the human-gated blockers (B3, B4) and
> the open design problems (B5, B6) have an owner and a written resolution.
>
> **Supersedes:** the inline office-hours decision record of 2026-06-20.
> **Inputs:** office-hours advisory (2026-06-20) + multi-model council
> (2026-06-20: Grok-4.3, DeepSeek-R1, Gemini-2.5-pro, Claude-Opus-4.5, GPT-5.2;
> peer review GPT-5.2 + Gemini-2.5-pro; codebase tripwire + legal tripwire).
> **Model context:** Opus 4.8 session. `/ultrareview` required before any
> `packages/crypto` commit.

---

## Part 1 — Decision Record (updated)

```
DECISION RECORD — Shard C custody
Date: 2026-06-20
Decision owner: (founder)  ·  Build owner: Claude Code

THE BUG
  RA stores both Shard B and Shard C server-side under the same KMS envelope
  path (api/core/api_views.py:357 ShardCCustodyView → _encrypt_shard →
  _store_shard). RA can decrypt both. A single server/KMS compromise yields a
  2-of-3 reconstruction → the threshold model collapses to 1-of-1.

THE FIX (LOCKED — not re-openable)
  Phase 1  Notaire generates an X25519 keypair in-browser at onboarding. Only
           the PUBLIC key reaches RA. Private key stays with the notaire.
  Phase 2  At the vault ceremony the client browser encrypts Shard C to the
           notaire public key. RA stores an opaque blob + hash(ciphertext) +
           hash(plaintext C, computed client-side). RA cannot decrypt C.
           Notaire decrypts C in their dashboard with their private key.
  Phase 3  DEFERRED — eIDAS LRE proof-of-transmission (La Poste / AR24) +
           physical LRAR fallback.

CUSTODY MODEL (LOCKED for pilot, with a named upgrade path)
  Pilot     Personal notaire key (browser + password-wrapped export held in the
            étude's own document system). Acceptable ONLY with: revoke/replace
            day one, a documented (even manual) succession/escrow procedure,
            signed notaire agreement, and disclosed limitation. ≤ 20 études.
  v2 target Institutional custody — étude / Chambre-des-notaires-level HSM
            (access-rights transfer, not key-move). Evaluate a regulated eIDAS
            QTSP as a 4th custodian for death-path resilience + eIDAS-native
            Phase 3. NOT pilot-shippable. No RA-side schema change to get there
            (RA still stores pubkey + opaque blob either way).

ACCESS MODEL (revised by council — supersedes the original framing)
  Living   A + C ONLY for the pilot.
  Backup   A + B is DISABLED (feature-flag OFF) for the pilot. Re-enable only
           when a real eIDAS-substantial identity re-verification exists
           (FranceConnect is a stub today). Disabling A+B also closes the
           post-mortem family-device-bypass risk (see B7 note).
  Death    B + C, gated on LEGAL EVIDENCE (acte de décès + acte de notoriété /
           dévolution successorale), NOT on RecoveryFee.paid. The fee may be a
           commercial step AFTER verification, never the unlock condition.

SHARD-MODEL VERDICT
  Pilot: keep current 2-of-3 (A/B/C) with hardened C custody.
  Rejected: 3-of-3 (puts RA in every login — availability + hot-target +
  support burden; does not fix notaire-key-loss). Rejected: 2-of-4 dual-notaire
  (doubles joint-controllers to fix an availability problem).

GO / NO-GO (committed)
  GO   — ship the Shard-C confidentiality fix (Phase 1 + Phase 2). Strictly
         better than today: passive at-rest compromise of RA yields nothing;
         only an ACTIVE ceremony-time compromise can capture C, and never
         retroactively for stored shards (this is exactly the residual B5 risk).
  NO-GO — do NOT enable A+B in production, and do NOT ship the RecoveryFee-only
         death gate. Pilot scope is: living = A+C, death = B+C legal-gated.

Blockers cleared to start coding: the sealed-box primitive only (no legal dep).
Everything else gated on B1–B6 below.
```

---

## Part 2 — GATE-0 Design Note

### Target security invariant

> A passive compromise of RestAssured infrastructure (database, object storage,
> backups, the Shard-B KMS/OKMS) must NOT be sufficient to reconstruct the vault
> key. RA holds B + only ciphertext-of-C-it-cannot-open. Reconstruction requires
> a second, independent custodian's participation (the notaire, for B+C; the
> user device, for A+C).

This is achieved for **data at rest**. It is **not unconditionally true** —
see **B5**, which is an OPEN problem, not a solved one.

### Confirmed codebase facts (tripwire — verified directly in repo)

| Fact | Status |
| --- | --- |
| `packages/crypto` has no X25519/ECIES primitive | ABSENT — added by this work |
| `NotairePartner` has a keypair field | ABSENT — migration required |
| `ShardCCustodyView` accepts plaintext (`shard_b64`, verifies `sha256(plaintext)`) | PLAINTEXT — contract must invert |
| FranceConnect | STUB (flags default off, gated on DINUM Datapass) → B2 |
| Resend email | WIRED |
| Shamir primitive supports k-of-n, k≥2 | YES (3-of-3 capable, but rejected) |

### Blockers — must clear before the first notaire onboards

| ID | Blocker | Owner | State |
| --- | --- | --- | --- |
| **B1** | Notaire pubkey is not identity-bound → RA or an attacker can register a wrong/attacker key and every C is encrypted to it. | Build | Design known (attest pubkey to verified notaire/étude identity at onboarding; out-of-band confirmation; store + display fingerprint; audit-log the binding). Implement at app layer, NOT in the crypto primitive. |
| **B2** | FranceConnect stub gating the A+B re-verify. | Build | Resolved-by-scope: A+B feature-flag **OFF** for pilot. |
| **B3** | `RecoveryFee.paid` as sole death unlock (legally indefensible; Dignity Veto fired — "pay-to-grieve"). | **Counsel + Build** | OPEN — needs death-path legal-evidence gate (acte de décès + acte de notoriété / dévolution) + LCB-FT review. |
| **B4** | GDPR controller determination for Shard C (likely Art. 26 joint control). | **Counsel** | OPEN — determination → Art. 26 (or 28) agreement signed with each notaire before onboarding. |
| **B5** | "RA cannot decrypt C" is conditional on CLIENT INTEGRITY. | Build | **OPEN DESIGN PROBLEM — see below. NOT solved by the sealed-box primitive.** |
| **B6** | A+C live-access delivery "last mile" is unspecified. | Build | **OPEN DESIGN PROBLEM — see below. NOT solved by the sealed-box primitive.** |

> **B7 note (Shard-A post-mortem lifecycle, recommendation not blocker):** the
> model wrongly equates the owner's death with Shard A's destruction. The device
> + PIN may persist with family (→ heirs could run A+C / A+B and bypass the death
> gate — mitigated for pilot by A+B being OFF and the notaire verifying death
> before participating in A+C). Conversely if A is wiped, C becomes the single
> load-bearing shard for B+C. Document both paths before GA.

### ⚠ OPEN DESIGN PROBLEMS — do not assume these are solved

**The builder (Claude Code) MUST NOT treat B5 or B6 as closed.** The sealed-box
primitive delivered in this session provides confidentiality of Shard C *to the
notaire's public key at rest in RA*. It does **nothing** for B5 or B6.

#### B5 — Client-integrity / "RA serves the encrypting JS"

The Phase 2 guarantee ("RA stores a blob it cannot decrypt") holds only if the
JavaScript that performs the encryption is trustworthy. RA (or its CDN, or its
build pipeline) serves that JavaScript. A malicious or compromised RA can serve
a modified bundle that:

- exfiltrates plaintext Shard C **before** encryption, or
- substitutes the notaire public key with an attacker key (overlaps B1), or
- dual-encrypts C to an attacker key.

Therefore "RA cannot decrypt C" is an **at-rest, passive-adversary** statement,
not an active-adversary one. This must be stated honestly in any security claim
and in user/notaire-facing copy.

**Candidate mitigations (to be designed, NOT yet chosen):** Subresource
Integrity (SRI) + strict Content-Security-Policy; signed / reproducible builds
with a published bundle hash; a key-transparency log so a notaire can later prove
"this blob was sealed to MY public key K at time T"; out-of-band pubkey
fingerprint verification (overlaps B1); ultimately a native or independently
audited client. **None of these is implemented. B5 is OPEN.**

#### B6 — A+C live-access delivery "last mile"

After the notaire decrypts Shard C in their dashboard, how does the **living**
user receive / use it to reconstruct the vault key **without RA ever seeing
plaintext C**? This is unspecified.

**FORBIDDEN naive path:** notaire dashboard → decrypt C → POST plaintext C to RA
server → push to user session. This reintroduces "RA sees C" and voids the entire
fix. The builder must not implement this as a shortcut.

**Candidate directions (to be designed, NOT yet chosen):** brokered end-to-end
channel (e.g. WebRTC / sealed envelope from notaire to the user's device public
key) where RA only relays ciphertext; reconstruction performed entirely on one
client with the other shard delivered sealed. **B6 is OPEN** and blocks the A+C
delivery step (sequence step 8), not the primitive.

### Integrity model (R2 — buildable in pilot)

`hash(ciphertext)` alone proves only that RA stored the bytes it was given. To
bind provenance: the client signs `(ciphertext_hash ‖ metadata)` with the user's
WebAuthn credential at deposit time, and the metadata (notaire pubkey
fingerprint, crypto version, vault id, created_at) is bound as AEAD associated
data where the construction supports it. Commitment scheme / eIDAS qualified
timestamp = v2 alongside Phase 3.

### Dependency decision — sealed-box primitive

**Chosen: libsodium `crypto_box_seal` / `crypto_box_seal_open`** (via
`libsodium-wrappers`), a single audited high-level "anonymous sealed box"
(ephemeral-sender X25519 + XSalsa20-Poly1305 + BLAKE2b-derived nonce).

Rationale — the project prime directive is *"Integrators of audited
cryptography, never authors."* A sealed box is **one audited call** with no
hand-composition. The `@noble` family (already a dependency, and `@noble/curves`
is pre-approved in CLAUDE.md) offers only the low-level pieces (`x25519`,
`xchacha20poly1305`), which would force us to **compose** an ECIES by hand —
exactly the authoring we avoid. Anonymous-sender semantics are correct here:
sender authentication is provided separately by the client WebAuthn signature
(R2), not by the seal.

> **New approved-SDK addition.** `libsodium-wrappers` is added to the audited-SDK
> allowlist for `packages/crypto`. Flag for `/ultrareview` sign-off.

**What the primitive provides:** confidentiality of Shard C to the notaire's
public key; tamper-detection (Poly1305); fresh ephemeral key per seal
(non-deterministic ciphertext).
**What it does NOT provide:** sender authentication (→ R2 WebAuthn signature);
notaire-identity binding (→ B1, app layer); any mitigation of B5 or B6.

### Confirmed implementation sequence (peer-corrected)

```
GATE-0   This document + honest threat model. Counsel booked on B3, B4.   ← we are here
  1  packages/crypto: sealed-box primitive + tests  → /ultrareview gate     ← (b), proceeding now
  2  NotairePartner migration: enc_public_key, fingerprint, key_status, created_at
  3  Notaire onboarding: in-browser keygen; pubkey→RA; IDENTITY-BIND + attest (B1); export UX; AuditLog
  4  ShareEscrow migration: ciphertext, ciphertext_hash, plaintext_hash, pubkey_fingerprint, crypto_version (dual-protocol)
  5  ShardCCustodyView: invert to ciphertext + client WebAuthn signature (R2); never log plaintext; AuditLog
  6  Client ceremony: fetch + verify notaire pubkey fingerprint; seal C; sign; submit
  7  Notaire dashboard: client-side open; signed receipt over (ciphertext_hash ‖ escrow_id ‖ ts)
  8  Design + build A+C delivery last-mile        ← BLOCKED on B6
  9  Access enforcement (server-side): A+C ON; A+B OFF (B2); B+C legal-gated (B3)
 10  Notaire key revoke/replace
 11  Client integrity: SRI + CSP + build-signing  ← partial mitigation of B5; B5 stays tracked
 12  Test matrix + staging migration ("no plaintext C persisted/logged") + pilot runbook
GATE     Art. 26 agreement signed + counsel opinion + B1/B3/B5/B6 resolved BEFORE first onboard
```

### Human-gated (do not proceed without)

- **B3** death-path legal-evidence gate + LCB-FT exposure → French notarial /
  data-protection counsel.
- **B4** Shard-C controller determination (Art. 26 vs 28) → counsel. The two
  tripwire models agreed only that custody is *plausible-needs-counsel*, not
  settled.

### Not yet recorded to project memory

Per build owner's instruction (2026-06-20): the council's commitments are NOT
saved to project memory while B3 and B4 are open, to avoid locking in positions
counsel may modify. Save after counsel weighs in.
