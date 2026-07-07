# RestAssured — Consolidated Counsel Brief

> **Purpose.** Clear every pre-production legal hard stop in the fewest counsel
> round-trips. Each lettered section is self-contained and can be sent to the
> relevant specialist on its own — they do not need the others to answer theirs.
> **Status:** drafted 2026-06-21 by build owner (Claude Code) for founder review
> before engagement. Sources: `docs/gate-0-shard-c-custody.md`,
> `docs/handoff.md` ("Pending legal hard stops"), `docs/legal/gdpr-gap-register.md`.
>
> ⚠️ **Not legal advice.** This brief frames *questions for* counsel; it does not
> answer them. Every item below is blocking precisely because it requires a
> qualified opinion we do not have.

---

## How to use this brief

| § | Specialist | Items | Blocks |
|---|-----------|-------|--------|
| **A** | French notarial / succession + AML (LCB-FT) counsel | B3, hard-stop #1, #3 | Death-path unlock; first recovery case; production |
| **B** | CSN déontologie specialist (notarial professional conduct) | hard-stop #2 | Plénitude payout build; notaire channel go-live |
| **C** | French data-protection counsel (GDPR) | B4, gap-register #3 | First notaire onboarding; Shard C custody refactor |
| **D** | French tax counsel | hard-stop #4 | First recovery-fee invoice |
| **E** | Financial-regulatory counsel (ACPR / DSP2) + consumer/insurance law | hard-stop #5; E2–E4 (2026-07-07 pricing-ladder additions) | Asset-discovery / concierge activity at scale; escrow language; Concierge revalorisation; found-assets commission |

Sections A and C are the two that gate the **Shard C custody refactor** and the
**death-trigger flow** — the work currently parked. B, D, E gate commercial
go-live but not the custody architecture.

### Shared background (one paragraph for every specialist)

RestAssured is a French digital succession vault ("coffre-fort testamentaire").
A user's vault key is split with Shamir 2-of-3 into three fragments: **A** (user
device), **B** (RA server), **C** (notaire). Any two reconstruct the key; no
single party can. At death, the notaire's fragment C plus RA's fragment B
reconstruct the key so heirs can be given access, under notaire supervision.
RA is the technology operator; the notaire is the trusted legal professional who
anchors the product. The recovery service is paid for from the estate; the
notaire dashboard is a separate commercial relationship.

---

## Section A — Notarial / succession + AML (LCB-FT) counsel

### A1 — Death-path unlock gate (Blocker B3)

**Facts.** Today the sole condition that unlocks reconstruction of fragment C is
`RecoveryFee.paid = True` — i.e. payment of RA's 1.5 % recovery fee. An internal
"Dignity Veto" flagged this as "pay-to-grieve": conditioning a bereaved family's
access to a deceased's legacy on payment of a private fee is, on its face,
legally and ethically indefensible. The locked design decision is to replace the
payment gate with a **legal-evidence gate** — release conditioned on an *acte de
décès* plus an *acte de notoriété* / *dévolution successorale*, with the fee
becoming a commercial step *after* verification, never the unlock condition.

**Questions.**
1. Is an *acte de décès* + *acte de notoriété* (or *dévolution successorale*) the
   correct and sufficient legal-evidence standard to authorise a notaire to
   release succession materials to heirs? Are there cases (e.g. contested
   successions, *recel successoral*, minor or protected heirs) requiring a
   higher or different standard?
2. May the notaire lawfully act as the verifier-of-record for this gate within
   their existing notarial duties, or does RA's involvement create an
   independent obligation on RA?
3. **LCB-FT exposure:** does operating this release mechanism bring RA within
   any anti-money-laundering obligation (vigilance, declaration to TRACFIN), or
   does the notaire's own LCB-FT régime fully cover the transaction?

