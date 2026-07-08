# RestAssured — Product Specification v1.1

**Internal working document.** Source of truth for v1 traction MVP build, landing page, and CTO handoff. Not a polished investor deck.

**Authors:** Oluwatobi Oladapo (Founder & CEO), Larry Omoareghan (Co-Founder & CPO), Oluwabunmi Balogun (Co-Founder & CGO) + Claude. Built iteratively across sessions, grounded in primary French legal/regulatory sources where applicable.

**Status:** Locked architecture (Option B — destination architecture from day one), locked commercial model, open questions flagged explicitly in §10.

**v1.1 changes from v1.0:** Architecture upgraded from "WebCrypto + Shamir only" to full destination stack (ERC-4337 heir access, Arweave document storage, ZK commitments, L2 audit anchoring + Arweave closure archive) shipped from day one. Shamir model corrected to **2-of-3** (User Device A + RA Server B + Notaire C, reconstruction via B+C) matching Image 4 of the architecture diagrams. Notaire case file now explicitly includes pre-filled déclaration de succession formulaire 2705-SD. Notaire commercial model corrected (Plénitude is one bundled price split via Stripe Connect: RA keeps its own service fee, the notaire's advisory honoraire — e.g. €100 of €249 Solo — is routed 100% untouched to the notaire; RA takes 0% of the notaire portion, so no apporteur d'affaires / rétrocession; no Tier 2 because matched notaire is locked-in). Build plan extended from 14 to 26 sessions to reflect added cryptographic depth and all-four-vault-types self-service. Security audit budget added as launch prerequisite.

**Build philosophy: integrators of audited cryptography, not authors of cryptography.** The team + Claude + Claude Code build v1 using mature, audited SDKs (Privy Shamir, ZeroDev/Alchemy ERC-4337, Arweave Storage SDK, Lemonway/Mangopay, snarkjs/circom commitments). We never write new cryptographic primitives. We never deviate from documented usage of audited libraries. A contracted French infosec consultant reviews the cryptographic flow before launch (€5-15K, non-skippable). This is how Option B is buildable without a full-time CTO at v1.

---

## 1. Executive Summary

**RestAssured is a Smart Will Vault that orchestrates the transmission of personal legacies in France.**

The vault is the legal anchor — a notaire-authenticated, FCDDV-facilitated, cryptographically sealed coordination layer for what should happen with a person's estate at their death. The transmission engine ensures the right intentions, documents, and asset inventories reach the right people and institutions at the right time.

The notaire performs the legal acts of succession under French law. RestAssured coordinates everything else that needs to move around those legal acts.

Transmission is included in the lifetime vault purchase. Three optional enhancers — Maintenance du coffre, Memory Capsule, and Asset Recovery — make the transmission more accurate, richer, and more financially valuable.