**Unblocks.** GATE-0 sequence step 9 (server-side access enforcement: the
B+C death-gate). Until answered, the death-trigger validation (findings #5/#6)
and the custody refactor's access layer stay parked.

### A2 — Recovery-fee classification (hard-stop #1)

**Facts.** RA charges 1.5 % of the declared global estate value (€300 floor,
€5 000 cap) for the recovery service, paid from the estate at death. The fee
covers coordination of succession materials, not asset management.

**Questions.**
1. Does charging this fee place RA within the regulated scope of *mandataire en
   transactions successorales* / *généalogiste successoral*, or any other
   regulated activity?
2. Is there AMF/ACPR overlap if the declared estate includes financial assets
   (life insurance, securities, crypto)?
3. Must the fee or RA's role be disclosed to heirs in a particular form?

**Unblocks.** First live recovery case + the heir-facing disclosure copy.

### A3 — Active-at-death policy (hard-stop #3)

**Facts.** A vault bought under the one-time model remains eligible for recovery
and fee collection regardless of whether the optional €69/yr maintenance
subscription is active, for the lifetime of RestAssured (policy in PRODUCT.md).

**Question.** Is it enforceable to collect a recovery fee at death on a vault
whose maintenance subscription lapsed years earlier — i.e. is the "lifetime
eligibility decoupled from subscription status" promise sound under French
consumer + succession law?

**Unblocks.** Confirms the pricing model's core promise before launch copy locks.

### A4 — Legal qualification of the vault contents (drives the B6 access model)

**Facts.** A council review (2026-06-21) of the key-access design flagged that
whether the notaire must participate at EACH access — versus a "provision-once"
model where the notaire participates only at device bootstrap/recovery and routine
LIVING access uses the user's own hardware credential — turns on what the vault
legally holds.

**Question.** How should the vault contents be qualified, and does that
qualification require notaire participation (and/or a qualified timestamp) at each
access? Distinguish: (a) personal drafts / *projets* the user writes; (b) copies
of authentic acts already received by a notaire; (c) a document asserting
testamentary authenticity. Does (a) permit provision-once while (b)/(c) demand
per-access notarial control or an evidential-conservation regime?

**Unblocks.** Ratifies (or blocks) the B6 provision-once operational model
(`docs/gate-0-b5-b6-resolution.md`). Until answered, provision-once is engineering-
ratified but legally contingent.

---

## Section B — CSN déontologie specialist

### B1 — Plénitude referral payout + dashboard-as-advantage (hard-stop #2)

**Facts.** "Plénitude" is a €100 one-time add-on (mandatory for the Proche
vault). 100 % of it is intended to transfer to the notaire via Stripe Connect;
RA takes nothing. The transfer is currently built in checkout but the **payout
is deferred** pending this clearance. Separately, RA provides notaires a **free
dashboard** during the pilot.

**Questions (verbatim from the hard-stops register).**
1. Is the €100 Plénitude Stripe Connect payment permissible under the CSN 2024
   *Règlement national / RPN*, or is it a prohibited *avantage pécuniaire* /
   *apport d'affaires* (fee-sharing / business introduction)?
2. What disclosure language is required for heirs regarding RA's 1.5 % recovery
   fee, given the notaire relationship?
3. Does providing a free notaire dashboard constitute an in-kind advantage that
   creates independent déontologie obligations (or taints the independence of
   the notaire relationship)?

**Unblocks.** Building the Stripe Connect payout leg + notaire-channel go-live.
A "no" on Q1 means re-architecting how Plénitude is collected, so this is
load-bearing for the checkout flow.

---

## Section C — French data-protection counsel (GDPR)

### C1 — Is RA even *processing personal data* when it stores Shard C? (Blocker B4)

**Facts.** Under the locked custody redesign, fragment C is **encrypted in the
client's browser to the notaire's X25519 public key** before it reaches RA. RA
stores only: the opaque ciphertext, a hash of the ciphertext, and a
client-computed hash of the plaintext. **RA never holds the notaire's private
key and cannot decrypt C.** Only the notaire can open it. (This is an at-rest,
passive-adversary guarantee; an active compromise of the JS RA serves is a
separate, tracked engineering risk — B5 — not a question for counsel.)

**Questions.**
1. Given RA cannot decrypt C, is the stored ciphertext **personal data in RA's
   hands** at all? We specifically want this assessed against the CJEU *SRB*
   pseudonymisation reasoning (relative / recipient-dependent personal data,
   Art. 4(1); Recital 26): data may not be "personal" for a recipient who lacks
   any reasonable means to re-identify. If C-ciphertext is **not** personal data
   in RA's hands, what is the minimum we must hold true (no key access, no
   collusion path, documented) for that conclusion to be defensible?
2. If it **is** personal data for RA, which role does RA hold with respect to
   Shard C — **joint controller (Art. 26)**, **processor (Art. 28)**, or a
   **separate/independent controller** for the storage purpose only — and on
   what reasoning? Note the asymmetry: RA *determines the means* of storage but
   has **no access to the content and no role in the purpose** (succession
   execution), which the notaire alone determines.

### C2 — Which instrument do we sign with each notaire?

**Facts.** We have prepared an Art. 28 processor DPA template
(`docs/legal/notaire-dpa-template.md`). The gap register (#3) currently records
the notaire role as **undetermined** between processor (pre-trigger) and
independent controller (post-transmission), and flags it **blocking**.

**Questions.**
1. Following C1, what is the correct instrument: an **Art. 26 joint-controller
   arrangement**, an **Art. 28 DPA** (and in which direction — is the *notaire*
   RA's processor, or RA the notaire's processor?), or **two independent
   controllers** with a data-handover clause and no DPA?
2. Does the role **change at the death trigger** (e.g. processor-like before,
   independent controller after transmission to heirs)? If the role is
   time-dependent, must a single agreement cover both phases?
3. Are there **French derogations** (Loi Informatique et Libertés; CNIL
   guidance on *post-mortem* data, Art. 85 LIL) that modify the EU-GDPR default
   for succession data specifically?

### C3 — Erasure vs Shamir + immutable anchoring (cross-check, gap-register #6/#8)

**Facts.** An Art. 17 erasure on a vault must drop below the Shamir threshold
(destroying ≥2 of 3 shares, or the ciphertext store) — destroying only RA's
share leaves the key recoverable. Audit roots are also anchored to public
ledgers (Solana + Base) and documents to Arweave, all **ciphertext / hashes
only, never cleartext PII**.

**Question.** Confirm our erasure model is sufficient: (a) crypto-shredding that
drops below the Shamir threshold satisfies Art. 17 for the vault contents; and
(b) immutable on-chain **hashes / Merkle roots** (containing no plaintext
personal data) do not themselves violate Art. 17 storage-limitation, given the
underlying data is separately erasable. Flag if a DPIA must record this.

### C4 — Is browser-delivered client-side crypto acceptable for succession data?

**Facts.** The pilot performs the Shard C sealing in the user's browser using
JavaScript that RA serves. A council review (2026-06-21) confirmed an irreducible
residual: an active, ceremony-time compromise of the served JS could capture
plaintext C which, combined with RA's own decryptable share B, **reconstructs that
vault's key — non-retroactively, bounded to vaults created in the compromise
window.** RA's position is that this is defensible under Art. 32 (risk-based,
state-of-the-art) with compensating controls (in-runtime signed-bundle
verification, out-of-band notaire-key fingerprint, on-chain transparency, honest
disclosure) and a native client committed to v1.1.

**Question.** Is browser-delivered client-side cryptography categorically
unacceptable for data of this sensitivity under CNIL / ANSSI expectations, or is a
documented residual-risk acceptance (in a DPIA) plus a committed v1.1 native
client an acceptable interim for a ≤20-notaire pilot? **Please also verify or
refute** specific claims surfaced but NOT verified in review: (i) an ANSSI web-
application recommendation said to require an out-of-browser trusted UI or a
native client for browser-based crypto; (ii) any CNIL enforcement treating web-
only key handling of sensitive data as requiring a DPIA + native fallback.

**Unblocks.** Confirms or breaks the D1 (B5) residual-acceptance posture
(`docs/gate-0-b5-b6-resolution.md`). A "categorically unacceptable" answer makes
the native client a hard prerequisite, not a v1.1 item.

**Unblocks (C1–C4).** First notaire onboarding (GATE-0 step 3) and the
ShareEscrow / ShardCCustodyView refactor (steps 4–7). The instrument from C2
must be **signed with each notaire before they onboard** (GATE-0 final gate).

> ⚠️ **Legal Advice Disclaimer.** Section C involves special-category-adjacent
> succession data, controller/processor determination, and cross-border
> immutable storage — all high-stakes. The framing above (incl. the SRB
> relative-personal-data argument and the Art. 26-vs-28 split) is our working
> hypothesis for counsel to confirm or correct, not a settled position.

---

## Section D — French tax counsel

### D1 — TVA on the recovery fee (hard-stop #4)

**Facts.** RA's 1.5 % recovery fee is a service fee charged to the estate.

**Question.** Is the fee subject to TVA at the standard 20 % rate, or does any
exemption/reduced rate apply given its succession-coordination nature? Confirm
invoicing and whether TVA changes if the estate or an heir is non-French-resident.

**Unblocks.** Correct invoicing on the first recovery case (affects checkout +
accounting).

---

## Section E — Financial-regulatory counsel (ACPR / DSP2)

### E1 — Asset-discovery scope (hard-stop #5)

**Facts.** At death, RA coordinates contact with banks/insurers to help heirs
locate and claim assets, acting under the notaire's authority (*mandat
administratif* level). RA does **not** touch payment accounts or move money.

**Question.** Confirm that asset-discovery / coordination activity does **not**
require PISP/AISP licensing under DSP2, and that RA stays below any ACPR-regulated
threshold by operating under notaire authority rather than as a financial
intermediary. Flag the boundary we must not cross.

**Unblocks.** Scaling the concierge / asset-discovery activity (relevant to
later sessions, not the immediate custody refactor).

### E2 — Provisioning vehicle for the «à vie» promise (added 2026-07-07)

**Facts.** Every vault is sold with lifetime («à vie») transmission included.
The live FAQ commits to Arweave permanence, notaire-held key fragments,
open-source reconstruction tools, and constituting a *fonds de dotation* before
€1M annual revenue. A pricing-review decision proposes going further: a fixed
slice of each vault/product sale (~€12) visibly set aside to fund the decades of
waiting, described to customers with escrow-like language.