**[RESOLVED (GATE-1) — `api/core/services/recovery.py:can_release_shard_c()` no longer gates on `RecoveryFee.paid`. It gates on `Vault.trigger_state == FULLY_TRIGGERED` (death confirmed) and `RecoveryCase.status` reaching `APPROVED` or later (heir verification), per PRODUCT.md's active-at-death policy. "Heirs never pay to access the transmission" is now true in code — the recovery fee remains a separate, non-blocking commercial step. RecoveryFee itself is still a flat 1.5% fee (see the marker below); that pricing model is unchanged by this fix.]**

**Identity:**
- Technically: a cryptographic protocol with WebCrypto envelope encryption + Shamir 2-of-3 Secret Sharing + ERC-4337 account abstraction for heir access + Arweave encrypted document storage + ZK commitments for inventory and beneficiary integrity + L2 hash anchoring for audit trail + Arweave permanent archive at closure. All v1.
- Legally: a notaire lead-gen and workflow-acceleration engine integrated with FCDDV and (post-partnership) Genapi/iNot.
- Commercially: a six-layer revenue cake covering D2C vaults, B2B SaaS, recurring maintenance, asset recovery commissions, and (post Series A) institutional APIs.

**v1 ships:** Three consumer vault tiers (Solo, Joint/À deux, Guardian/Protection) plus the MJPM B2B tier — all self-service from day one — with notaire pairing from day one, full destination cryptographic architecture (Shamir 2-of-3 with notaire physical custody, ERC-4337 heir access via WebAuthn passkeys, Arweave document storage with permanent archive at closure, ZK commitments, L2-anchored audit trail), post-mortem orchestration including pre-paid closure letters, pre-filled déclaration de succession 2705-SD for the notaire, and asset-recovery commission infrastructure via Lemonway/Mangopay PSP partnership. The multi-owner schema (VaultOwnership join table) makes all three consumer tiers incremental UI on a shared architecture, not separate builds.

**v1 does not ship:** FranceConnect (DINUM application post-SAS, 3-4 weeks if eligibility holds; Stripe Identity is the v1 substitute), full document-level ZK proofs (production benchmarks at 7+ seconds incompatible with v1 UX; ZK commitments for metadata only in v1), DSP2 Open Banking / Living Inventory automation (v1.1 target — two blockers: (1) AISP licensing is UNSETTLED per multi-model regulatory cross-check May 2026; a business presenting consolidated account information to end users likely needs its own ACPR AISP registration, not just a commercial aggregator arrangement — ACPR-facing fintech counsel required before any open banking feature ships; (2) SCA UX and per-call cost economics), NF 203 certification (12-18 month audit), SecNumCloud RA-self-qualification (host on qualified provider in v1).

**Market positioning (from pitch deck, target outcomes — not yet proven metrics):**

**Resolution market (annual flow):**
- French succession market: ~640,000 successions per year (INSEE death data), of which ~80% require notarial intervention per Conseil Supérieur du Notariat — approximately 480,000 notarially-managed successions annually
- Average succession timeline today: 6-9 months for a standard case (multiple French notarial sources, 2025-2026). 6 months is the legal deadline for the tax declaration after which penalties apply
- RestAssured target outcome: reduce to 4.2 months (approximately -30%) via Phase 4 automation (pre-filled case file, parallel administrative tasks, automated closure letters via La Poste API)
- Notaire workflow efficiency: 4-6 hours of document collection per case → under 30 minutes (the case file arrives pre-filled, the notaire reviews and signs)
- Target notaire network for v1-v2: 350 partner études (out of ~5,000-7,000 études in France total)

**Prevention market (stock — the primary RestAssured opportunity):**
The resolution market describes what happens after death. The prevention market is where RestAssured sells: the stock of French households who have assets worth protecting and no organised succession plan. This is the larger and more commercially actionable number.
- France: ~30 million households total. 57.2% own their primary residence (INSEE Logement survey 2023-2024) — approximately 17 million homeowner households
- Core 35-54 age bracket: approximately 8-10 million homeowner households in active asset-accumulation phase. Patrimoine brut increases steeply between 30 and 45 as households acquire primary residence; median patrimoine of homeowner households is €328,000 (INSEE 2021)
- Estimated proportion with no will or inadequate succession organisation: 70-80% (will penetration in France is low; notaires report the majority of successions they handle involve clients who had never organised their situation)
- **French prevention market TAM: ~6-8 million households who own assets and lack organised succession planning**
- At 1% penetration and €280 blended average per vault: ~€17-22M ARR. At 4% penetration: ~€67-90M ARR. Full penetration over a decade: €150-200M ARR ceiling for France alone

**Primary demographic focus (grounded in INSEE data, 2022-2024):**
User research and demographic data point to three tiers of succession-planning relevance in the 35-50 age group:

*Tier 1 — Primary focus, highest density:*
Mainstream French 35-50 homeowners. 56% of households aged 40-49 own property (INSEE Logement 2024); peak mortgage-repayment phase with asset accumulation underway; réserve héréditaire creates genuine planning need for blended families, unmarried couples, and recently divorced. Four highest-urgency sub-segments: (a) blended families post-divorce/remarriage, (b) unmarried couples with joint property, (c) recently divorced with stale beneficiaries on insurance policies, (d) self-employed with business assets. These four cover the research profiles Mathieu, Camille, Thierry, Sophie, and Hélène.

*Tier 2 — Secondary, worth engaging lightly:*
Second-generation Maghrebi and African-origin French aged 35-50. Property ownership converging with mainstream (55-63% for those with two immigrant parents aged 40-59, INSEE 2023). The Maghrebi second generation is the largest diaspora cohort currently at working age. Cultural attitudes to formal death-planning more varied than first generation. Worth reaching through existing fintech/banking touchpoints; not a dedicated community GTM investment at v1.

Note on first-generation African immigrants: property ownership rate is under 25% (less than half the rate of other immigrants); poverty rate 37.7-39.5%; average income €16,910/year (€1,409/month) (INSEE 2023). The addressable market within this group is structurally small, and cultural resistance to formal death-planning (taboo, family-will-handle-it norms documented in academic research) reduces conversion further. This is a v3+ segment gated on second-generation cohort aging into the 35-50 bracket over the next decade.

*Tier 3 — Future segment:*
Second-generation sub-Saharan African French. 41.1% of this group are currently under 15 (INSEE 2024) — the 35-50 cohort is genuinely small today. Right segment in 10-15 years. Founders' community identity is a trust amplifier for the motivated sub-segment now (Kwame, Omar profiles), but not a market-scale opportunity at v1.

**Competitive positioning — why RestAssured is not Farewill:**
The relevant UK comparator is Farewill (founded 2016, raised £30M+, acquired by Dignity for £12.9M in shares in late 2024 — less than total capital raised, after 8 years, still loss-making at acquisition). Farewill's outcome is the result of building a simple product in a commoditising market without structural moat: in the UK (common law, no notarial system, no forced heirship), a will is a simple document and any solicitor, LegalZoom clone, or bank can offer an equivalent. Farewill competed on UX and price against unlimited substitutes.

RestAssured's notarial complexity is the moat, not a burden. In France (civil law, réserve héréditaire, notarial succession mandatory for property estates), the product cannot be replicated by a well-funded entrant because the notaire network cannot be bought, only earned. Every competitor faces the same institutional relationship problem the founders face — and each country they enter faces it again. The difficulty is the barrier. Doing the simpler thing (UK-style digital will without notarial anchoring) would mean entering a market where Farewill already established that the outcome is a sub-€20M acquisition after £30M invested.

**European expansion — honest sequencing:**
France alone is not sufficient for unicorn status. Full civil law Europe (France + Germany + Italy + Spain + Belgium) collectively represents ~2.8-3M annual successions and ~65-70M homeowner households in the 35-54 demographic. At 2-3% penetration and €280 blended average: €360-590M ARR — unicorn territory at 5-7x revenue multiple.

The constraint on European expansion is not technology or capital — it is notarial network building from scratch in each country without inherited institutional relationships. The realistic sequencing:

- **Year 1-2:** France — first 350 notaire partnerships, 1,000-5,000 vaults, pilot clients for investor demo
- **Year 2-3:** Belgium launch via French notaire bridge contacts. Same notaire system, same language (Wallonia/Brussels), legally identical product. ~20% TAM addition with minimal adaptation
- **Year 3-4:** Spain feasibility with Spanish product lead hire. Notario system, legítima equivalent. Regional variation (Catalan, Basque) adds complexity but is manageable
- **Year 5+:** Spain soft launch. Germany and Italy in pipeline — largest market and most relationship-driven market respectively, both requiring proper local teams and warm institutional introductions that cannot be rushed
- **UK: explicitly avoided.** Common law, no notarial system, no forced heirship — Farewill's territory, different legal architecture, no product advantage

The investor narrative: "France is the spine and proof point. Belgium is the natural first adjacency — 12-18 months post-traction, same system, same language. Spain is Year 4. Germany is the prize and the long game. We are not promising Europe in 5 years. We are promising France + Belgium generating real revenue, Spain in soft launch, and Germany in pipeline — which is the civil law European footprint that justifies the unicorn trajectory."

These are positioning metrics for the marketing site and the deck. They become real measurements once pilot notaire offices have processed actual successions through the platform.

---

## 2. Legal Foundations

These are the primary French legal facts the architecture must respect. Each is grounded in primary source.

### 2.1 Forms of testament

French law recognizes four forms of testament under Code civil Article 969 and the Washington Convention of 1973:

- **Testament olographe** — entirely handwritten, dated, and signed by the testator. Most common form. Article 970 is strict: any typed content, dictated text, or third-party assistance invalidates it. Cour de cassation 17 May 2024 confirmed a testament dictated to a third party and signed by the testator is not valid.
- **Testament authentique** — dictated by the testator to a notaire in the presence of two witnesses or a second notaire. Strongest probative value. Regulated cost ~€135 TTC. FCDDV inscription is automatic and mandatory.
- **Testament mystique** — written by the testator or a third party, sealed in an envelope and remitted to a notaire in the presence of two witnesses. Rare in modern practice.
- **Testament international** — Washington Convention form, valid across signatory jurisdictions regardless of nationality, residence, or asset location.

RestAssured must accommodate all four. v1 focuses primarily on olographe (the most common) and supports authentique via referral to the matched notaire's full appointment process. Mystique and international are surfaced as options for users who explicitly need them; the user is directed to their notaire for execution.

### 2.2 The vault is not the testament

Under current French law (Decree 2023-672 of 28 July 2023, confirmed by Cour de cassation 12 January 2024), an olographic testament cannot be drafted electronically. A scan of a handwritten testament has evidentiary value only — the paper original remains the only legally valid testament. RestAssured stores the scan as part of the vault inventory with a clear disclaimer: this is a working copy. The original paper must be safe-stored and is what the notaire will require at succession.

The product never claims the digital vault contains "the will." It contains intentions, instructions, inventories, beneficiary designations, and a scan of the will for reference. The will itself is paper.

### 2.3 FCDDV registration

The Fichier Central des Dispositions de Dernières Volontés, managed by ADSN, is consulted by every notaire at the opening of every succession. Registration is:

- **Facultative for olographic and mystic testaments** — strongly recommended but not legally required. The user can choose to register or not.
- **Automatic and mandatory for authentic testaments** — the notaire registers as part of drafting the testament.

Cost: approximately €12.88-18.45 TTC (2025-2026 figures), paid to the notaire as part of their service. Not a standalone RestAssured charge.

RestAssured facilitates the registration step but does not perform it (only notaires can register at FCDDV). The product must handle the state where a will exists in the vault but is not FCDDV-registered.

### 2.4 The notaire's role

The notaire performs the *règlement de la succession*: opens the succession, identifies heirs, calculates réserve héréditaire and quotité disponible, drafts the acte de notoriété, handles the déclaration de succession to tax authorities, manages real estate transfers via acte authentique, and consults FCDDV for any testament.

The notaire reads testaments to authenticate them. ZK proofs cannot substitute for this — the notaire's professional duty requires reading the content.

Réservataire heirs (legally protected heirs, usually children) have a legal right to view the full testament even if disinherited, to verify reserved-portion compliance. RestAssured's access controls must not prevent this; the notaire ultimately controls who sees the testament's content per French succession law.

### 2.5 Vital-status certification

INSEE's *Fichier des personnes décédées* is a monthly downloadable public CSV/TXT dataset, free since October 2019. **INSEE explicitly disclaims that this data can be used to certify whether someone is alive or dead.** Town halls have a one-week legal delay to report deaths; additional postal/processing delays apply. The file may contain deaths reported late from prior months.

Using INSEE as the primary trigger for irreversible automated transmission is incompatible with INSEE's own disclaimer. The notaire's manual confirmation against a verified acte de décès (issued by a mairie) is the legally sound primary trigger. INSEE is used post-hoc as an audit corroboration check.

### 2.6 Estate fund handling

Collection of funds on behalf of third parties in France is regulated by the ACPR under Code monétaire et financier Articles L.522-17 and L.526-32. RestAssured cannot directly hold or split estate funds without an ACPR agrément.

The standard market route — used by virtually every French marketplace — is partnership with a licensed Payment Service Provider (Lemonway or Mangopay), with RestAssured acting as payment agent. Funds flow through the PSP's cantonnement (ring-fenced) account; RestAssured never holds them directly. KYC of the heir is required before disbursement.

---

## 3. Product Architecture

### 3.1 The Smart Will Vault (core product)

A user purchases a Smart Will Vault during their lifetime. The purchase includes:

- Vault creation with WebCrypto envelope encryption
- Shamir Secret Sharing key ceremony (2-of-3 threshold, see §3.4)
- Notaire pairing (matched or introduced, see §3.2)
- Document upload with client-side encryption (testament scan, asset inventory, life insurance, bank account info, property deeds, healthcare directives, personal letters, instructions)
- Beneficiary designation with dual-layer access logic (General Section + per-beneficiary folders, see §3.3)
- FCDDV facilitation (paper testament mail-in to notaire, registration at notaire's discretion per user's request)
- Active Heartbeat user engagement (monthly biometric tap, freshness check, audit trail)
- Quarterly Silent Pings on heir contact metadata
- Audit log with tamper-evident hash chaining
- Post-mortem transmission of everything in the vault according to user's filtered-release rules
- Notaire-branded post-mortem reveal to heirs with FranceConnect or Stripe Identity verification
- Pre-filled estate case file delivered to notaire at death

**The transmission is included.** Buying the vault buys the transmission. There are no surprise charges to the family at death for the core promise.

**[PARTIALLY RESOLVED (GATE-1) — the gating half of this marker is fixed: `RecoveryFee` no longer unconditionally gates Shard C release (see the §1 marker above). `RecoveryFee` itself is still a flat 1.5% of gross estate value (floor €300/cap €5,000, `models.py:1519-1560`) — that pricing/fee-structure question is untouched by this fix and remains open if it needs revisiting.]**

### 3.2 Dual-entry onboarding

**Entry A — D2C.** User finds RestAssured via the website or app. Selects vault type. Optional Plénitude upgrade (+€100). Pays online. Walks through self-service Smart Will Wizard. Platform's matching engine pairs them with a partner notaire (geographic proximity, language, specialty). FCDDV registration handled by mail-in workflow if user chooses. Shard C generated by RestAssured, transmitted to the matched notaire via secure channel for safe-storage in the étude.

**Entry B — B2B2C.** Notaire (active partner per §6 commercial model) introduces RestAssured to their existing client as a premium legacy service. Plénitude is the standard delivery at this entry path — the notaire is already in the room, conducting the appointment, generating Shard C at the étude themselves. The vault is at the Plénitude price by default (Solo €279, À deux €399, Proche protégé €349 — Plénitude included in the Proche protégé price; recomputed 2026-07-07 against the 2026-06-15 canonical base of €179/€299/€349 + €100 Plénitude). That bundled price splits via Stripe Connect into RA's own service fee and the notaire's advisory honoraire (e.g. €100 of the €279) routed 100% to the notaire — RA takes 0% of the notaire portion, which is what clears the apporteur d'affaires interdiction (see §6 Layer 1b).

Same product, two delivery paths, different default service tiers.

### 3.2.1 B2B2C channel architecture — four channel types, three roles, phased

The notaire is the v1 B2B2C spine, but it is not the only intermediary pipeline, and the channels play *different roles* — conflating them into one undifferentiated "B2B2C" undersells the largest funnel. There are four channel types serving three distinct roles:

**Role 1 — Legal authority (the spine). Notaires.** Highest institutional trust in France, owns the legal act of succession, is the post-mortem executor, holds Shard C, is irreplaceable in the architecture. v1 channel. Signable one étude at a time by a solo founder — which is exactly why it's the v1 spine. Notaires self-select for already-motivated clients, so strong but not mass-market alone.

**Role 2 — First responder at death; lifetime-vault origination; and early activation. Funeral directors (pompes funèbres) and prévoyance-obsèques sellers.** Critically, the funeral director is usually the *first* professional the family contacts — reachable 24/7, called within 24 hours of death, often before the family has even thought about which notaire to use. The French death sequence is: doctor certifies death → family calls pompes funèbres (day 0-1) → death declared at mairie (within 24h, often by the funeral director) → burial/cremation (within ~6 working days, funeral-director-run) → first notaire appointment (recommended within 15 days) → déclaration de succession (within 6 months). The funeral director runs the entire first week; the notaire enters days later. French notarial sources confirm a will or contrat obsèques "souvent, est porté à la connaissance des héritiers bien après les funérailles" — arrangements often surface *after* the funeral.

This gives funeral directors two genuinely distinct roles — origination (lifetime vaults) and activation (a deceased's vault):

*2a — Origination, focused on pre-need self-planning (a lifetime-vault channel comparable to notaires).* The funeral director introduces RestAssured to a living, healthy person arranging their own funeral ahead via a contrat obsèques en prestations — "préparer, de son vivant, ses funérailles" — often before or without any notaire. This person is calm, planning deliberately, and has already self-selected into death-preparation by arranging their funeral, which makes them pre-qualified for a Smart Will Vault. Funeral planning is the emotionally approachable, concrete "I don't want to burden my kids" decision; the will conversation feels intimidating or "for rich people" and gets deferred or skipped. French funeral agencies already do a paper-based, funeral-scoped version of RestAssured's job (France Obsèques and others accept "dépôt des volontés (à valeur testamentaire)" at the agency when the client has no will). RestAssured at this moment captures the vault, then bridges the client to a matched notaire for the will — reaching the death-preparation-minded-but-notaire-avoidant segment the notaire-first model misses. This is the sequencing correction: the journey often runs funeral-director-first → notaire-later (or notaire-never), not the reverse. **This is the primary funeral-director origination channel.**

*Not an origination channel: the bereaved at the moment of death.* An earlier draft treated grieving survivors as a sales target. That is rejected on dignity grounds — someone who has just lost a spouse cannot meaningfully evaluate a Smart Will Vault, and pitching it at them would make RestAssured feel predatory at the exact moment trust matters most, contradicting the product's whole posture. At most, the funeral director may leave information for the family to consider later, on their own timing, with no pitch and no pressure. Any vault the bereaved eventually create comes through the normal channels when *they* are ready — not through a grief-moment upsell.

*2b — Early activation of the deceased's vault.* If a RestAssured vault holder dies and the family calls the funeral director first (the common case), the funeral director can be the one who discovers the vault exists and surfaces its funeral-wishes content *immediately* — days before the notaire opens the succession, at exactly the moment those wishes are needed. This is service to the bereaved, not a sale. The full legal/asset transmission still waits for notaire confirmation (§Phase 3), but the funeral-wishes layer of the General Section can release on funeral-director-initiated, family-corroborated notice, ahead of the notaire. See the Phase 3 note below on this earlier funeral-wishes release path.

**Role 3 — Distribution at scale. Insurers, mutuelles, retail banks.** This is the *largest eventual funnel and the best match for the core 35-50 demographic* — but it is explicitly NOT a v1 channel. MAIF, Macif, Matmut, Malakoff Humanis, Banque Postale, Banque Populaire, Crédit Agricole, Crédit Mutuel already sell assurance obsèques and assurance décès to mass-market families, and some already do a primitive version of RestAssured's job (MAIF's Sollicitudes contract includes "recueil de vos dernières volontés et collecte de vos contacts administratifs"; Malakoff Humanis bundles PFG prestation contracts). They reach millions of households at the exact prévoyance and mortgage-origination trigger moments. RestAssured could be the digital legacy layer an insurer white-labels or bundles.

But the 2026 research is unambiguous on timing: insurer/bank partnerships require *proof before signing* (controls, testing regimes, incident playbooks, DORA-grade operational resilience evidence) and happen between funded, proven players (AXA + bolttech, Sompo + Zego) through 6-18 month enterprise sales cycles. A pre-launch startup with zero users and no completed security audit does not get a MAIF partnership. **This channel is post-traction (v2-v3), gated on exactly the things v1 is designed to produce: a live product, a security audit, real notaire references, and usage data.** Putting it in the v1 GTM would pull focus toward enterprise cycles that can't close yet. It is documented here as the primary expansion channel, not built in v1.

**Role 3 (narrower) — Brokers and the wealthy-segment advisors.** Courtiers en assurance (ORIAS-registered) reach mass-market clients and could bundle RestAssured — a v2 conversation, lighter than a carrier partnership. CGP/CGPI, avocats fiscalistes, and family offices cluster around the €250K+-to-invest segment that RestAssured explicitly de-prioritizes (they have CGPs precisely because they're wealthy); useful for the occasional higher-net-worth vault that walks in, never the core GTM. Experts-comptables reach business owners (transmission d'entreprise) — a narrower v2+ niche.

**Role 4 — Employee benefit (longest-term, best demographic match). Group prévoyance via employers / mutuelles d'entreprise / CSE.** French employees often hold collective prévoyance through their employer. A Smart Will Vault as an employee benefit reaches working 35-50 adults at scale with a near-perfect demographic match. B2B2C2C, longest to set up, v3+ roadmap.

**Why this doesn't change v1.** The forward-compatible architecture already supports the insurer/bank channel when its time comes: the multi-owner schema, the versioned REST+GraphQL API layer that becomes the institutional API (§3.7), and the Stripe Connect rails are the same primitives a white-label or embedded-distribution partnership would consume. Widening from notaire-spine to insurer-distribution is a partnership-and-integration activation, not a re-architecture — consistent with the forward-compatibility principle. v1 builds the spine (notaires + funeral directors); the scale channels plug in post-traction.

**Regulatory note per channel.** The notaire channel runs under Code de déontologie des notaires (apporteur d'affaires rules, handled via the bundled-pass-through structure in §6 — RA collects one price, keeps only its own service fee, routes the notaire's honoraire 100% to the notaire and takes 0% of it, so no rétrocession). The insurer/mutuelle/bank channel runs under a *different* framework — Code des assurances / Code de la mutualité, ORIAS registration, the DDA (Directive Distribution d'Assurances) — and intermediation/commission rules differ accordingly. That's a separate legal-counsel item to open before any Role 3 conversation, flagged in §10.

### 3.3 Dual-layer beneficiary access

Each designated beneficiary has access to two distinct layers at the post-mortem moment:

**Layer 2 — General Section (shared by all beneficiaries).** Universal legacy content that every designated heir sees:
- Funeral wishes and instructions
- Family message or farewell letter intended for everyone
- Roster of designated beneficiaries (so each heir knows who else is involved)
- High-level asset inventory (categories and totals, not specific account numbers)
- Identity of the notaire handling the succession
- Reference to the testament's existence and the notaire holding it

**Layer 3 — Per-beneficiary filtered folders.** Each beneficiary has their own private folder visible only to them:
- Personal letter from the deceased to that specific beneficiary
- Documents assigned specifically to them per the user's instructions
- Asset designations specifically for them (life insurance beneficiary designation, specific bequests)

**Layer 1 — The testament itself.** Remains a paper document handled by the notaire under French succession law. The notaire controls who sees it (réservataire heirs have legal right to view it). RestAssured stores the scan as evidentiary copy in the notaire's case file.

The "Anti-Murder Clause" applies to Layer 3 specifically: per-beneficiary folders are not visible during the user's lifetime, and the user can configure that certain folders only reveal *to other beneficiaries* (not the originally designated one) under specific conditions. Layer 2's existence is also hidden during life — heirs have no notification of being designated until death is confirmed.

**Conditional Permission Logic (post-mortem release matrix).** Beneficiary access is not binary (see / don't see). The user configures a matrix at vault creation, where each recipient gets specified content under specified conditions, all at post-mortem:

- **Spouse → full vault access, immediately at the Sorting Hat reveal moment**
- **Notaire → bank files, asset inventory, FCDDV reference, pre-filled 2705-SD, immediately at reveal**
- **Children → summary section only, immediately at reveal (not bank account numbers)**
- **Specific named heirs → specific folders with conditional release** — examples: "only if my spouse pre-deceased me" (contingent succession), "only after recipient completes KYC verification" (gating on identity), "delayed 30 days for cooling-off" (delayed release), "only if [named co-recipient] has also been notified" (co-validation)

This is the "Right Doc to the Right Person at the Right Time" pattern from the original Ian walkthrough. All releases happen post-mortem — the Anti-Murder Clause holds during lifetime — but within the post-mortem flow, releases are not all simultaneous and not all uniform.

**Forced-heirship pre-validation (réserve héréditaire check).** During beneficiary designation, the platform computes the user's réserve héréditaire and quotité disponible per Code civil Articles 912-919 (1/2 with 1 child, 2/3 with 2 children, 3/4 with 3+ children; spouse becomes réservataire to 1/4 only when no descendants). If the user's planned designations would allocate more than the quotité disponible to non-réservataire heirs, the platform surfaces an informational warning: *"Votre répartition prévue dépasse votre quotité disponible (€X) selon le Code civil. Nous vous recommandons d'en discuter avec votre notaire avant de finaliser."* This is **informational, not advisory** — the platform does not interpret legal options or recommend changes (which would risk being characterized as illegal practice of law / exercice illégal du droit). The user can proceed with the planned designation; the warning is for awareness only. The pre-validation is computed client-side from the user's declared family composition and asset values; no legal-interpretation logic is server-side.

**[NOT YET BUILT — this section describes the réserve/quotité engine as shipped. It does not exist anywhere in the repo today (neither `apps/app` nor `api/core`) — this is a greenfield build, not a description of current behavior. See `packages/rules` scoping.]**

This pre-validation is one of the concrete differentiators captured in the original Ian walkthrough: the platform pre-validates documents for French legal usability rather than just storing them, so the family doesn't face legal rejection at succession.

### 3.4 The Shamir 2-of-3 key ceremony

At vault creation, the user's Master Encryption Key (MEK) is split via Shamir Secret Sharing into 3 shares with a reconstruction threshold of 2. The 2-of-3 model matches the three architecturally-required parties (user, RestAssured, notaire) without adding redundant social complexity. Note that the MEK is used for post-mortem reconstruction; daily user access uses a separate Daily Access Key (DAK) derived from password + WebAuthn (see §3.5).

**Share assignment (matches Image 4 of the architecture diagrams):**

- **Shard A — User Device (biometric-protected).** Stored in the user's browser IndexedDB, protected by user's WebAuthn passkey (Face ID, Windows Hello, or device biometric). At post-mortem, this shard is effectively unavailable because the user can no longer authenticate. The shard is technically still on the device but the protocol assumes it cannot be recovered.
- **Shard B — RA Server (encrypted).** Stored on RestAssured servers, encrypted at rest. RestAssured can release this shard under defined conditions (notaire confirmation of death received, audit log entries created). RestAssured holds the shard but the *protocol* — not RA's discretion — controls release.
- **Shard C — Notaire physical custody.** The difference between paths is *how Shard C reaches the étude and what physical artifact results*, not whether it gets there. In **Standard path**: Shard C is generated by RestAssured at vault creation and transmitted digitally to the matched notaire via secure channel; the notaire files it as part of their partner obligation. No appointment, no certified physical binder, no in-person session. In **Plénitude path**: Shard C is generated *in the room* during the notaire-led appointment, printed as a QR onto a certified-paper certificate at the étude, stored in the coffre-fort, and accompanied by a physical certified binder handed to the client. Same cryptographic role; Standard is digital-and-remote, Plénitude is human-led-and-physical.

**Reconstruction at post-mortem (Shard B + Shard C):** Notaire confirms death via dashboard with verified acte de décès. Notaire retrieves Shard C from their safe, scans the QR, inputs into the dashboard. RestAssured's protocol releases Shard B. The two shards are combined in the notaire's browser memory (or in the heir's browser at the verified reveal step) to reconstruct the MEK. Folder keys are derived. Browser-side decryption proceeds.

**Shard A's role.** During the user's life, Shard A's existence on the user's device is part of the daily-access path (see §3.5). The protocol does not require Shard A for post-mortem reconstruction because the user is no longer available to authenticate it. The 2-of-3 threshold ensures the protocol works without Shard A.

**No single party can access the vault alone:**
- RestAssured holds Shard B but only has 1 of 2 needed.
- Notaire holds Shard C but only has 1 of 2 needed.
- The user's device holds Shard A but Shard A is not part of the post-mortem reconstruction path.
- Reconstruction requires both RA and notaire to cooperate, with RA's cooperation gated by the protocol (notaire-confirmed death + audit log entries), not RA's discretion.

**Loss tolerance.** If Shard C is lost (notaire's safe robbed, étude burnt down), Shard B alone cannot reconstruct — the system fails safe. Recovery requires the user to be alive and able to re-execute the key ceremony at a replacement notaire's étude. This is acceptable for a 2-of-3 system; the alternative (more shards for redundancy) adds operational complexity without sufficient gain given that the notaire's coffre-fort is regulated and insured under French notarial law.

**This is the security argument deliverable on day one:** *"Two keys are required to open your vault after your death. Your notaire keeps one in their étude. RestAssured holds the other, locked by a protocol that releases it only after your notaire confirms your death. Neither party alone can access your documents. The system unlocks only with your notaire's cooperation."*

### 3.5 Daily user access (separate from Shamir)

During the user's life, they access their own vault frequently. Using Shamir reconstruction for every login would require 3-party coordination, which would kill usability. The solution is a separate daily-access path:

- User's password + server-side salt → Argon2id derives a **Daily Access Key (DAK)**.
- The MEK is encrypted by the DAK and stored on the server (server doesn't have the DAK).
- At login: browser derives DAK from password, fetches encrypted MEK blob, decrypts MEK in browser, uses MEK to decrypt requested documents.
- Shamir shares remain untouched during normal life. They exist for the death scenario only.

The two paths to the MEK:
- **Alive path (fast):** decrypt the MEK-wrapped-by-DAK using the user's password. One operation. Shard A on the user's device serves as a freshness anchor for the daily-access flow.
- **Dead path (slow, multi-party):** Shamir-reconstruct the MEK from Shard B (RA Server) + Shard C (Notaire). Shard A is unavailable because the user can no longer authenticate.

### 3.6 ZK Proofs scope (v1 vs v2+)

ZK proofs in v1 are limited to **commitment-style proofs over metadata**, not full document content:
- Asset inventory commitments — the vault stores a Pedersen commitment or Merkle root over the asset inventory. Updates are proven consistent with prior commitments without exposing balances or account numbers to the server.
- Beneficiary designation commitments — the designation roster is committed but not exposed. Changes to designations are proven valid against the prior committed state.
- Audit log commitments — the HMAC-chained audit log roots are anchored to L2 (Base or Optimism) as periodic Merkle roots.

We use `snarkjs` + `circom` for circuit work, or simpler libraries like `@noble/curves` for non-SNARK Pedersen commitments where SNARK proofs aren't needed. These libraries are mature, audited, and integrate cleanly with the Web2 stack.

ZK proofs do NOT in v1:
- Substitute for the notaire reading the testament (legally impossible — the notaire's authentication duty requires reading the content).
- Eliminate the notaire's view of the case file at post-mortem (the notaire's job requires it).
- Run on every document upload as full-content proofs (production benchmarks at 7+ seconds are incompatible with senior-user UX).

v2+ extends ZK scope to per-document integrity proofs and selective disclosure for institutional API consumers, once a CTO or specialized cryptographic engineer has joined to own that surface.

### 3.7 What's NOT in v1

Architecturally designed but deferred:

**v2 deferrals (regulatory or partnership timing, parallel-trackable):**
- FranceConnect proper integration — Datapass habilitation process is ~5 working days, qualification 6-14 days (per DINUM official figures). Total ~3-4 weeks if eligibility holds. **The real constraint is eligibility**: private entities can integrate FranceConnect only when their service deals with change-of-address or "requires per regulatory text the verification of user identity." RestAssured's KYC need is regulatorily clear only for Phase 4c (Asset Recovery via PSP partnership). Datapass juridique review of the core-vault eligibility is uncertain. Stripe Identity is the v1 substitute. Application initiated at Session 1 prep; FranceConnect arrives in v1.1 if eligibility approved, otherwise stays on the v2 roadmap as an enhancement once Phase 4c is live and provides the regulatory hook.
- DSP2 Open Banking / Living Inventory automation — **v1.1 target (3-6 months post-launch), not v2.** **CRITICAL LEGAL FINDING (May 2026, multi-model regulatory cross-check):** Whether RestAssured needs its own ACPR AISP registration is UNSETTLED and likely requires one. A business presenting consolidated account information to end users as part of its core value proposition generally needs its own AISP license under PSD2/ACPR rules — relying solely on a licensed aggregator partner's registration is not an automatic shield per French regulatory practice. ACPR-facing fintech counsel is required before shipping any open banking feature. Until resolved: (1) architecture prepares the data model and UI for inventory snapshots; (2) the AISP connection is flag-gated and turns on only after counsel confirms the licensing structure; (3) the commercial partnership conversation with Bridge/Powens/Tink/Linxo starts in Session 1 prep to start the clock. The constraints that prevent v1 launch with DSP2 active:
  - Commercial partnership signing: 4-8 weeks of conversations with Bridge/Powens/Tink, including volume forecasts and MRR commitments. Initiated at Session 1 prep, runs in parallel with the build.
  - Per-call cost economics: AISP calls run €0.50-2.50 each; 12 monthly snapshots × €0.50-2.50 = €6-30 per vault per year. Must be absorbed by maintenance pricing (€69/an canonical live price) or offered as an explicit add-on.
  - SCA (Strong Customer Authentication) UX: users must re-authenticate with their bank every 180 days, ~4 minutes per bank. For 4-6 banks per user, that's 16-24 minutes of bi-annual friction. Needs UX testing.
  - Bank coverage gaps: not every French bank, neobank, or crypto platform has full PSD2 API parity. Inventory will be partial for some users — needs clear "covered / not covered" UX.
  
  Architecture in v1 designs the data model and UI affordances for inventory snapshots (ready to be turned on); the actual AISP connection ships when partnership signs.
- Genapi/iNot real API push — file export only in v1; real API requires partnership conversation initiated in parallel.
- Real Ciclade lookup — sample-data demo in v1; real lookup requires CDC partnership (separate sales motion).

**v2-v3 deferrals (longer-term):**
- Full document-level ZK proofs — production cost (7+ seconds per proof) incompatible with v1 UX. ZK commitments over metadata only in v1.
- AI document categorisation — manual taxonomy dropdown in v1.
- Native mobile app wrappers — PWA installable in v1, Capacitor wrapper v1.1 (3-6 months post-launch, gated on customer feedback that App Store absence is hurting conversion).
- Memory Capsule as separate subscription product — Arweave is used in v1 for the main vault; Memory Capsule SKU and billing tier ship in v2.

**v2-v3 certification track (12-18 month process, started in v1):**
- NF 203 certification (audit-prepared in v1, certified in v2-v3)
- SecNumCloud RA-self-qualification (host on qualified provider in v1; own qualification post-€500K raised)

**v3 (post Series A):**
- Institutional API surface (death verification API, heir-KYC API, Loi Eckert recovery service) — architectural foundation in v1, productized in v3 with hired CTO and dedicated SRE team.

### Forward-Compatibility Principle — what v1 architecture must accommodate

The architecture is "Option B" (destination architecture from day one). The deferral discipline is **forward-compatibility-first**: every roadmap feature must have its data model, schema, and architectural hooks in v1, even if the user-facing surface stays hidden behind a feature flag at launch. Activation of deferred features is a feature-flag flip plus integration glue, not a re-architecture.

**Why this matters:** RestAssured does not get to choose which user segments arrive. A couple wanting a Joint Vault on day one shouldn't be told "Solo only, come back later" — they will go to a competitor (Wishbook, Trust & Will). So all three consumer tiers (Solo / À deux / Protection) ship as full self-service products in v1 (per §5), made feasible by the multi-owner schema. What remains genuinely deferred is the set of *integrations that depend on external partnerships* (DSP2 needs an AISP, real Ciclade needs CDC, Genapi API push needs Genapi) and *enhancements that need traction or a hire* (institutional API, full document ZK proofs). These are flag-gated and plug-and-play per the audit below. Per the 2026 industry pattern (78% of enterprises report increased deployment confidence through progressive deployment via feature flags), v1 ships every architectural surface; partnership-gated integrations activate via flag flip when their external dependency is ready.

### Forward-compatibility audit — what v1 must include for each deferred feature

**Joint Vault, Family Vault, Guardian Vault:**
- `Vault.type` enum supports all four values from day one
- `VaultOwnership` join table supports 1-N owners per vault (NOT a single `owner_id` field — this is the critical schema decision)
- `VaultRole` enum: `PRIMARY_OWNER`, `JOINT_OWNER`, `COLLABORATOR` (Family Vault, read-only, no representation), `MANDATAIRE` (Guardian Vault representative, carries a recorded mandate-type: habilitation_familiale / tutelle / curatelle / mpf / mjpm), `WARD` (Guardian Vault protected person)
- Shamir share schema supports configurable threshold (not hardcoded 2-of-3) — accommodates Joint (2-of-2 spouse material-action split + 2-of-3 post-mortem reconstruction), Family (multi-collaborator), Guardian (mandataire delegation)
- `Vault.trigger_state` state machine supports `LIVE → HALF_TRIGGERED → FULLY_TRIGGERED → CLOSED` (Solo skips half-triggered; Joint requires it for Sequential Release)
- **v1 availability: all three consumer tiers are full self-service from day one.** The onboarding wizard is composable (shared "who's involved" / "what's in your estate" / "who gets what post-mortem" / "key ceremony" steps that branch by vault type). Per §5, building three wizards is incremental UI on a shared spine, not three architectures. No Wizard-of-Oz, no segment turned away.

**DSP2 Open Banking / Living Inventory:**
- `Asset.source` enum: `MANUAL`, `AISP_BRIDGE`, `AISP_POWENS`, `AISP_TINK`, `AISP_LINXO`
- `Asset.last_synced_at`, `Asset.sync_status` (`OK`, `STALE`, `SCA_REQUIRED`, `BANK_NOT_COVERED`)
- Webhook endpoints designed and routed (return 200 OK with feature pending until AISP signs)
- "Connect a bank" button visible but disabled with tooltip until flag flips
- Activation: feature flag flip when Bridge/Powens partnership signs

**FranceConnect:**
- `Identity.provider` enum: `STRIPE_IDENTITY`, `FRANCECONNECT`, `ONFIDO`, `VERIFF`
- `Identity.assertion_level` enum matching eIDAS levels: `BASIC`, `SUBSTANTIAL`, `HIGH`
- Auth flow handles multiple identity providers with the same downstream behavior
- Activation: feature flag flip when DINUM Datapass approves

**Capacitor wrappers (App Store / Play Store):**
- Code stays PWA-compatible (no platform-specific APIs without feature detection)
- Push notification payload format works on both web push and native push
- Deep linking schemes designed (`restassured://` native + `https://app.restassured.fr/...` web)
- `capacitor.config.ts` file in repo from day one (even if no native binaries built yet)
- Activation: 2-3 sessions of build work (Sessions 26-28 if pursued v1.1)

**Real Ciclade lookup:**
- `DormantAccountQuery.query_status` enum: `SAMPLE_DATA`, `LIVE_PENDING`, `LIVE_COMPLETED`
- Result schema matches CDC public Ciclade API documentation in advance
- UI surface shows sample data with "démonstration" labeling; switches to live when CDC partnership activates
- Activation: SDK swap when CDC partnership signs

**Genapi/iNot real API push:**
- Case file generation produces structured export (JSON/XML) in v1
- Format adapters for Genapi and iNot are separate modules from day one
- File export today, API push tomorrow — same data structure, different transport
- Activation: API client SDK added as dependency when partnership signs

**AI document categorization:**
- `Document.category` populated by manual taxonomy dropdown in v1
- `Document.category_source` enum: `MANUAL`, `AI_SUGGESTED`, `AI_CONFIRMED`
- `Document.ai_categorization_confidence` nullable decimal
- Activation: AI integration session post-Series A, no schema change

**Memory Capsule SKU:**
- `StorageTier` enum: `STANDARD_VAULT` (legal documents), `MEMORY_CAPSULE` (heavy media)
- Per-document storage tier selection at upload
- Stripe subscription infrastructure ready
- Activation: Stripe Price ID + feature flag flip when ready to launch

**Institutional API surface:**
- Internal API is REST + GraphQL from day one, properly versioned, OpenAPI-documented
- Auth supports multiple credential types: user JWT, API key, OAuth client credentials
- Rate limiting infrastructure in place
- Audit log captures all API calls
- Activation: expose specific endpoints publicly under documented contracts when institutional partnerships sign

**Lemonway/Mangopay PSP escrow (Asset Recovery Commission):**
- `RecoveryClaim` lifecycle states: `DRAFTED`, `SUBMITTED_TO_BANK`, `FUNDS_LANDED_IN_ESCROW`, `ATOMIC_SPLIT_EXECUTED`, `DISBURSED_TO_HEIR`, `RA_COMMISSION_COLLECTED`
- Atomic split logic implemented with mock PSP integration in v1
- Heir KYC verification gated by feature flag
- Activation: replace mock PSP client with real Lemonway/Mangopay client when partnership signs and legal review clears

**Plénitude payment flow (one bundled charge, Stripe Connect split):**
- Stripe Connect destination/separate-charge model: client pays one bundled Plénitude price; at settlement it splits into RA's service fee (RA's account) and the notaire's advisory honoraire (notaire's connected account, 100% untouched, RA takes 0%)
- Notaire connected-account onboarding included in the notaire partner flow
- Convention d'honoraires generation ready (digital signature flow) — backs the notaire's honoraire portion
- Activation: confirm with Conseil Supérieur du Notariat advisor + payments-regulation check that RA-as-payment-intermediary for the notaire honoraire is clean (no maniement de fonds issue, no apporteur d'affaires characterization) per §10.1

### What this means for v1 commit discipline

Every v1 session includes the forward-compatible schema and architecture for the deferred feature it touches. All three consumer tiers are full self-service; partnership-gated integrations stay flag-off (manual-only inventory, Stripe-Identity-only KYC) until their external dependency signs. The feature flag system (recommended: OpenFeature SDK with a self-hosted Unleash or a managed Flagsmith for cost reasons) tracks every deferred-integration toggle and reports activation state in the admin dashboard.

**Architecture failure mode to avoid:** "Solo Vault only" schema with a `User.email` column and a single `owner_id` field on Vault. This forces a destructive migration when Joint/Family/Guardian ships. The right v1 schema treats Vault as multi-owner from day one with Solo being a special case (one ownership row).

---

## 4. The Five-Phase Flow

### Phase 0 — Advisory Bridge (pre-onboarding)

For Entry B users, the journey starts with **institutional trust, not a website signup**. A notaire or funeral director (the two professional introducers identified in the Ian discovery work) introduces RestAssured to their client during an existing professional relationship — a will-drafting appointment, an estate-planning consultation, a post-funeral meeting with the family.

**The Physical Onboarding Kit.** Each partner notaire receives RestAssured-branded onboarding kits from RestAssured (printed and shipped to the étude). Contents:
- **Printed Vault ID card** — a tear-off card with the user's pre-generated vault credentials and a QR code that pre-fills the registration form
- **Plain-French explainer brochure** — what the platform does, what it doesn't do, what data is encrypted vs visible
- **Family discussion guide** — questions to talk through with their loved ones before designating beneficiaries
- **Plénitude protocol card** — explanation of the Plénitude tier, what they receive, what their notaire's role is
- **Pre-paid envelope** for sending the handwritten testament to the notaire for FCDDV registration

The kit converts the analog institutional-trust moment (sitting with the notaire) into the digital onboarding flow. The notaire hands over the kit, walks the client through the first steps on-screen, and the client completes the rest at home with confidence that they've already "started" the process.

**This phase does not exist for Entry A users** — they find the platform on their own and start at Phase 1 with the D2C self-service wizard. They are matched with a partner notaire as part of Phase 1, but there is no physical onboarding kit involved.

The Phase 0 → Phase 1 transition for Entry B includes the notaire setting up the client's account on their own dashboard, conducting the Plénitude appointment, and printing the binder during or immediately after onboarding.

### Phase 1 — Preparation & Legal Authentication (during life)

**Step 1: Entry & Vault Setup.**
- Plan selection (Solo / À deux / Protection — consumer names; Family is backend-only, not a sold tier)
- Plénitude option (D2C upgrade or B2B2C default)
- Identity verification via Stripe Identity in v1 (FranceConnect in v2 post-DINUM application)
- Account activated and legally anchored

**Step 2: Smart Will Mapping.**
- Asset inventory: Bank accounts, life insurance, property, crypto holdings, digital subscriptions
- Document upload with client-side WebCrypto encryption before transit
- Beneficiary designation with hashed identity anchors (name + DOB, hashed)
- Filtered release rules configured per beneficiary
- General Section content configured (what universal content does the user want all heirs to receive)
- Memory Capsule subscription offered separately

**Step 3: Testament Workflow.**
- User selects testament type (olographe most common, others surfaced)
- For olographe: user is provided a reference model and clear instructions per Article 970 (must be entirely handwritten, dated, signed by their hand alone)
- User writes the testament themselves on paper
- User scans the paper into the vault (clear disclaimer: this is an evidentiary copy, the paper is the legal document)
- For FCDDV registration: user mails the paper to the matched notaire via pre-paid label, notaire registers at FCDDV per the user's explicit request (~€12-18 TTC bundled in notaire's fees)
- For testament authentique: user is referred to the notaire for a full dictation appointment (this is a separate notaire service the user pays for directly, not bundled in the vault)

**Step 4: Key Ceremony.**
- Master Encryption Key generated client-side using WebCrypto.
- Daily Access Key derived from password + WebAuthn (Argon2id KDF via `@noble/hashes`).
- MEK encrypted by DAK stored on server (server doesn't have DAK).
- Shamir 2-of-3 split executed in the browser using audited Privy `shamir-secret-sharing` library (Cure53 + Zellic audited): Shard A to user device IndexedDB, Shard B to RA server (encrypted), Shard C to notaire (transmitted via secure channel, or generated at étude in Plénitude path).
- Shares distributed per §3.4 share assignment.
- ZK commitment computed over the initial asset inventory and beneficiary designation roster using `@noble/curves` Pedersen commitments or `snarkjs` Merkle trees.
- Initial audit log entry created with HMAC chain anchor in Postgres.
- Monthly batch: audit log Merkle root anchored to L2 (Base or Optimism) via a single transaction. Gas covered by RestAssured paymaster (Pimlico or Alchemy gas sponsorship).

**Step 5: Silent Beneficiary Anchoring.**
- Heirs added as hashed identities (no notifications sent during life)
- Filtered release logic configured (which beneficiary sees which folder post-mortem)
- "Anti-Murder Clause" applied: per-beneficiary folder contents not exposed during life, no heir notification during life

**Output of Phase 1:** A vault that is cryptographically sealed, notaire-paired, FCDDV-facilitated (if user chose), and ready to transmit at the death trigger.

### Phase 2 — Active Trust Layer (lifetime monitoring)

**Active Heartbeat (user engagement).** Monthly biometric tap in the app confirms the user is engaged and the vault is up to date. This is **explicitly not a death-detection mechanism** — it's a freshness check and an engagement loop. The Maintenance du coffre subscription (€69/year; first year included in every vault purchase per the 2026-07-07 decision) includes this service.

**Silent Pings on heirs.** Quarterly verification that designated heir contact metadata (email, SMS) remains functional. User is prompted privately if a heir's contact has degraded. Heirs are not notified.

**Audit Trail.** Every change to the vault — new document, modified beneficiary, permission update, access by the user — is logged with HMAC chain anchoring in Postgres. The audit log Merkle root is anchored to L2 (Base or Optimism) on a monthly batch basis, providing externally verifiable tamper evidence for operational lifetime. RestAssured covers gas via Pimlico/Alchemy paymaster sponsorship — the user never sees blockchain mechanics. At post-mortem closure (Phase 5 archive step), the full audit log is permanently archived to Arweave with a Blockchain Completion Certificate, ensuring 200-year tamper-evident retention as shown in the architecture diagrams.

**Living Inventory — scope and delivery model.** The Living Inventory is the core of what Maintenance du coffre delivers: the family inherits today's reality, not last year's snapshot. It tracks whether asset balances and holdings have changed — increased, decreased, or been depleted — across all asset categories the user declares:

- **Financial accounts:** bank account balances, savings, current accounts
- **Insurance policies:** life insurance (assurance-vie) beneficiary clauses, policy values, whether policies are still active or have lapsed
- **Crypto/digital assets:** wallet balances, token holdings — flagged when balances move materially
- **Physical assets:** property valuations (INSEE/notarial reference points), vehicles, declared valuables — updated manually or via annual review prompt
- **Pensions and retirement accounts:** declared values, contribution status
- **Business interests:** declared equity stakes, valuations where available

The purpose is not surveillance but accuracy: at the moment of succession, the notaire and heirs receive an inventory that reflects the estate's actual current state, not its state at vault creation or last manual update.

**Automated from day one.** The original architecture diagrams (Image 4, Phase 2: The Living State) explicitly show Daily Monitoring branching into two automated feeds: **Metadata → Open Banking APIs - DSP2** and **Status Check → INSEE Death Oracle**. Automation is a v1 design requirement, not a future enhancement. Financial accounts, insurance, and crypto exchange-held assets pull automatically via DSP2. Physical assets, crypto self-custody wallets, pension statements without API coverage, and business interests are updated via prompted Annual Review — either user-confirmed or notaire-assisted for Plénitude clients.

**Regulatory gate — AISP licensing (UNSETTLED).** The automated DSP2 connection is the design intent and ships when the regulatory path is clear. The open question is licensing structure: whether RestAssured needs its own ACPR AISP registration or can operate under a confirmed commercial partnership with a licensed aggregator where RA is not the presenting entity. ACPR-facing fintech counsel must confirm before the automated connection goes live. The feature flag `aisp-living-inventory` gates it — the architecture, data model, and UI are built for automation from the first migration; the flag flips when counsel sign-off and aggregator partnership signing are both complete. This is a regulatory sequencing question, not a product design question. See §3.7 and §10 AISP open question.

**Memory Capsule (optional subscription, v2 SKU).** Memory Capsule is a separate subscription tier offering heavy-media storage (videos, photo archives, 500GB+) at additional monthly cost. Note: Arweave is the main vault's encrypted document storage from v1 (see §7.2); Memory Capsule extends Arweave usage to high-volume personal media and is monetized separately. Memory Capsule SKU and billing ship in v2.

### Phase 3 — Trigger Event (death verification)

**Primary trigger: Notaire manual confirmation.** When notified of a client's death, the notaire logs into their dashboard, uploads or references the acte de décès (the legal document of death issued by a mairie), and confirms transmission should begin. This is the legally sound primary path.

**Audit corroboration: INSEE bulk file.** RestAssured ingests the INSEE monthly CSV/TXT file. If a user's vault shows "alive" three months after INSEE reports their death, an internal audit alert is raised — likely the notaire confirmation step hasn't happened yet, or there's an INSEE false positive. Never auto-transmission; only audit flag.

**Dual validation logic.** Both notaire confirmation AND INSEE corroboration before key release is the *strict* path, used for high-value or complex vaults. For standard cases, notaire confirmation alone triggers release with INSEE check happening as audit reconciliation post-event.

**Failed-heartbeat handling.** A missed Heartbeat is **not** part of death detection. It's a freshness alert. The system reminds the user; if multiple Heartbeats are missed, the system contacts the user via secondary channels (email, SMS, phone if Plénitude), then optionally contacts the notaire. None of this triggers transmission.

### Phase 4 — Settlement & Transmission

**Phase 4a — Core transmission (covered by vault purchase).**

The Sorting Hat releases three sets of keys:

1. **General Section Key** — shared by all designated beneficiaries. Decrypts universal legacy content.
2. **Per-Beneficiary Folder Keys** — one per designated heir. Decrypts only that beneficiary's private folder.
3. **Notaire Master Case-File Key** — decrypts the structured case file for the notaire: full asset inventory with account numbers, beneficiary roster with hashes, testament scan with evidentiary disclaimer, FCDDV reference, Loi Eckert/Ciclade lookup results, **pre-filled déclaration de succession (formulaire 2705-SD, cerfa n°11277) with the deceased's identity, asset inventory, debt inventory, and donation history populated** — the notaire reviews, signs, and submits to the SPFE/SDE tax service. For assurance-vie beneficiary declarations, formulaire 2705-A-SD is also pre-filled. Genapi/iNot file export format included.

Heirs receive notaire-branded link via email. They authenticate via ERC-4337 smart account using WebAuthn passkey (Face ID, Windows Hello, or device biometric) — no seed phrase, no wallet to install, no crypto vocabulary exposed to the heir. The smart account is provisioned on-the-fly via Alchemy Account Kit or ZeroDev, with RestAssured's paymaster covering gas. KYC is verified via Stripe Identity in v1 (FranceConnect in v2 for French heirs once DINUM clears). Identity is verified against the hashed anchor configured at Phase 1 Step 5. Browser-side decryption of their assigned content. They see Layer 2 (General Section) and Layer 3 (their own private folder), never another heir's folder.

The notaire receives the structured case file as a downloadable export, mockups for Genapi/iNot integration (real API push in v2+).

**Phase 4b — Concierge add-on (€149, pre-paid at vault creation).**

Delivered at death. If the user purchased Concierge at vault creation:
- Templated closure letters generated for banks, utilities, telecom, subscriptions
- Dispatched via La Poste registered electronic mail API
- Tracking and acknowledgment recorded in audit log
- Recipient list configured by user during Phase 1

This is NOT included in the base vault purchase. Concierge is a €149 pre-paid add-on selected at creation. Not invoiced post-mortem — the fee is collected at vault creation and the service executes at death.

**Phase 4c — Asset Recovery Commission (optional opt-in, commission-based).**

For users who opted into the Asset Recovery service during their lifetime:
- RestAssured generates pre-filled claim forms for dormant accounts (Loi Eckert via Ciclade), forgotten life insurance, and uncollected bank balances
- Each claim form's payout IBAN is the Lemonway or Mangopay escrow sub-account dedicated to that succession
- Heir's KYC is verified (FranceConnect/Stripe Identity) before claim submission
- Funds land in the licensed escrow, atomic split executes: tiered commission (2% on first €100K, 1% above, capped at a maximum) to RestAssured, net to heir's KYC'd bank account
- All splits audited and visible to the notaire

For assets passing through the caisse des dépôts via the notaire (real estate sales, complex estates):
- RestAssured's API inserts a Priority Lien entry in the notaire's accounting software (Genapi/iNot)
- The lien represents the RestAssured service debt as part of the standard estate-charges accounting
- The notaire pays from caisse des dépôts directly to RestAssured per standard professional invoicing

**Phase 4d — Estate Settlement Pack (optional, post-Series A).**

A bundled orchestration layer combining Concierge (Phase 4b) + Asset Recovery (Phase 4c) with active tracking and acknowledgment management. Concierge (€149, Phase 4b) ships in v1 as a standalone add-on. The full Estate Settlement Pack bundling Phase 4b + 4c is a post-Series A offering once the Lemonway/Mangopay PSP partnership is live.

### Phase 5 — Infrastructure Layer (institutional B2B)

RestAssured operates as Trust Infrastructure for banks, insurers, and fintech platforms:
- Death verification API (paid per call) — institutions verify deaths against RestAssured's vault data + notaire confirmation + INSEE corroboration
- Heir-KYC API (paid per call) — institutions verify a claimant is the legitimate heir before disbursing funds
- Loi Eckert Compliance Service for insurers — RestAssured helps insurers identify missing heirs for dormant policy payouts (paid per recovery)
- Secure-payout rails using the same Lemonway/Mangopay infrastructure (paid per transaction)

This phase is post-Series A and v3. v1 lays the architectural foundation but does not ship institutional APIs.

---

## 5. Vault Types and Phasing

### v1 — All three consumer tiers are full self-service from day one

Three consumer vault tiers (Solo, Joint/À deux, Guardian/Protection) plus the MJPM B2B tier ship as **full self-service products in v1**. There is no Wizard-of-Oz, no "available only via notaire-mediated setup," no segment turned away. RestAssured does not choose which user segments arrive — a couple, a family managing a protected adult's affairs, or an MJPM managing multiple wards can all self-serve from launch.

Note: `VaultType.FAMILY` is retained as a backend enum value for the multi-owner data model (multiple beneficiaries within a Solo vault), but Family/Proches is **not a sold consumer tier** — it was removed from the consumer product line in Session 6. The three sold consumer tiers are Solo, À deux (Joint), and Protection (Guardian).

This is feasible because the data model is multi-owner from the first migration (per §3.7 forward-compatibility). A `Vault` has a `VaultOwnership` join table (not a single `owner_id`), so:
- **Solo** = a vault with one owner, Shamir 2-of-3 (User A / RA Server B / Notaire C)

**Consumer-facing product names (locked as of Session 6 vault-tier architecture):**

| Internal/technical name | Consumer product name | Price | Tier label on card |
|---|---|---|---|
| Solo | Solo | €179 | Pour vous seul(e) |
| Joint | À deux | €299 | Co-titulaires |
| Guardian | Proche protégé | €349 (Plénitude inclus) | Pour votre proche |
| Guardian (MJPM mandate) | MJPM | €25/mois + €2,50/pupille/mois | Pour les professionnels (B2B) |

Family/Proches is **not a sold consumer tier** — multiple beneficiaries is a configuration option within Solo. `VaultType.FAMILY` is retained only as a backend enum value for the multi-owner data model (per §3.7 and `packages/types/src/vault.ts`).

The internal/technical names (Solo, Joint, Family, Guardian) are used throughout the spec, codebase, and `Vault.type` enum. The consumer product names are used on the marketing site, in copy, and in onboarding UI. No popularity badge on any card — badge placement is data-driven post-launch.
- **Joint** = a vault with two co-owners, 2-of-2 material-action split between spouses + the standard 2-of-3 post-mortem reconstruction
- **Family** = a vault with one primary owner plus N collaborators (role-based read access, no Shamir shares for collaborators)
- **Guardian** = a vault for a protected adult (ward) under judicial mandate, *operated by their legal representative* — either a family member (habilitation familiale or family tutelle, consumer channel) or a professional MJPM (when no family can serve, B2B channel). Defined by representation authority over an incapacitated person, not by who holds it.

The onboarding wizard is composable across all three consumer tiers: a shared "who's involved" step that branches by vault type (Solo: just you; À deux: you + co-owner; Protection: ward + mandataire), a shared "what's in your estate" step, a shared "who receives what post-mortem" step (the Conditional Permission Logic matrix from §3.3), and a shared key ceremony that varies only in how many shares go to how many parties. Building three wizards is incremental UI composition on a shared spine, not three separate architectures. This is the standard row-based multi-tenancy pattern (shared schema + ownership join table) that Django + Postgres handle natively.

**Solo Vault.** Single owner, sole beneficiary designation authority. The simplest and fastest path.
- Solo Standard: €179 (Plénitude optional upgrade)
- Solo Plénitude: €279 (D2C optional, B2B2C default)

**Joint Vault.** Two co-owners (typically spouses or registered partners). Two distinct access mechanics:

*1. Live sharing during lifetime (co-ownership reality).* Both spouses have full read/write access to the vault throughout life — structural co-ownership, not a designation choice. Each spouse can add documents, update the asset inventory, designate beneficiaries, and configure post-mortem release rules. Material changes (modifying beneficiary designations, changing post-mortem release rules) require co-signature from both spouses; daily document operations do not. Cryptographically: MEK protected by a 2-of-2 secret split between spouses for material operations; both spouses' DAKs decrypt vault content for daily access.

*2. Sequential Release at post-mortem.* When the first spouse dies, transmission does NOT trigger heir notification or per-beneficiary folder release. Instead, the surviving spouse gains the deceased's individual portions, but next-generation distribution (children, other designated heirs) remains pending. The vault enters a "Half-Triggered" state. When the second spouse dies, the full Conditional Permission Logic (§3.3) executes.

This mirrors French succession law for spouses in community-property regimes (communauté légale, communauté universelle): the first death of a couple does not fully open the children's succession — that happens when both parents have died.

- Joint (À deux) Standard: €299 (for the pair, one transaction)
- Joint (À deux) Plénitude: €399

**Family Vault (backend-only, not a sold consumer tier).** Multi-generational household of **legally capable adults coordinating** — not representing each other. Primary holder (typically parent or grandparent) plus collaborators (adult children) with role-based read access to specific document categories. Collaborators do not hold Shamir shares — they're access-granted users only. Nobody signs on anyone else's behalf; everyone retains full legal capacity. Beneficiary designations remain private and silent (Anti-Murder Clause applies). The moment one member becomes legally incapacitated and another is court-appointed to represent them, that relationship moves to Guardian Vault (family operator) — because representation authority over an incapable person is categorically different from coordination among capable ones.

`VaultType.FAMILY` exists in the data model for multiple-beneficiary configurations within Solo. It is not a sold consumer product in v1 — "Proches" was removed from the tier lineup in Session 6. No pricing to show.

**Guardian Vault.** For any situation where one person holds **legal authority to represent an incapacitated adult under a judicial mandate**. The bright line separating Guardian Vault from Family Vault is not whether a family member is involved — it is whether there is *medically-certified incapacity plus a judicial mandate authorizing one person to bind another's patrimony*. Under habilitation familiale, French law is explicit: the protected person can no longer sign any act ("le majeur protégé ne pouvant plus signer aucun acte, seule la signature de la personne habilitée engage son patrimoine") — the representative acts *au nom de* the ward. That representation authority is what defines Guardian Vault, whoever holds it.

Guardian Vault has **two operator variants distinguished by who holds the mandate, not by what the mandate is** — because the underlying legal structure is identical:

- **Family operator (consumer channel).** A family member holds habilitation familiale (Code civil 494-1 to 494-12) or is the court-appointed family tuteur/curateur. They self-serve a Guardian Vault the same day — a daughter with habilitation familiale over her mother does not wait for any partnership. This is the larger segment, since French judges prioritize family appointments.
- **Professional operator (B2B / MJPM channel).** When no family member can serve (or family conflict makes it inappropriate), the judge appoints a professional MJPM. MJPMs manage many wards and subscribe via the professional channel: €25/mois per guardian organisation (flat, ongoing, continues even when wards are removed) + €2,50/pupille/mois per active ward (stops when ward is removed from dashboard). For associations tutélaires managing 500+ mesures: convention tarifaire sur devis. This is the higher-value B2B channel layered on top — but it is not the definition of Guardian Vault, just one channel into it.

The ward's self-operation level is keyed to the protection measure, surfaced in the operation model:
- **Mandat de protection future (MPF)** — a currently-capable person designates a future representative in advance. Fully self-service by the person themselves; the future-representative is recorded but dormant until a medical certificate activates the mandate. Squarely in the 35-50 core demographic (planning ahead for self or a still-capable parent).
- **Sauvegarde de justice** — light/temporary; ward largely self-operates, representative recorded.
- **Curatelle** — ward operates with curateur co-signature for material acts (reuses the Joint Vault 2-of-2 co-signature mechanic).
- **Habilitation familiale / Tutelle** — representative operates on the ward's behalf (ward can no longer sign); ward's consent surfaced as an acknowledgment step where capacity allows, per Code civil "le consentement de la personne protégée est recherché dans la mesure de ses capacités."

- Guardian (Proche protégé): €349 tout compris — Plénitude included; the notaire appointment is obligatory for this tier, so there is no Standard/Plénitude split (€249 RA + €100 notaire honoraire)

**Why Guardian Vault is NOT scoped to professional-MJPM only:** restricting it to the no-family-member case would turn away the family-representative segment (habilitation familiale, family tuteur) — who cannot use Family Vault, because Family Vault's premise is *capable collaborators who do not represent each other*. A family member binding an incapacitated relative's patrimony needs representation-grade tooling, which only Guardian Vault provides. Scoping Guardian Vault to MJPM-only would repeat the "we don't choose which segment arrives" error corrected elsewhere in this spec. So Guardian Vault spans both operator variants; the MJPM channel is the B2B scale play, not the boundary.

**The clean three-way distinction:**
- **Family Vault** = capable adults coordinating (parent + adult-children collaborators with read access). No incapacity, no judicial mandate, nobody represents anybody.
- **Guardian Vault, family operator** = family member representing an incapacitated relative under habilitation familiale or family tutelle. Consumer channel.
- **Guardian Vault, professional operator** = MJPM representing a ward when no family can serve. B2B channel.

The data model handles all three via the `VaultRole` enum plus an authority dimension: Family Vault collaborators hold `COLLABORATOR` (read access, no representation); Guardian Vault representatives hold `MANDATAIRE` with a recorded mandate type (habilitation familiale / tutelle / curatelle / MPF / MJPM) and the ward holds `WARD`. Judicial mandate verification (the judge's decree, or registered MPF contract) is captured at vault setup — see §10.6.

### Why all three consumer tiers from day one matters

A couple landing on the homepage chooses Joint Vault, completes the self-service wizard, pays €299, and walks away with a fully functional co-owned vault — same day, no notaire appointment required (though Plénitude is offered as an upgrade). A family managing an aging parent's affairs can set up a Guardian Vault without waiting for an MJPM partnership to be signed. The forward-compatible schema makes this an incremental-UI question, not an architecture question. The only things that remain genuinely deferred are the *integrations* that depend on external partnerships (DSP2 needs an AISP, real Ciclade needs CDC, Genapi API push needs Genapi) — not the vault types themselves.

---

## 6. Revenue Layer Cake

| # | Layer | Timing | Revenue Source | v1 |
|---|-------|--------|----------------|-----|
| 1a | Vault Purchase (RA share) | One-time, lifetime | €179-€299 to RA (Standard: Solo €179, À deux €299; Proche protégé €349 tout compris of which €249 RA; Plénitude adds €100 for the notaire honoraire routed to the notaire — RA revenue stays at Standard price) | Yes (three consumer tiers) |
| 1b | Plénitude tier (RA premium service + notaire honoraire, bundled) | One-time, lifetime | Bundled price (e.g. Solo €279 = €179 RA service + €100 notaire honoraire routed 100% via Stripe Connect). RA keeps its service fee, takes 0% of the notaire's €100. Notaire honoraire backed by a convention d'honoraires with the client. | Yes |
| 2 | Maintenance du coffre | Lifetime recurring | €69/year; first year included in every vault purchase (decision 2026-07-07), renews at €69/year from year 2. Internal code key: VEILLE_TESTAMENTAIRE (stable enum, decoupled from display label) | Yes |
| 3 | Notaire Pro Subscription (optional) | Monthly SaaS | Free up to 5 active vaults (no time limit). Pro Solo €99/month (€990/year annual). Pro Cabinet €299/month (€2,990/year annual). Founding partner pricing: €49/€149 per month for first 6 months, first 20 études. Analytics, batch ops, custom branding. | Yes (optional uptake) |
| 4 | Concierge | One-time, pre-paid at creation | €149 — subscription/utility/telecom closure letter dispatch, coordination, and acknowledgment tracking via La Poste API, executed at death | Yes |
| 5 | Asset Recovery Commission | Post-mortem | Tiered % on recovered dormant assets via Atomic Payout Escrow (Lemonway/Mangopay) | Architecture v1, full ops v2 pending legal review |
| 6 | Institutional API | Lifetime recurring (B2B) | Per-call fees from banks/insurers/Loi Eckert services | v3 |
| 7 | Memory Capsule | Lifetime recurring | Monthly subscription for heavy-media Arweave storage | v2 |

### Pricing schedule (locked)

| Product | Price | Model | Notes |
|---|---|---|---|
| Solo Standard | €179 | One-time | RA revenue: €179 |
| Solo Plénitude | €279 | One-time | €179 RA + €100 notaire honoraire (Stripe Connect) |
| À deux Standard | €299 | One-time, for the pair | RA revenue: €299 |
| À deux Plénitude | €399 | One-time, for the pair | €299 RA + €100 notaire honoraire (flat for the pair) |
| Proche protégé | €349 tout compris | One-time | Plénitude included (notaire appointment obligatory) — €249 RA + €100 notaire honoraire (Stripe Connect). No Standard/Plénitude split for this tier. |
| Maintenance du coffre | €69/year | Annual recurring | First year included in every vault purchase (decision 2026-07-07); renews €69/year from year 2, lapse-safe — maintains, never conditions transmission. Code key: VEILLE_TESTAMENTAIRE |
| MJPM — accès mandataire | €25/month | Monthly flat per organisation | Continues even when wards removed |
| MJPM — par pupille | €2,50/month per active ward | Monthly per ward | Includes Maintenance du coffre and Concierge bundled. No minimum commitment. Early ward death cost absorbed at organisation level. Stops when ward removed from dashboard. Notaire onboarding is structurally required for Guardian vaults — Plénitude does not apply as a separate uplift for MJPM. |
| MJPM — associations tutélaires (500+ mesures) | Convention tarifaire sur devis | — | Negotiated |
| Notaire free tier | €0 | Free, up to 5 active vaults, no time limit | Entry state |
| Notaire Pro Solo | €99/month (€990/year annual) | Monthly SaaS | Per étude |
| Notaire Pro Cabinet | €299/month (€2,990/year annual) | Monthly SaaS | Multi-notaire cabinet |
| Notaire founding partner | €49/€149 per month | First 6 months | First 20 études only |

**Ladder decisions — 2026-07-07 (ratified by founder, from the Build-1/Build-2/graveyard triad synthesis):**

- **Year-1 Maintenance du coffre bundled.** Every vault purchase includes the first year of Maintenance du coffre (€69 value), shown on the cards as «première année incluse». Renewal at €69/an from year 2. Rationale: the graveyard attach-rate lesson — optional heartbeats under-attach, bundled ones renew. Implementation: card copy now; Stripe subscription wiring (deferred-revenue treatment for the bundled year) when the billing engine lands.
- **Kit Testament €79 — adopted in principle, not yet scoped.** A standalone entry SKU for people not ready to buy a vault: guided will circuit (draft → handwrite → notaire deposit + FCDDV), fully creditable toward any Coffre within 12 months (€79 comes off the vault price). Notaire deposit/FCDDV fees are paid by the client directly to the notaire and are NOT inside the €79 — the Kit page must say so explicitly. Naming firewall: the word "kit" never appears on vault pages. Page, flow, and Stripe wiring are a separately scoped session — do not build from this note alone.
- **Rejected in the same review:** renaming Maintenance du coffre to "La Veille" (display name is locked; `VEILLE_TESTAMENTAIRE` remains internal enum only); repricing notaire seats to €2.5k–7k/yr on the Trust & Will precedent (contradicts `docs/revenue-model.md` — notaire is an earner or free participant, not a payer); a ~€39 young-adult SKU (fights the three-tier lock and the one-hero-card rule).
- **Gated on counsel before any page copy:** per-unit escrow/provisioning language for the «à vie» promise (vehicle before verb); Concierge revalorisation clause (loi Sueur / contrats obsèques adjacency); found-assets success commission (Ciclade is free by design, CDC warns against paid intermediaries — généalogiste-style capped model needs airtight framing).

### Notaire commercial relationship (corrected)

The notaire relationship has **two states, not four tiers**. Tier 2 (per-dossier fees for non-partner notaires) does not exist in RestAssured's model because the matched notaire is locked-in at vault creation — there is no overruling, no family substitution post-mortem. Every succession routes through the partner notaire who was matched.

**State 1 — Listed, no active clients.** Notaire is in the partner directory, has dashboard preview access (read-only), can be matched for D2C users. No fees, no commitments. This is the evaluation/onboarding state.

**State 2 — Active partnership (any client, D2C-matched or B2B2C-introduced).** Notaire gains:
- Full active dashboard for managing their client portfolio (included)
- The Plénitude advisory honoraire for the appointment they conduct — billed to the client under their own convention d'honoraires and routed to them 100% via the bundled Stripe Connect split (RA takes none of it)
- Optional Pro subscription for analytics, batch operations, custom branding (free up to 5 active vaults; Pro Solo €99/month; Pro Cabinet €299/month; founding partner €49/€149 first 6 months, first 20 études)

**Critical structure — two components in one bundled checkout, neither party taking a cut of the other.** Plénitude is presented to the client as one price, but it legally comprises two distinct payments collected together via Stripe Connect:

- **RA's service fee** — payment for RA's own detachable service (the live-appointment coordination, certified binder, concierge support, platform infrastructure). This is RA's revenue, kept by RA.
- **The notaire's honoraire** — payment the *client* owes the *notaire* for the notaire's own detachable, non-tariffed service (the Plénitude advisory appointment: reviewing the client's situation, issuing legal warnings, generating and certifying Shard C in-room — the same category of analysis-and-advice work a notaire already bills ~€140 for on a testament per published étude tariffs). This is the notaire's revenue, routed **100% untouched** to the notaire's Stripe-connected account.

RA collects the bundled payment as a technical payment intermediary (Stripe Connect destination/separate-charge model), but the notaire's honoraire is legally the notaire's from the instant of payment — RA never owns it, never holds it as RA's funds, and takes **zero** percent of it. This is the only structure that clears the apporteur d'affaires interdiction: RA is not paid for the introduction and takes no slice of the notaire's fee; the notaire is paid by the client for a service the notaire actually performs, under a prior convention d'honoraires (Article 23 of the code / Code de commerce L.444-1) that RA generates digitally but is not a party to.

The distinction that makes this legal is *characterization*: the notaire's €100 is the client's payment for the notaire's advisory work, not a reward for bringing or being brought a client. French notarial deontology (Décret 2023-1297; CSN disciplinary decision RG 23/05 of April 2024) forbids a platform from taking a percentage of a notaire's fees in exchange for client flow — RA takes none, so there is no rétrocession.

The notaire's incentive structure:
- The Plénitude honoraire (the client's payment for the advisory appointment), routed 100% to the notaire
- New client flow from D2C matching at €0 cost (the value RA provides is qualified clients + a workflow saving 4-6 hours per post-mortem dossier, not a paid referral)
- The downstream tariffed succession work the client generates later (proportional émoluments — the real long-term prize)
- The pre-filled case file at post-mortem (4-6 hours saved per dossier)
- Optional: pay for Pro tools if they want analytics/batch features

### Plénitude mechanic — Layer 1b detail

**Plénitude bundles RA's own premium service with the notaire's advisory honoraire, in one checkout.** What distinguishes Plénitude from Standard is the **human-led, in-person, physical experience** — NOT the existence of Shard-C-at-the-étude (Standard already places Shard C with the notaire digitally).

The RA service component covers what Standard does not get:
- A **live notaire-led onboarding appointment** (in-person or video), coordinated and packaged by RA — versus Standard's solo, remote, self-service wizard
- A **physical certified binder** of the vault inventory, handed to the client — Standard is fully digital, no binder
- The formalized Physical Protocol Certificate
- Priority / concierge onboarding support throughout

The notaire honoraire component covers the notaire's own work in that appointment:
- Reviewing the client's family/patrimonial situation and issuing any legal warnings
- Generating Shard C **in the room and printing it onto certified paper** at the étude — versus Standard's digital transmission of Shard C to the notaire
- The advisory substance of the session, billed under a convention d'honoraires signed by the client

Because this is RA charging for RA's own work — genuinely detachable from any act the notaire performs — it is not a rétrocession and raises no apporteur d'affaires issue. RA is not paying the notaire for a referral, and RA is not skimming the notaire's fee.

**The notaire's role and pay in Plénitude.** The notaire conducts the advisory appointment and generates Shard C in-room at the étude — a detachable non-tariffed service. The client owes the notaire an honoraire for it (e.g. €100), set under a convention d'honoraires the client signs (Article 23: prior written convention, detachable from tariffed acts). That honoraire is collected inside RA's bundled Plénitude checkout and routed to the notaire's connected account 100% untouched via Stripe Connect — it is legally the notaire's from the instant of settlement, never RA-owned, and RA takes no percentage of it. RA is the technical collector, not the payer and not a party to the convention.

**One bundled checkout, two legal components (Solo Plénitude example, €279):**
- €100 → Notaire's connected account (the notaire's honoraire for the advisory appointment), routed 100% untouched via Stripe Connect. RA takes none of it.
- €179 → RA (RA's own service fee — the same RA revenue as a Standard Solo vault, now plus the premium-service delivery). RA keeps it.

The client sees one price (€279) and one transaction; Stripe Connect splits it at settlement so the notaire's €100 is legally the notaire's from the instant of payment and never sits in an RA-owned account. RA's pass-through cut of the notaire portion is **zero**. The same proportions apply across tiers (À deux Plénitude €399 = €100 notaire + €299 RA; Proche protégé €349 = €100 notaire + €249 RA, Plénitude always included for that tier), keeping RA's per-vault service revenue equal to the Standard price of the same vault type while the notaire is paid for the appointment.

This separation-within-a-bundle is what makes it clean: RA takes no percentage of the notaire's fee (no rétrocession), and the notaire's €100 is the client's payment for work the notaire performs (not a referral reward).

**For Entry B (B2B2C, notaire-introduced):** Plénitude is the standard delivery. The client pays the bundled Plénitude price; Stripe Connect routes the notaire's honoraire to the notaire and RA's service fee to RA. The notaire conducts the appointment they're being paid (by the client) to conduct.

**For Entry A (D2C):** Plénitude is an optional upgrade during the wizard. If the user upgrades, the bundled payment is collected and split identically — notaire honoraire to the matched notaire's connected account, RA service fee to RA.

### Tiered Asset Recovery Commission

Suggested structure (subject to legal validation per §10):
- 2% on the first €100K recovered
- 1% above €100K
- Hard cap (suggested €5,000 per succession, to be validated)

This protects high-net-worth heirs from feeling punished and keeps notaires aligned (their émoluments aren't competed with by a percentage on the entire estate).

---

## 6.5 Behavioral Design Principles

RestAssured is built for the everyday French family where €3,000 of recovered dormant assets is meaningful. The product must respect users' time, reduce friction at decision points, and avoid the technical-anxiety register that's standard in fintech. These principles apply across every customer-facing surface.

### Core user demographics — who we actually design for

**Primary user (target for v1 design decisions): 35-50 years old, D2C and B2B2C mix.**

Industry data on digital estate planning in 2026 shows the actual buyer demographic, not the stereotypical "senior planning their will":
- 18-34 year olds now create wills at higher rates than 35-54 year olds (Caring.com 2025)
- Average age of estate plan creation is 42, not 65 (Trust & Will 2025 Estate Planning Report)
- Trust & Will explicitly analyzes 25-44 year olds as their core demographic
- 38% of Millennials prefer a professional executor over a family member (vs 4% of Boomers)
- 40-41% of Gen Z and Millennials report high trust in digital/crypto platforms vs 9% of Boomers

The trigger moments for this demographic: buying a home (first major asset), having a first child (need guardianship designation), caring for aging parents (encountering succession friction firsthand), divorce or remarriage (need to update beneficiaries). Estate planning becomes real when life gets complicated, which is 35-50, not 65.

**Secondary user: 60+ years old, mostly B2B2C via notaire introduction, Plénitude standard.**

Seniors exist as users but are reached through their notaire, not via D2C marketing. Plénitude becomes the default for them because their notaire is conducting the onboarding. Design for them in the Plénitude flow (in-person appointment, certified printed binder, higher-touch support), not in the D2C wizard.

### Ratcheting micro-commitments at onboarding

A 40-year-old is time-poor, not emotionally overwhelmed. They will not complete a 45-minute wizard in one sitting between work meetings and school pickup. Split onboarding into ratcheting micro-commitments. Phase 1 — create vault, upload one document, designate one beneficiary, done; the account is active in 8 minutes. Phase 2 — return next week, complete asset inventory. Phase 3 — return when convenient, complete the testament workflow. Each micro-commitment is self-contained and respects the user's available attention.

### Active Heartbeat — monthly engagement, not death detection

For the actual core user (35-50), a monthly biometric tap is not burdensome. They authenticate dozens of times daily for banking, work apps, food delivery. The monthly Active Heartbeat works for this demographic when framed correctly: it's a "vault freshness check," not a "proof of life." The user is being asked to confirm "your beneficiaries are still right, your asset inventory is up to date" — a meaningful 30-second engagement once a month.

For secondary users (60+), the Heartbeat is annual rather than monthly, conducted around their birthday as an Annual Review. Plénitude clients receive a phone call from their notaire's étude to walk through the review together. The mechanic adapts to the user population.

Critically: **the Heartbeat is never part of death-detection logic.** Notaire confirmation against verified acte de décès remains the legally sound primary trigger per §2.5.

### Friction at high-regret decision points

When the user makes a major change to beneficiary designations — disinheriting someone, dramatically unequal distribution, removing a long-standing heir, adding a new partner shortly after a divorce — the system surfaces gentle prompts: *"this is a significant change. Most people review this kind of decision with their notaire. Would you like to schedule a Plénitude call?"* Not blocking, just creating friction where regret is high. For the 35-50 demographic going through life transitions, these moments are frequent.

### Heir experience as separate UX discipline

The post-mortem reveal is the most emotionally fraught moment in the product lifecycle. A grieving family member receives an email from a service they've never heard of, claiming their loved one used it. Design principles for this experience:
- No marketing copy, no upsells, no "thanks for using RestAssured"
- The General Section opens with the user's family message first, not with an interface or branding
- The notaire's contact is the first actionable item, not RestAssured's
- Slow, calm, respectful pacing throughout
- The product recedes during the heir experience; the deceased's voice and the notaire's authority are foregrounded

This experience matters more than the daily-use experience, because for the heir it's the only experience.

### Pricing presented in stages

Don't show users seven price points at once. First decision: "Which vault fits your family?" (Solo / À deux / Protection). Second decision (after vault selected): "How would you like to set this up?" (Standard self-service / Plénitude with notaire). Subsequent decisions (closure letters add-on, optional subscriptions) happen later in the lifecycle when the user is more committed and choice has lower stakes.

### The vault as evolving relationship

The product is not a tool the user creates once and forgets. It's a quiet companion that evolves with the user's life — especially for the 35-50 core user who will go through significant life changes during the vault's active period. Anniversary acknowledgments. Life-event prompts ("you mentioned you were having a child in onboarding; have they been born?"). Refinancing the mortgage, changing jobs, parent passing — all moments where vault content needs updating. The product should *invite* these updates rather than waiting passively.

### Family-first language, never wealth-first

RestAssured is priced for the family with a €280,000 estate (median French wealth is €185K, mean €450K). The wealthy can use the product but they're not the design target — they have CGPs and family offices. Marketing copy, onboarding flows, and pricing displays should never imply wealthy users get a better product. The Solo Vault at €179 is the headline product, not the entry-level product. Plénitude is an option for those who want notaire-guided setup, not a tier for those who can afford it.

---

## 7. Technical Stack

### 7.1 Frontend

- **Next.js 16** with App Router, TypeScript strict mode
- **Tailwind v4** for styling
- **shadcn/ui** for component primitives, sourced into `packages/ui` (monorepo)
- **next-intl** for FR/EN bilingual (FR primary)
- **PWA installable** via manifest + service worker (next-pwa fork or manual setup, with iOS Add-to-Home-Screen instructions component)
- **WebCrypto API** for AES-GCM document encryption
- **`shamir-secret-sharing`** (Privy, Cure53 + Zellic audited) for key splitting
- **`@noble/hashes`** for Argon2id password-derived KDFs
- **`@noble/curves`** for Pedersen commitments (ZK metadata commitments)
- **`snarkjs` + `circom`** for Merkle tree commitments where SNARK proofs are useful
- **Alchemy Account Kit** or **ZeroDev** for ERC-4337 smart account integration (heir access via WebAuthn passkeys)
- **Arweave Storage SDK** (with ArFS encryption) for permanent encrypted document storage
- **`viem`** for L2 transaction submission (Base or Optimism for audit anchoring)
- **react-hook-form + zod** for form validation
- **OVH + Coolify** (self-hosted PaaS, EU region) deployment for marketing site (apps/www)

### 7.2 Backend

- **Django 5.1 + DRF + Postgres 16** — main user/state API
- **JWT auth via Simple JWT**
- **drf-spectacular** for OpenAPI documentation
- **Resend** for transactional email
- **Stripe** for payment processing (vault purchases, Plénitude pass-through to notaire, subscriptions, asset-recovery commissions)
- **Stripe Identity** for v1 KYC (FranceConnect in v2 post-DINUM application)
- **Stripe Connect** for the Plénitude bundled split (one client charge → RA service fee to RA + notaire honoraire 100% to notaire's connected account; RA takes 0% of the notaire portion)
- **Arweave** as primary encrypted document storage in v1 (one-time storage cost ~€1-2 per vault for legal documents; ciphertext only on the public chain; cryptographic shredding via key destruction satisfies GDPR right-to-erasure in spirit per §10.7)
- **Backblaze B2 EU Central** as warm cache layer for frequently-accessed encrypted documents (reduces Arweave gateway latency for user reads during life)
- **Pimlico** or **Alchemy** for ERC-4337 bundler RPC and paymaster (gas sponsorship for heir smart accounts)
- **Node.js sidecar service** for blockchain operations (Arweave uploads, L2 audit anchoring, ERC-4337 smart account provisioning) — kept separate from the Django API for clean security boundary and so the Python team can stay on Python while the Node team owns the on-chain layer
- **Hosting:** Self-hosted **Coolify** PaaS for the Next.js apps, Django API, and Node sidecar throughout. Coolify is infrastructure-agnostic (runs on any Ubuntu LTS VM over SSH), so the underlying IaaS can change without changing the deploy workflow. During the v1 build sessions (no real user data) it runs on **OVH** VMs (EU region) — cheap and fast for a throwaway dev/test environment. The **same Coolify stack** moves onto **Outscale (Dassault Systèmes subsidiary, fully SecNumCloud 3.2 qualified for IaaS)** or **NumSpot (Outscale + Banque des Territoires + Docaposte + Bouygues Télécom joint venture, built on Outscale's qualified IaaS, marketed for financial services and insurance)** **before the first real production data lands** — i.e. before public soft launch (Session 25), or before any closed beta that puts real families' PII on the servers, whichever is sooner. **The trigger is real PII landing on the box, NOT notaire revenue** (the Plénitude model has clients/families pay; notaires only pay in the Session 21 Notaire Pro tier — neither is a data-residency event). Compliance note: SecNumCloud qualification does not transfer by osmosis. Running on Outscale's qualified IaaS satisfies a **"host sensitive data on qualified infrastructure"** requirement (data residency), which is the realistic obligation for RA. It does NOT make RestAssured itself SecNumCloud-qualified — no self-operated PaaS (Coolify included) holds the qualification, and RA being *qualified* (vs *hosted on qualified infra*) would require its own separate ANSSI audit. SecNumCloud 3.2's "service composition" rule only reduces the scope of that audit (PaaS component + IaaS interactions), it does not waive it. Confirm with counsel before Session 14 which obligation actually applies. OVHcloud's general PaaS is NOT fully SecNumCloud qualified (only specific products like Bare Metal Pod are), which is why OVH is the build-phase host only and Outscale/NumSpot is the production target.

### 7.3 Integrations (v1)

- **INSEE bulk file ingestion** — monthly download from data.gouv.fr, automated parse, match against vault user table, raise audit alerts for matches (never auto-trigger transmission per §2.5)
- **La Poste API** — for registered electronic mail (Lettre Recommandée Électronique) used for closure letters in Phase 4b
- **Lemonway or Mangopay** partnership for Phase 4c Atomic Payout Escrow (regulatory pre-launch step per §10)
- **Stripe Connect** for the Plénitude bundled split (notaire honoraire routed 100% to the notaire's connected account; RA takes 0% of it; RA's own service fee settles to RA separately)
- **Alchemy** or **Pimlico** for ERC-4337 bundler and paymaster gas sponsorship
- **Arweave gateway** (e.g., `arweave.net` or self-hosted gateway in v2) for document uploads
- **Base** or **Optimism** L2 for monthly audit Merkle root anchoring
- **Ciclade** demo with sample data on /notaires landing page; real CDC partnership v2+
- **INSEE Sirene API** for notaire SIRET verification at onboarding

### 7.4 Repository structure — monorepo

Decision reversed from earlier draft. **pnpm + Turborepo monorepo** from Session 1, given that v1 ships destination architecture (Node sidecar service, shared crypto package, shared types) and the marketing/app split benefits from clean security boundaries from day one.

```
restassured/
├── apps/
│   ├── www/                     → restassured.fr (marketing, public, static-edge cached)
│   └── app/                     → app.restassured.fr (auth + vault + notaire dashboard + heir access, PWA)
├── api/                         → api.restassured.fr (Django + DRF + Postgres)
├── services/
│   └── chain/                   → Node.js sidecar (Arweave uploads, L2 anchoring, ERC-4337 provisioning)
├── packages/
│   ├── ui/                      → shared shadcn components + brand tokens
│   ├── crypto/                  → WebCrypto + Shamir + Pedersen commitments primitives
│   └── types/                   → shared TypeScript types
├── pnpm-workspace.yaml
├── turbo.json
└── README.md
```

URL structure:
- `restassured.fr` — marketing site (apps/www)
- `app.restassured.fr` — application (apps/app)
- `api.restassured.fr` — Django API
- `chain.restassured.fr` — internal Node sidecar (not user-facing, only callable by API)

Domain: register `restassured.com` immediately (Cloudflare Registrar, ~€10/yr). Register `restassured.fr` directly via Gandi or OVH now that the SAS exists with a KBIS (~€15/yr). Primary brand domain is `.fr` because the product is France-first; `.com` redirects to `.fr` for now.

### 7.5 PWA-first delivery model

v1 ships RestAssured as an **installable Progressive Web App**, not a native iOS/Android app. The app is hosted at `app.restassured.fr` and is installable on every modern platform:

- **iOS (Safari):** users tap Share → "Add to Home Screen" — app installs as a home-screen icon, runs full-screen without browser chrome
- **Android (Chrome):** users see an automatic "Install RestAssured" prompt, app installs to drawer and home screen
- **Desktop (Chrome, Edge, Brave):** users see an install button in the address bar, app runs in its own window

In 2026 PWA capability is functionally equivalent to a native app for the use cases RestAssured needs: home-screen icon, full-screen experience, push notifications (monthly Active Heartbeat reminders, Silent Ping alerts), offline support for cached marketing pages, biometric WebAuthn for passkey authentication, secure storage in IndexedDB.

**Honest acknowledgment of the App Store gap.** Our core user (35-50, mobile-native, comfortable with digital products) does typically expect App Store presence as a credibility signal. They research products by checking reviews on the App Store; a product without an App Store listing can read as less trustworthy at first glance. PWA mitigates this partially (you can have a polished, fast, installable web app) but doesn't fully replace it. The trade is:

- **v1 with PWA only**: ships faster, no submission overhead, no per-update review cycles, but loses some credibility signal for App Store-trained users
- **v1 with Capacitor wrappers + App Store presence**: 2-3 sessions of additional work, €99/yr Apple Developer Program + ongoing maintenance burden, but stronger credibility signal

For v1 we ship PWA only and compensate for the App Store gap through other credibility signals: notaire endorsements visible on the marketing site, Paris&Co incubator badge, French SAS legal entity transparency, security audit certificate when complete, customer testimonials once available. **Capacitor wrappers are added as v1.1 (3-6 months post-launch) once we have customer feedback on whether the App Store gap is actually hurting conversion.**

**The homepage CTA structure:** Two CTAs side by side. Primary: "Ouvrir l'application" with platform detection — iOS gets the Safari Share + Add to Home Screen instructions, Android gets the auto-install prompt, desktop opens the app directly. Secondary: "Découvrir comment ça marche" scrolls to the explainer. This positions RestAssured as an app from the first impression.

**What v1 does NOT do:**
- No App Store submission (defer to v1.1, 3-6 months post-launch, with explicit feedback that App Store presence is needed)
- No Google Play submission (same logic)
- No Capacitor or React Native wrapper (the PWA is the app for v1)

**Capacitor wrapper as v1.1 upgrade.** The PWA can be wrapped in Capacitor in 2-3 sessions of work to submit to both stores. This adds maintenance overhead (re-submissions on iOS/Android updates) but unlocks App Store presence and discovery channels. Decision criteria for triggering this work: customer interviews show App Store absence is a credibility concern, OR paid acquisition motion starts and needs App Search Ads / Google App Campaigns conversion paths.

**Marketing copy positioning:** Marketing and notaire-facing copy uses *"l'application RestAssured"* throughout. The PWA is an app to the user, even though it's technically a web app to the engineer. If asked specifically (e.g., a user asks "where's the App Store version?"), the honest answer is: "RestAssured is available now via web and on your phone home screen — App Store version coming soon."

### 7.6 Design toolchain

For v1, the design workflow leverages three connected tools, grounded in what actually works in 2026 (per Figma MCP documentation, Anthropic Code-to-Canvas integration status as of Feb-Apr 2026, and current Figma Make capabilities).

**Toolchain map for v1:**

| Tool | Role | Status |
|------|------|--------|
| Claude (this conversation) | Design direction, register, hierarchy decisions; writes prompts for the design tools | Always-on |
| Claude Design (Anthropic Labs) | Generate marketing pages, app UI, slide decks as code bundles | Primary generation tool |
| Claude Code | Receive generated bundles, drop into apps/www and apps/app, integrate | Primary implementation tool |
| Figma | Print binder template, notaire-branded email template, architecture diagrams | Limited specific roles only |
| Figma Make | Optional AI generation inside Figma canvas (no native bridge to Claude Code) | Optional for Figma-specific artifacts |
| Claude Code + Figma MCP | Reverse direction (Claude Code reads Figma file for implementation) | Available for v2 when designer joins |

**Primary workflow: Claude Design generates → Claude Code drops into the monorepo.**

I (Claude in this conversation) act as designer by writing the design prompts. You execute the prompts in Claude Design. Claude Design generates the artifact as a code bundle. Claude Code receives the bundle and drops it into `apps/www/` or `apps/app/` with the existing component library and brand tokens applied.

This is the cleanest path because:
- Design and code stay in sync (one source of truth: the code)
- No Figma round-trip required
- Claude Design's design-system extraction reads `packages/ui` (shadcn + Tailwind tokens) and applies your tokens automatically to every generation
- Bundle hands off directly to Claude Code per Anthropic's documented Claude Design → Claude Code workflow
- Cost: covered by existing Claude Pro/Max subscription

**Secondary workflow: Figma for the specific artifacts where it's irreplaceable.**

These artifacts require Figma because they're either print-design (specific paper layout) or pixel-precise visual artifacts:

1. **Plénitude printed binder template.** A4 paper layout with the Shard C QR placement, certified paper styling, instructions for heirs. One Figma file, designed once, generates per-client PDF binders in code.

2. **Notaire-branded heir notification email template.** Email design with notaire logo/contact area, RestAssured framing, transactional layout. Designed in Figma for visual polish, implemented as MJML or React Email in code.

3. **Architecture diagrams** for spec, deck, internal docs. Phase 1-5 flow diagrams, Shamir architecture, revenue layer cake. FigJam, Excalidraw, or Figma design files — whichever is fastest per diagram.

For these artifacts, the workflow is: I write the design brief in conversation, you execute in Figma (either manually, or with Figma Make if you want AI assistance inside the canvas). Final artifacts export as PDF (binder), MJML (email), or SVG (diagrams).

**Tertiary workflow: Claude Code reads Figma via MCP (preserved for v2).**

The Figma Dev Mode MCP Server allows Claude Code to read Figma files programmatically. Setup is one command (`claude mcp add --transport sse figma-dev-mode-mcp-server http://127.0.0.1:3845/sse`). This means: if at any point you commission a designer or work with an agency, they design in Figma, Claude Code reads the Figma file via MCP, and Claude Code implements the design directly. **This is the workflow that activates in v2 when design help joins.**

**What does NOT work cleanly in 2026 (verified via Figma community forums):**
- **Figma Make → Claude Code**: no direct bridge as of Feb-Apr 2026. Users currently screenshot + paste CSS, which is friction. If you use Figma Make to generate something, you bridge manually.
- **Claude Code → Figma (Code to Canvas / generate_figma_design)**: announced February 2026 but unevenly rolled out per forum reports. Read-from-Figma is reliable; write-to-Figma is less so. We don't depend on it for v1.

**Cost profile:**
- Claude Pro (or Max) subscription: covers Claude Design and Claude Code usage — already paid
- Figma free tier or Pro: sufficient for the 2-3 artifacts above
- Figma Dev Mode MCP server: free, runs locally
- Figma Make: included in Figma Pro
- Total tooling cost above what's already paid: €0-15/month depending on Figma tier

---

## 8. Build Plan — 26 Sessions

Per-command-approval Claude Code workflow, matching the Didactik rhythm. Cryptographic and blockchain sessions (4, 9, 14-20) run at a slower pace than standard backend sessions — deeper testing, more documentation reading, no shipping to production without dedicated review. Session 7b added for multi-owner vault mechanics (À deux co-signature, Guardian mandate operation) so all three consumer tiers ship full self-service in v1.

**Foundation (Sessions 1-3)**

**Session 1 — Monorepo + deploy targets.** pnpm + Turborepo monorepo scaffolded. Both Next.js apps (www, app) initialized with TypeScript strict, Tailwind v4, shadcn/ui, next-intl FR/EN. Django + DRF + Postgres API scaffolded with JWT auth and `UserProfile.Role` enum. Node sidecar service scaffolded. Deploy target wired: OVH + self-hosted Coolify PaaS (EU region) for both Next.js apps, the Django API, and the Node sidecar. INPI trademark verification before any money spent. Domains registered.

**Session 2 — Marketing pages.** Homepage with dual-entry framing. `/familles` emotional register. `/notaires` B2B framing with ROI calculator + Ciclade demo with sample data. `/equipe`. Legal pages (mentions légales, politique de confidentialité). PWA manifest and service worker on apps/app.

**Session 3 — Brand system pass.** Apply locked visual direction across all Session 2 pages. Add Playfair Display + Cormorant Garamond font imports alongside Geist (already installed). Extract all design tokens to `apps/www/src/styles/tokens.css`. Wire next-intl `[locale]` routing (30-minute structural move deferred from Session 2). Mobile nav hamburger. Correct `/equipe`: no previous company names, credential-only format. Correct `/notaires` architecture: efficiency-first section order, credential strip replaces trust bar. See §11 Brand System for full token specification.

**Web2 core (Sessions 4-13)**

**Session 4 — Crypto package: WebCrypto envelope + Shamir.** `packages/crypto` with WebCrypto AES-GCM encryption, Argon2id KDF via `@noble/hashes`, Shamir 2-of-3 split using audited Privy library. Pedersen commitments via `@noble/curves` for ZK metadata commitments. Unit tests. **Slower session, careful work.**

**Session 5 — Django API: models, auth, migrations.** Users, UserProfiles, Vaults (`Vault.type` enum SOLO/JOINT/FAMILY/GUARDIAN, `Vault.trigger_state` enum LIVE/HALF_TRIGGERED/FULLY_TRIGGERED/CLOSED), **VaultOwnership join table (1-N owners per vault with VaultRole enum — NOT a single owner_id; this is the critical forward-compatible schema decision per §3.7)**, Documents (ciphertext-only metadata + Arweave transaction IDs + StorageTier enum), Beneficiaries (hashed anchors), ConditionalPermission (post-mortem release matrix: recipient × content × condition), Notaires, ShareEscrow (server-held Shamir shares, configurable threshold), AuditLog (HMAC-chained with Merkle root tracking for L2 anchoring), Identity (provider enum: STRIPE_IDENTITY/FRANCECONNECT/ONFIDO/VERIFF). Asset model with source enum (MANUAL/AISP_*) and RecoveryClaim lifecycle states for forward-compat. JWT auth. CORS locked to app subdomain. drf-spectacular OpenAPI. OpenFeature flag SDK wired.

**Session 6 — Auth flow.** Registration, login, email verification via Resend, password reset. Stripe Identity KYC integration. Stripe Connect onboarding flow for notaires (so they can receive Plénitude honoraires). Role-based routing (family → /coffre, notaire → /dossiers).

**Session 7 — Vault onboarding wizard, composable across all three consumer tiers (Phase 1 Steps 1-2).** Shared wizard spine: "who's involved" step (branches by vault type — Solo: just you; À deux: you + co-owner; Protection: ward + mandataire with mandate type), "who's your notaire" step (matched or picked), "what's in your estate" step. Vault-type selector at entry (VaultTypeSelector component already built in Session 4 → `/coffre/nouveau?type=`). Plénitude upgrade flow with Stripe Connect routing payment to notaire. Stripe checkout per vault type/tier (Solo €179-€279, À deux €299-€399, Proche protégé €349 Plénitude inclus). The branching is UI composition on the shared multi-owner schema from Session 5 — not three separate flows. Family/Proches not a consumer tier; `VaultType.FAMILY` enum retained for backend data model only.

**Session 7b — Multi-owner mechanics (À deux co-signature, Guardian operation).** À deux (Joint) 2-of-2 co-signature workflow for material actions. Guardian (Protection) Vault guardian-as-operator model with authority level keyed to the recorded protection measure (full ward self-operation under MPF/sauvegarde, co-signature under curatelle, guardian-operated under tutelle), judicial-decree/MPF-contract upload at setup, ward-consent acknowledgment step where capacity allows. Sequential Release state machine wiring for Joint (LIVE → HALF_TRIGGERED → FULLY_TRIGGERED). This session exists because the multi-owner *mechanics* (not just schema) need dedicated build time, but it's incremental on Session 5's schema + Session 7's wizard, not a separate architecture.

**Session 8 — Beneficiary designation + Conditional Permission Logic + dual-layer access.** General Section configuration, per-beneficiary folder configuration, the Conditional Permission Logic matrix (recipient × content × condition per §3.3 — including conditional release like "only if spouse pre-deceased," "delayed 30 days," "after KYC"), hashed identity anchoring, Anti-Murder Clause implementation, forced-heirship pre-validation (réserve héréditaire check per Code civil 912-919, informational warning). Pedersen commitment over initial beneficiary roster.

**Session 9 — Key ceremony (Shamir 2-of-3 + first crypto integration).** Browser-side MEK generation. DAK derivation from password + WebAuthn. Shamir 2-of-3 split per §3.4: Shard A to user device IndexedDB, Shard B encrypted on RA server, Shard C transmitted to matched notaire (or held for Plénitude appointment generation at étude). Server-side share custody flow with notaire-released seal logic (protocol controls Shard B release; not RA discretion). **Slower session, careful work.**

**Session 10 — Professional dashboard (/dossiers) — notaire + MJPM.** One shared dashboard at /dossiers handling both notaire and mjpm_practitioner roles via role-based rendering. Notaire onboarding wizard (étude info, SIRET via INSEE Sirene API verification, software used, Stripe Connect for receiving Plénitude honoraires). Notaire view: client vault list, death declarations, case files, honoraires, Plénitude appointment scheduling. MJPM view: ward list, mandate types, expiry alerts, multi-ward consolidated status, per-ward Concierge trigger at death. Users experience them as separate products — the role split is an implementation detail only. One session, two roles, one dashboard.

**Session 11 — Notaire death declaration + Phase 3 trigger logic.** Notaire's interface to declare a client deceased (acte de décès upload, secondary confirmation). INSEE monthly bulk file ingestion job. Audit corroboration alert logic.

**Session 12 — Sorting Hat: post-mortem key release (Phase 4a core).** Sorting Hat releases three sets of keys (General Section, per-beneficiary folders, notaire master case file). Notaire-branded heir notification email. **Pre-filled déclaration de succession (formulaire 2705-SD, cerfa n°11277) generated with deceased identity, asset inventory, debt inventory, donation history populated**. Pre-filled 2705-A-SD for assurance-vie beneficiaries where applicable. Genapi/iNot file export (XML/JSON) following standard notarial data exchange format.

**Session 13 — Phase 4b: Closure Letters automation.** Closure letter templates (banks, utilities, telecom, subscriptions). La Poste registered electronic mail API integration for dispatch. Tracking, acknowledgment recording. Pre-paid closure letter add-on (€49-99) at vault setup.

**Option B destination architecture (Sessions 14-20)**

**Session 14 — Arweave integration: document storage migration.** Arweave Storage SDK with ArFS encryption integrated via Node sidecar service. Documents encrypted client-side (WebCrypto), uploaded to Arweave via sidecar, transaction IDs stored in Postgres. Backblaze B2 EU configured as warm cache for read latency. **Slower session, careful work.**

**Session 15 — L2 audit anchoring.** Monthly batch job that takes the HMAC-chained audit log Merkle root and anchors it to Base or Optimism L2 via the Node sidecar using `viem`. RA-controlled wallet, Pimlico/Alchemy paymaster for gas. Audit page in app shows the most recent on-chain anchor with block explorer link. **Slower session, careful work.**

**Session 16 — ERC-4337 smart account provisioning for heirs.** Alchemy Account Kit or ZeroDev integrated for creating smart accounts at post-mortem reveal. WebAuthn passkey signature via Face ID/Windows Hello/device biometric for heir authentication. Smart account created on-demand at Phase 4a heir notification step. RA's paymaster sponsors all gas. **Slower session, careful work.**

**Session 17 — Heir post-mortem access flow with ERC-4337.** Heir receives notaire-branded link, lands on `/herites/{token}`, creates passkey via WebAuthn, smart account provisioned, KYC via Stripe Identity, identity matched to hashed anchor, browser-side decryption of Layer 2 + Layer 3 content. Mobile-first responsive shell.

**Session 18 — ZK commitments for metadata integrity.** Asset inventory commitments updated on every change via Pedersen commitment. Beneficiary designation roster commitments. Audit log Merkle commitments aligned with L2 anchoring. Verifier endpoints in the API.

**Session 19 — Phase 4c: Atomic Payout Escrow architecture.** Lemonway or Mangopay partnership integration (technical only; commercial agreement is separate). Escrow sub-account creation per succession. Claim form generation with escrow IBAN as payout destination. Atomic split logic on receipt (commission to RA, net to heir). **Pending Phase 4c full launch on legal review per §10. Architecture ships in v1, real money flow gated.**

**Session 20 — Phase 4 reconciliation + notaire accounting integration.** Priority Lien entry generation for assets passing through caisse des dépôts (per §10.3 legal validation). Final settlement summary view for notaire. Reconciliation reports.

**Hardening (Sessions 21-24)**

**Session 21 — Notaire Pro subscription tier.** Analytics dashboard, batch operations across multiple dossiers, custom branding for heir-facing emails. Stripe subscription billing: free tier (up to 5 active vaults, no time limit), Pro Solo €99/month (€990/year annual), Pro Cabinet €299/month (€2,990/year annual). Founding partner pricing (€49/€149 per month) applied automatically for the first 20 études during their first 6 months.

**Session 22 — Integration testing of full cryptographic flow.** End-to-end test: vault creation → document upload to Arweave → Shamir share generation → beneficiary designation with commitments → simulated death trigger → Sorting Hat key release → heir ERC-4337 account provisioning → browser-side decryption → Phase 4 closure letters + escrow split. Test data generation, deterministic test runs, integration test suite.

**Session 23 — Documentation for security auditor.** Cryptographic flow documentation, key custody flowchart, threat model, list of audited libraries with version pins, list of unaudited code we wrote (integration glue only, no new primitives). Privacy by design statement. CNIL declaration preparation.

**Session 24 — Security audit by contracted French infosec consultant.** **€5-15K, non-skippable, before any real user data is encrypted in production.** Audit findings remediated immediately. CNIL declaration filed. SecNumCloud-qualified hosting provisioned in parallel (Outscale or NumSpot — the providers actually holding SecNumCloud 3.2 qualification for IaaS, suitable for SaaS deployment).

**Launch readiness (Session 25)**

**Session 25 — Soft launch.** Performance audit (Lighthouse >90 on apps/www and apps/app, mobile and desktop). SEO audit. French copy native review (Paris&Co network). OVH + Coolify EU region confirmed. **AISP partnership conversation (Bridge, Powens, Tink, or Linxo) signed or near-signing for v1.1 DSP2 activation** (initiated at Session 1 prep, target close in months 1-3 post-launch). Genapi/iNot partnership conversation initiated for v2 API push. NF Z42-020 compatibility self-assessment (toward NF 203 audit prep). Soft-launch checklist run. First 5 pilot notaire contracts signed under SAS. First 20 family beta users onboarded.

---

## 9. Compliance Posture

### v1 (shipping)
- GDPR compliance via design (client-side WebCrypto encryption, user-held keys, no plaintext on server, Arweave stores ciphertext only)
- Cryptographic shredding for GDPR right-to-erasure (key destruction → ciphertext unreadable; per §10.7 needs CNIL confirmation but mechanism is mature in EU GDPR practice)
- CNIL declaration filed before public launch
- Stripe Identity for KYC (substitute for FranceConnect until DINUM application clears)
- Hosted on EU-region cloud (OVH + self-hosted Coolify for v1, Outscale/NumSpot for SecNumCloud-qualified production migration)
- Plain-language privacy policy with explicit data handling explanation
- Audit trail anchored to L2 from day one (externally verifiable tamper evidence)
- Security audit by contracted French infosec consultant before launch (Session 24)
- ZK metadata commitments for asset inventory and beneficiary roster integrity

### v1.1 targets (3-6 months post-launch, parallel-tracked from v1)
- **DSP2 Open Banking / Living Inventory automation** via AISP partnership (Bridge, Powens, Tink, or Linxo). Architecture in v1, activation in v1.1.
- FranceConnect proper integration (Datapass habilitation 3-4 weeks if eligibility holds; Stripe Identity is the v1 substitute)
- Capacitor wrappers for App Store / Play Store distribution (decision criteria per §7.5)

### v2 targets (months 6-12 post-launch)
- NF Z42-020 compatibility self-assessment → NF 203 audit kickoff (12-18 month process started in v1)
- Migration to SecNumCloud-qualified hosting in production (Outscale or NumSpot — the providers actually holding SecNumCloud 3.2 qualification for IaaS; corrected from earlier OVHcloud HPC reference)
- Genapi/iNot real API push (partnership conversation initiated in v1)
- Memory Capsule as separate SKU with subscription billing
- Self-service UX refinements for Joint/Family/Guardian based on v1 usage data (the vault types ship in v1; v2 refines the flows based on real usage)

### v3 targets (post Series A)
- Full NF 203 certification (~€100K-€200K project, completed)
- SecNumCloud RA-self-qualification if institutional partners require (€500K-€2M project)
- Full document-level ZK proofs (post-Series A, with hired CTO and dedicated cryptographic engineer)
- Institutional API surface (death verification, heir-KYC, Loi Eckert recovery, secure-payout rails)

---

## 10. Open Questions Requiring Legal Counsel

These do NOT block v1 build. They block v1 *launch with full commercial activation*.

1. **Plénitude bundled payment — FOUNDATIONAL PRE-BUILD GATE (resolve before Session 7, not before first euro).** This is the earliest and most load-bearing of the §10 legal items: the entire Layer-1b revenue model and the Entry-B B2B2C notaire channel rest on it, and the payment flow is built across Sessions 7/7b/12 — so confirming the structure *after* building it risks wasted build and a forced re-pitch of the notaire channel. Start the consult in Session 1 prep. **The question has two heads, both of which must clear:**

   **Head A — notarial deontology.** Does RA's structure (one bundled price = RA's own service fee kept by RA + the notaire's advisory honoraire routed 100% untouched to the notaire) avoid the prohibited rétrocession / apporteur d'affaires characterization? Confirm: (a) the notaire's honoraire is a valid detachable non-tariffed advisory service under Article 23 / Code de commerce L.444-1, backed by a prior convention d'honoraires the client signs (RA generates it digitally but is not a party); (b) bundling in one displayed price does not cause the notaire's fee to read as a referral reward, given RA takes 0% of it; (c) no maniement-de-fonds or recette-droit issue on the notaire side. Reference: Décret 2023-1297; CSN decision RG 23/05; R.444-66 Code de commerce.

   **Head B — payment-services regulation (NEW, surfaced by verification).** Per the ACPR, collecting funds *for the account of a third party* (encaissement pour compte de tiers) is a regulated payment-services activity; only specifically authorized professions may do it freely, and a platform doing it generally needs a PSP/agent/EME arrangement. RA routing the notaire's honoraire IS third-party collection. Confirm with a payments-regulation specialist that the Stripe Connect model RA uses (destination/separate charge, where funds are legally the notaire's connected account from settlement and never RA-owned) properly discharges this — Stripe Connect is purpose-built for exactly this and almost certainly does, but it must be confirmed, not assumed, and the connected-account architecture (not an RA-wallet-then-payout flow) is what makes it work. Reference: ACPR guidance on encaissement pour compte de tiers (art. L.314-1 III Code monétaire et financier).

   **Cheap first step before the paid consult:** an informal gut-check from a practicing notaire via the Paris&Co network ("would this bundled structure trouble you?"), then a paid notarial-law + payments-regulation confirmation before building the split.

   **Fallback if either head fails:** unbundle into two separate client-facing charges — RA's checkout for RA's own service, and the notaire invoices the client directly for the appointment. This sidesteps both heads (no third-party collection by RA, no bundling-characterization risk) but adds notaire-side billing friction that could dampen Entry-B adoption, so pre-sketch the notaire onboarding UX for this fallback so a "no" doesn't stall the build.

2. **Asset Recovery Commission tax treatment.** Whether RestAssured's commission on dormant-asset recovery (Phase 4c) is treated as a *frais de succession* (deductible from the estate) or *frais de service rendu à l'héritier* (paid by the heir personally). Affects how the notaire books it. Needs French inheritance lawyer review.

3. **Heir pre-consent binding.** Whether the user's authorization (during life) for RestAssured to generate asset-recovery claims on the heir's behalf binds the heir post-mortem, or whether the heir must re-consent at point of claim. Affects whether the system can auto-generate claims at death or must wait for heir login.

4. **Notaire Priority Lien enforceability.** Whether RestAssured's insertion of a Priority Lien for its service commission in the notaire's accounting software is enforceable without prior agreement with the Conseil Supérieur du Notariat. Needs validation with at least one pilot notaire and possibly direct conversation with Adsn.

5. **Asset Recovery Commission cap.** The suggested 2%/1% tiered structure with a hard cap (suggested €5,000) needs validation with a French inheritance lawyer to ensure compatibility with succession law and tax treatment.

6. **Guardian Vault authority verification (both operator variants).** Guardian Vault ships self-service in v1 for the family-operator variant (habilitation familiale, family tutelle) and via B2B contract for the professional-MJPM variant. The verification question: how does RestAssured confirm a claimed representative genuinely holds authority over a ward, without becoming a verification authority itself? Inputs differ by mandate: habilitation familiale and tutelle produce a judge's decree (ordonnance) the representative uploads; MPF produces a registered contract that only activates on a medical certificate of incapacity; MJPM appointment produces a judicial nomination. Note the Loi « bien-vieillir » (Loi 2024-317 of 8 April 2024, Code civil art. 427-1) establishes a **national registry of protection measures** (habilitations familiales, tutelles, curatelles, sauvegardes, MPFs) with implementing decree due by 31 December 2026 — once live, this registry is the authoritative verification source and RestAssured should integrate with it. Until then, the evidentiary-copy approach applies (RestAssured stores the uploaded decree; the notaire or relevant authority validates at the operative moment). Needs French protection-law counsel review. Lowest-risk soft-launch path: MPF (forward-planning by currently-capable users) first; active-measure onboarding (habilitation familiale, tutelle, curatelle) after counsel sign-off and ideally after the art. 427-1 registry is queryable.

   **Pending legal confirmation (CASF Art. L471-5):** A tuteur or curateur purchasing a vault subscription on behalf of a ward may require prior authorisation from the juge des tutelles under CASF Art. L471-5, which governs expenditure commitments on behalf of a protected person. Proceed provisionally; confirm with droit des majeurs protégés counsel before scaling the family-operator variant.

7. **Arweave permanence vs GDPR right to erasure.** Arweave's permanence is incompatible with GDPR's right to be forgotten. Cryptographic shredding (key destruction → ciphertext unreadable) is the workaround. Mechanism is mature in EU GDPR practice (HSM key destruction is widely accepted) but CNIL's interpretation specifically for Arweave-anchored ciphertext needs formal confirmation before launch.

8. **Lemonway/Mangopay partnership terms.** Phase 4c Atomic Payout Escrow requires a signed payment-agent agreement with a licensed PSP. Architecture ships in v1; real money flows gated on partnership signature. Partnership conversation initiated at Session 19.

9. **L2 audit anchoring data classification.** Anchoring HMAC Merkle roots to public L2 is a hash-only operation (no personal data on-chain), but the *frequency and pattern* of anchoring could create metadata leakage about vault activity volume. CNIL review of the anchoring pattern recommended before scale.

10. **Insurer/bank distribution channel regulatory framework (pre-v2).** Before opening any Role 3 channel conversation (§3.2.1) with an insurer, mutuelle, or retail bank, counsel review of the Code des assurances / Code de la mutualité intermediation rules, ORIAS registration requirements, and the DDA (Directive Distribution d'Assurances). The commission/intermediation rules differ from the notaire apporteur d'affaires framework already addressed via the separated-payment structure (§6 Layer 1b). Not a v1 blocker — a prerequisite to the post-traction distribution expansion.

11. **AISP / DSP2 licensing — UNSETTLED, requires ACPR-facing fintech counsel before any open banking feature ships (pre-v1.1 gate).** Multi-model regulatory cross-check (GPT-5-nano via PAL, May 2026) returned UNSETTLED on the core question: does RestAssured's DSP2 Living Inventory feature (which presents consolidated bank account data to users as part of its core value proposition) require its own ACPR AISP registration, or can it operate under a third-party licensed aggregator's registration? Sources confirm that a business "providing consolidated account information" to end users generally needs its own AISP license under PSD2/ACPR rules. France (ACPR) registers AISPs but with heavier files and longer processing clocks than some EU jurisdictions; direct registration takes 6-12 months. Relying solely on a partner's license is "not an automatic shield" per verified regulatory sources — ACPR may scrutinize who "really" provides the AIS function. Specific questions for ACPR-facing fintech counsel: (a) does RestAssured's Living Inventory feature — consuming AISP API output and presenting bank data as part of the estate asset inventory — constitute "providing consolidated account information" requiring its own AISP registration; (b) if a commercial aggregator arrangement is sufficient, what contractual and technical structure satisfies ACPR's scrutiny; (c) whether the incoming PSD3/PSR framework (provisional agreement November 2025, formal adoption expected Q2 2026, transposition deadline 18 months post-publication — practical application not before late 2027/early 2028) changes the licensing analysis materially. Do not ship any open banking feature until this is resolved. Architecture is flag-gated accordingly in §3.7.

12. **CNIL digital-safe label and ANSSI NF 461 certification (informational, not a blocker).** The CNIL's label for digital safe services ceased in 2018 — RestAssured cannot pursue it. The ANSSI NF 461 certification (voluntary, based on AFNOR NF Z 42-020 standard) is the successor certification framework for coffre-fort numérique services. It is voluntary, not legally required for RestAssured to operate. However: (a) a new government portal (2025-2026) for digital estate directives, accessible to notaires handling successions, creates a future integration point; (b) ANSSI NF 461 certification, while not required, would strengthen credibility with notaires and the CSN — worth scoping as a v2 credibility milestone after launch, not a v1 prerequisite.

### Budget commitments tied to launch

13. **Security audit budget reserved.** €5-15K for a contracted French infosec consultant to review the cryptographic flow before launch (Session 24). Non-skippable for Option B. If this isn't in runway, the architecture must downscope to Option C or A.

14. **Native French copy reviewer identified.** Per-session French copy review by a native speaker (Paris&Co network is the obvious source). Non-skippable for notaire credibility.

15. **Fonds de pérennité — deferred until €1M ARR.** To underwrite the product's continuity promise ("votre coffre vous survive"), RestAssured commits to constituting a fonds de dotation (preferred vehicle over fonds de pérennité given simpler governance) before reaching €1M annual recurring revenue. The fonds de dotation holds sufficient capital to fund vault access and key-ceremony reconstruction services for all active vaults for a minimum of 10 years in a wind-down scenario. A **Continuity & Trust Charter** (Charte de continuité et de confiance) documenting this commitment, the open-source reconstruction tools on GitHub, and the notaire physical-key custody fallback path is to be published on restassured.fr before public launch — not a legal obligation but a product trust commitment that strengthens the notaire pitch and answers the "what if you close in 20 years" objection directly.

---

## 11. v1 Launch Definition

v1 is launched and the traction MVP is real when:

1. The marketing site is live at `restassured.fr` with `/familles`, `/notaires`, ROI calculator, and Ciclade demo (sample data).
2. A user can sign up via D2C, choose any of the three consumer tiers (Solo / À deux / Protection), complete the composable Smart Will Wizard, upload an encrypted document to Arweave via the Node sidecar, configure beneficiary designations with the Conditional Permission Logic matrix and Pedersen commitments, and complete the Shamir 2-of-3 key ceremony (Shard A to device, Shard B encrypted on RA server, Shard C transmitted to matched notaire).
3. A notaire can sign up via Stripe Connect onboarding, see their client list, declare a client deceased, and receive a downloadable case file including pre-filled déclaration de succession 2705-SD and Genapi/iNot-compatible export format.
4. An heir can receive a post-mortem notaire-branded link, create a passkey via WebAuthn, have a smart account provisioned via ERC-4337, KYC via Stripe Identity, and access their authorized folders (General Section + their per-beneficiary folder) via browser-side decryption.
5. The Maintenance du coffre subscription (€69/year, first year bundled into the vault purchase), notaire Pro subscription (optional, free tier up to 5 active vaults), and Stripe payment flows (including Plénitude pass-through to notaire's Stripe Connect account) are operational.
6. The INSEE monthly bulk file ingestion runs as a scheduled job.
7. The audit log Merkle root is anchored to L2 (Base or Optimism) on a monthly batch via the Node sidecar.
8. La Poste API integration dispatches closure letters when configured.
9. The CNIL declaration is filed.
10. **Security audit by contracted French infosec consultant completed with all findings remediated.**
11. SecNumCloud-qualified hosting provisioned for production.
12. At least 5 pilot notaire offices have signed contracts under the SAS.
13. At least 20 family beta users have completed onboarding.
14. **Trust Mapping research completed** with the first 3-5 pilot notaires: documented their actual workflow at FCDDV, the formats they accept and trust, the communication delays in current practice, the integration points where their existing software (Genapi/iNot/Adsn) creates friction. **Includes competitive analysis of Quai des Notaires** — a real existing platform for secure exchange between notaires and clients, hosted on OVHcloud's SecNumCloud-qualified infrastructure. Quai des Notaires is adjacent but not directly competitive (their focus is notaire-client document exchange; RestAssured's focus is end-to-end estate transmission with Smart Will Vault). Position RestAssured against Quai des Notaires explicitly in the notaire pitch. This research feeds product refinements in v1.1.

This is the bar.

---

## 11. Brand System (Locked — Session 3)

Visual direction locked after multi-session Open Design exploration and council review (June 2026). Direction: **D1 Institutional × Qonto Grammar hybrid**. One brand system. Two page architectures.

### 11.1 Design Philosophy

RestAssured is the only direction that reads unambiguously "not a startup" in the French succession market. The forest green base and amber accent read like a notarial institution that has been operating for 200 years — but the Qonto grammar structure (vault cards, mock UI trust element, security section, footer cert chips) ensures the product reads as modern infrastructure, not as a legacy firm. The serif/sans pairing does the same work typographically: Playfair Display and Cormorant Garamond carry institutional authority; Geist handles everything functional without friction.

Validated by council against:
- Eleken fintech UX research: deep green + gold palette independently recommended for 35-50 mature financial audiences
- Notaire digital context: "notariat numérique par défaut" since Jan 2025 — notaires are digital-native in their professional tools; the institutional serif register reads as peer-level, not antiquated
- WCAG accessibility: alternating dark/light section structure ensures no long-form body copy on dark backgrounds; opacity floor enforced at 0.8 on parchment-over-forest text

### 11.2 Color Tokens

```css
--color-forest:        #0f1a0a   /* hero, nav, footer, couple section, security section */
--color-forest-mid:    #1a2410   /* mock UI card bg, elevated dark surfaces */
--color-forest-deep:   #131f0d   /* security feature cards */
--color-amber:         #c4a050   /* primary accent — CTAs, em spans, labels, icons */
--color-amber-20:      rgba(196,160,80,0.20)  /* card borders on dark */
--color-amber-10:      rgba(196,160,80,0.10)  /* subtle fills on dark */
--color-parchment:     #e8d9b0   /* hero text, logo text */
--color-parchment-80:  rgba(232,217,176,0.80) /* body text on dark — opacity floor, never below */
--color-parchment-60:  rgba(232,217,176,0.60) /* subhead on dark */
--color-warm-bg:       #f9f6f0   /* vault cards section bg, warm surface */
--color-white:         #ffffff   /* card bg, how-it-works section */
--color-border-warm:   rgba(196,160,80,0.25)  /* card borders on light sections */
--color-text-dark:     #0f1a0a   /* body text on light surfaces */
--color-text-muted:    #6b6460   /* secondary text on light */
--color-text-amber-muted: #8b6f4e /* tertiary/label text on warm bg */
```

### 11.3 Typography

Three-font system. Each font has a specific functional domain — do not mix domains.

**Playfair Display** — headlines H1/H2 only. Weight 500-600. Never body copy, never UI labels.
```css
--font-display: 'Playfair Display', Georgia, serif;
/* H1: 32-38px / 500 / lh 1.15 / color #e8d9b0 on dark, #0f1a0a on light */
/* H2: 20-26px / 500 / lh 1.2 */
/* em within headline: font-style italic, color #c4a050 */
```

**Cormorant Garamond** — subheads, long-form body copy, editorial copy. Weight 400-600. Never buttons, never labels, never data.
```css
--font-editorial: 'Cormorant Garamond', Georgia, serif;
/* Subhead: 14-17px / 400-500 / lh 1.65 */
/* Body long-form: 15px / 400 / lh 1.7 */
/* Prices on cards: 24-28px / 500 (large number in editorial register) */
```

**Geist** — all UI: nav links, buttons, labels, tags, data, captions, mobile, forms. Already installed in monorepo. Never headlines.
```css
--font-ui: 'Geist', system-ui, sans-serif;
/* Nav links: 12-14px / 400 */
/* Labels/eyebrows: 10-11px / 600 / letter-spacing 0.1-0.16em / uppercase */
/* Buttons: 12-13px / 600 / letter-spacing 0.05-0.07em */
/* Prices (card unit line): 10-12px / 400 */
/* Tags: 10px / 600 / letter-spacing 0.05em */
```

### 11.4 Border Radius

```
Nav CTA button:   border-radius: 3px  (zero-radius institutional register)
Primary CTA:      border-radius: 3px
Vault cards:      border-radius: 4px
Security cards:   border-radius: 4px
Mock UI card:     border-radius: 6px
Footer chips:     border-radius: 2px  (KBIS / FCDDV / SAS)
Step tags:        border-radius: 2px
```

### 11.5 Page-Level Section Structure

**Homepage (/)** — protection-first, families as primary audience:
1. Nav
2. Hero (dark — forest green)
3. Trust bar (dark — 4-col grid, amber labels)
4. How it works — 3 steps (white, amber gap lines between steps)
5. Vault cards — 4-col (warm parchment bg)
6. Couple section (dark — Playfair Display, mock UI card)
7. Security section (dark — 3 feature cards)
8. Footer (dark — cert chips KBIS/FCDDV/SAS)

**Key copy:** "Protégez *Julien.*" hero. "Une fois pour toujours." Never "succession planning", never "gestion successorale". Always "transmission" and "coffre".

**/notaires** — efficiency-first, notaires as primary audience. Same tokens, different architecture:
1. Nav (identical)
2. Hero (dark) — efficiency headline: "4–6 heures de collecte. Moins de 30 minutes." Sub: "RestAssured livre le dossier pré-rempli. Vous effectuez les actes."
3. Credential strip (replaces trust bar) — single line: `Intégration Genapi · iNot · FCDDV · Audit de sécurité Q3 2026`
4. ROI Calculator — **first content section** (client component, live sliders)
5. Comment ça marche pour le notaire — Standard path / Plénitude path / Pre-filled 2705-SD
6. Ciclade demo — sample data, clearly labelled "Démonstration — données fictives"
7. Honoraire Plénitude explained
8. Partner sign-up CTA
9. Security section (same tokens)
10. Footer (identical)

**Council decision:** No trust bar on /notaires. Paris&Co and KBIS are family audience trust signals. Notaires trust: Genapi/iNot integration named, FCDDV workflow named, ROI number, and the institutional serif register that reads as peer-level.

### 11.6 Equipe Page Rules

No previous company names. No "ex-" language. No specific roles at named companies.

Display: name, title, one verifiable credential (public, permission-free), focus line.

```
Oluwatobi Oladapo — Founder & CEO
ISC2 Certified · Behavioral Architect
Focus : Vision, architecture zero-knowledge, protocoles de sécurité

Larry Omoareghan — Co-Founder & CPO
Régulateur · Death Tech · Fintech Afrique
Focus : Stratégie produit, feuille de route, conformité réglementaire

Oluwabunmi Balogun — Co-Founder & CGO
Techstars & 500 Global Alumni
Focus : GTM, partenariats notariaux, relations investisseurs

CTO français — Prénom N.
Profil en cours de recrutement
```

### 11.7 Accessibility Floor

- Parchment text on forest green: `rgba(232,217,176,0.80)` minimum — never below. This is the WCAG AA floor on `#0f1a0a`.
- No long-form body copy on dark backgrounds — only short subheads and labels.
- How-it-works and vault card sections are white/warm for sustained reading.
- All interactive elements (ROI calculator sliders, vault card CTAs, partner CTA) in Geist at minimum 12px.

### 11.8 Hero Geometric

D2 hexagonal vault SVG recolored for the hybrid palette. Use amber strokes at low opacity on forest green background — not sky blue (which belongs to the fintech category, not to RestAssured's institutional register). Hex vertices at amber `#c4a050` 70-80% opacity. Inner rings at amber 30-60% opacity. Center lock dot at amber 90% opacity.

---

## 12. What This Document Doesn't Cover

For deliberate scope reasons:
- Detailed UX wireframes (handled separately, per session)
- French copy for each page (drafted per session, reviewed by native speaker before ship)
- Specific Stripe product/price IDs (configured in Session 6)
- Notaire pilot contract template (drafted with legal counsel before first pilot signing)
- Investor pitch deck content (separate artifact, derived from this spec but polished differently)
- Paris&Co milestone deliverable structure (separate artifact)

---

**End of Spec v1.1.**

Next step: confirm spec is locked, then begin Session 1 commands.