**Questions.**
1. Which legal vehicle can actually hold per-sale provisions for a 30+ year
   service obligation — *compte séquestre* with a third party, *fiducie-sûreté*,
   dedicated *fonds de dotation*, insurer-backed guarantee, or simple accounting
   provision? What does each cost to run at our scale?
2. What may we lawfully **say** on a marketing page about it? Is «séquestré» /
   "escrowed" an actionable misrepresentation (pratique commerciale trompeuse,
   Code de la consommation) if the vehicle is a mere internal provision?
3. Does a contractual wind-down clause (hand-off of custody duties to notaires /
   the fonds if RA ceases) need specific drafting to be enforceable by consumers?

**Unblocks.** Any «X € provisionné/séquestré» line on the pricing pages. Until
answered, pages keep only the existing FAQ commitments.

### E3 — Concierge prepayment + revalorisation clause (added 2026-07-07)

**Facts.** Concierge is a €149 add-on pre-paid at vault creation and executed at
death — potentially decades later. A pricing-review proposal adds a
*revalorisation* clause (the prepaid amount tracks costs over time) and,
eventually, insurer underwriting of the obligation.

**Questions.**
1. Does a prepaid-at-death service with a revalorisation clause fall within (or
   adjacent to) the regulated regime for *contrats obsèques* / formules de
   financement d'obsèques (loi Sueur, Code des assurances L.2223-33-1 et seq.)?
   If yes, does RA need an insurer partner or ORIAS intermediary registration
   before selling it?
2. Absent revalorisation, is the current plain €149 prepayment safely outside
   that regime? What consumer-law treatment applies to a prepayment RA may hold
   for 30+ years (prescription, dormancy, refund on rétractation)?

**Unblocks.** Adding the revalorisation clause and any insurer-underwriting
language. The plain €149 prepaid Concierge as currently sold is presumed OK but
confirm under question 2.

### E4 — Found-assets success commission (added 2026-07-07; cross-ref A2, E1)

**Facts.** A pricing-review proposal adds a contracted, capped success fee on
dormant assets RA's coordination actually recovers for heirs (AGIRA / Ciclade
paths) — "paid from what we find, never from what they owned." Ciclade is free
by design and the Caisse des Dépôts publicly warns against paid intermediaries;
*généalogistes successoraux* operate a court-tested revelation-contract model
that is the closest legal analogue.

**Questions.**
1. Is a capped contingency fee on recovered dormant assets lawful for a
   non-généalogiste commercial operator acting under notaire authority? Which
   contract form (contrat de révélation analogue, mandat) and which caps/percentages
   are defensible?
2. Does charging a success fee tied to Ciclade/AGIRA recoveries create consumer-law
   or reputational-regulatory exposure given CDC's free-service positioning —
   and does it jeopardise any future CDC/AGIRA partnership?
3. Interaction with A2 (recovery-fee classification) and E1 (asset-discovery
   scope): does the success fee change RA's regulatory characterisation?

**Unblocks.** The found-assets commission line in the pricing ladder (currently
parked with Phase 4c / Session 19+ gates; nothing built).

---

## What we will NOT build until answered

| Parked work | Gated on | GATE-0 step |
|---|---|---|
| Death-path B+C access enforcement (findings #5/#6) | **A1** | step 9 |
| Shard C custody refactor (NotairePartner keypair → ShardCCustodyView inversion) | **C1/C2** | steps 2–7 |
| Notaire onboarding (identity-bound pubkey) | **C2** signed instrument | step 3 |
| Stripe Connect Plénitude payout | **B1** | — |
| First live recovery case + invoice | **A2, A3, D1** | — |
| «Provisionné/séquestré» funding language on pricing pages | **E2** | — |
| Concierge revalorisation clause / insurer underwriting | **E3** | — |
| Found-assets success commission (pricing-ladder line) | **E4** (+ A2, E1) | — |

**Not gated on counsel (engineering-owned, still required before onboard):**
B1 notaire-pubkey identity binding, B5 client-integrity (SRI/CSP/signed builds),
B6 A+C live-access last mile. Counsel returning does **not** clear these — they
need written design resolutions of their own.

---

## Engagement note

A1 + A2 + A3 likely sit with one succession/notarial firm; B1 needs a CSN
déontologie specialist (often a different practitioner); C1–C3 need a
data-protection specialist; D and E may each need their own. Sending the
self-contained sections in parallel — rather than one firm serially — is the
fastest path to clearing the gate. Record answers back into
`docs/legal/gdpr-gap-register.md` (items #3, #6) and `docs/gate-0-shard-c-custody.md`
(B3, B4), and only then update project memory (currently deliberately withheld
while B3/B4 are open).
