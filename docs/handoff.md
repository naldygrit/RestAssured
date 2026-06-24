# RestAssured — Session Handoff

> Claude Code reads this file at the start of every
> session. It is the single source of truth for
> project state. Update it at the end of every session
> before committing.

## Project

RestAssured — coffre-fort testamentaire numérique.
French digital succession vault, notaire-anchored.
Paris&Co Cohorte 2026. SIREN 102 783 156.
Team: Oluwatobi (CEO), Larry (CPO), Bunmi (CGO).

## Stack

Next.js 16 (apps/www — marketing site)
Django 5.1 + Postgres 16 (api/ — backend)
WebCrypto + Shamir 2-of-3 (key ceremony)
Stripe (payments — vault checkout + maintenance sub)
Arweave/Turbo (document archiving, live)
Monorepo: ~/code/restassured-s2
Python venv:
  /home/grit/code/restassured/api/.venv/bin/python3.12
Always cd to api/ before running manage.py commands.

## Current state

Sessions 1-24 complete. Build complete for pilot launch.
Security remediation pass 1: audit chain hardening (A1–A5) + sidecar B4.
Security remediation pass 2 (ultra #2/#3/#7/#8/#13): Deploy hard-fail +
  chain-id guard, Merkle v2 domain separation, zero-address authority guard,
  anchor sidecar-root verification, closure-letter actor accountability.
Tests: 415 Django passing + 12 Foundry passing.
Head migration:
  0020_session24_solana_event.

## Strategic decision — onboarding sequencing (Council, 2026-06-24)

Council (5 advisors / 5 models + 2-model peer review + legal tripwire) on:
two-funnel (self-service + notaire-led) vs notaire-mandatory onboarding.

THE CALL: a SEQUENCE, not either/or.
- PILOT = notaire-led funnel (bilan patrimonial -> prescribed dossier ->
  in-person "Plenitude" Shard-C ceremony). Runs on existing rails (S10 notaire
  dashboard, S6 Stripe Connect). Notaire is the primary CUSTOMER + channel.
- LAUNCH = add the self-service consumer funnel (testament olographe, valid
  without a notaire per Art. 970) as the low-CAC floor -- GATED behind the
  counsel memo below.
- Plenitude reframed: NOT a "+EUR100 convenience." It is the conclusion of the
  bilan patrimonial, billed by the notaire. RA collects EUR0 of notaire fees.

SELF-SERVICE = templates + the bilan's document checklist (legaltech-standard;
LegalPlace / Wonder.Legal operate this openly). Art. 54 Loi 71-1130 is a COPY
rule, NOT a hard gate: templates must stay GENERIC (no personalised legal advice,
no bespoke act-drafting) and must NEVER be marketed as replacing the bilan
("organise the dossier a bilan covers", never "your bilan, done online"). So the
binding self-service blocker is B3/B4 (passive Shard-C) + execution governance,
NOT Art. 54. Residual risk shifts from unauthorised-practice to FALSE-COMPLETENESS
(user believes templates = a finished plan). S12's pre-filled 2705-SD is
notaire-fronted (handed to the notaire) = lower Art. 54 risk than a consumer-
facing form.

LEGAL — working assumptions, NOT confirmed (2-model tripwire agreed; needs
French notarial + payments counsel):
- Stripe-Connect client->notaire payment is likely-compliant on Art. 16 Decret
  78-262 AND DSP2 ONLY IF: notaire = merchant of record, RA EUR0 commission, RA
  never holds funds (technical-service-provider exemption, Art. L.521-3 I 10 CMF).
- The "supplement reverse au notaire / RA ne percoit rien" wording on /coffres is
  the Art. 16 risk surface — keep RA out of the notaire fee path entirely.

COUNSEL MEMO (commission one, covering): (a) Art. 54 boundary for self-service
onboarding copy; (b) Stripe-Connect Art. 16 + DSP2 confirmation; (c) whether RA
inherits any notaire AML obligation; (d) Code conso 14-day withdrawal vs vault
irrevocability. PLUS resolve B3/B4 passive vs in-person Shard-C custody (already
counsel-gated) — passive custody is the hinge that unlocks self-service.

OPEN PRODUCT GAP (council blind-spot, build before launch): the BENEFICIARY /
heir journey at death — vault discovery, engaging the notaire, and substitute-
notaire routing if the referent is retired/deceased/uncooperative. "Execution
certainty at death" is the real product and is currently unspecified.

Self-service code stays feature-flagged OFF until the memo clears -> that flip
IS the two-funnel launch state.

PIPELINE MODEL: one intake spine, two front doors.
- Front door A (PILOT) = notaire invites client from dashboard (S10), bilan-
  prescribed dossier.
- Front door B (LAUNCH, gated) = self sign-up.
- Shared spine = S7 wizard (account/KYC -> upload -> beneficiaries -> permissions).
- Anchor = Shard C: IN-PERSON for pilot (S9 ceremony, settled) / PASSIVE for
  self-serve (B3/B4, gated). Bridge = self-serve end-prompt -> notaire bilan,
  which re-enters front door A.

ROADMAP RE-WEIGHT (execution governance > advanced crypto):
- NEW session — Shard-C recovery / notaire substitution (notaire retired /
  deceased / etude closed-or-merged / refuses): highest-leverage gap, schedule
  BEFORE S16/S18. Single-notaire custody is the pipeline's real failure point.
- EXPAND S17 into the full beneficiary-at-death journey (vault discovery,
  notaire engagement, substitution).
- PULL FORWARD S21 (Notaire Pro) — notaire is the primary customer.
- DEFER S14/S15/S16/S18 (Arweave / L2 / ERC-4337 / ZK) to post-pilot.
- COMPLIANCE REVIEW of built sessions: S6 (Connect fee config: notaire =
  merchant of record, RA 0 application-fee), S19/S20 (keep notaire fees OUT of
  RA's flow), S12 (2705-SD notaire-fronted).

LOCKED COPY RULE (all apps/www + apps/app): never imply RA drafts wills, gives
legal advice, or replaces the notaire's bilan. Templates = organisation only.
Last session (24) built — per-event Solana emission:
  SolanaEvent model (migration 0020). OneToOneField to AuditLog.
  POST /anchor-event on chain sidecar — Solana memo tx per event.
  anchorEvent() in services/chain/src/solana.ts.
  emit_solana_event() in api/core/services/solana_events.py.
  AuditLog post_save signal → per-event emission (api/core/signals.py).
  Emission failure swallowed — vault operations unaffected.
  Keypair cached at module load (fixes code review finding #7).
  Mock mode: MOCK-EVENT-{uuid} when CHAIN_SIDECAR_URL absent.
  Devnet wallet: GwKctJhY7eR8Qx3tLtkz8Ukk3Kny2KMs5TcVqvy6BPk (2.19 SOL pre-funded).
  20 new tests (377 total). Existing test_sidecar_response_mapped updated to
    account for per-event calls alongside the batch /anchor call.
Last session (23) built — AuditLog HMAC chain:
  AuditLog.chain_hash CharField(max_length=64) — migration 0019.
  HMAC-SHA256 per-vault chain. Genesis = "0" * 64.
  assign_chain_hash() called in AuditLog.save() before first persist.
  verify_audit_chain(vault) → tampering detection.
  backfill_audit_chain management command.
  AUDIT_CHAIN_HMAC_KEY setting. Dev fallback logs a warning.
  AuditLog.created_at changed from auto_now_add=True to
    default=timezone.now so timestamp is available when chain_hash
    is computed before SQL INSERT.
  27 new tests (357 total).
  Foundation for Session 24 per-event Solana emission.
Last session (13 routing) built — request-level jurisdiction routing:
  get_request_jurisdiction(request) — resolves active jurisdiction from
    notaire relationship. Notaire role → NotairePartner.jurisdiction.
    Family/MJPM role → vault.notaire.jurisdiction (most recent active vault).
    Fallback → fr. Never raises.
  get_notaire_jurisdiction(notaire) — safe with None, uses
    is_jurisdiction_active() not feature gate.
  JurisdictionMiddleware in api/core/middleware.py — sets
    request.jurisdiction on every request. Annotation only, no enforcement.
    Positioned after AuthenticationMiddleware in settings.py.
  20 new tests (330 total).
Last session (22b) built — features_active + asset_jurisdictions:
  features_active field on JurisdictionConfig (independent of active).
  Vault.asset_jurisdictions (JSONField) — declared foreign asset jurisdictions,
  validated against is_jurisdiction_feature_active(). Senegal (sn) seeded
  with features_active=True. Ivory Coast (ci) seeded with features_active=False
  (EU AML high-risk June 2025). lu and be-fr notes updated with 2021 Article 913
  warning. 4 new utility functions. Migration 0018. 25 new tests (310 total).
Last session (22) built — jurisdiction-gated refactor:
  JurisdictionConfig model seeded with fr (active) + 8 inactive jurisdictions
  (lu, be-fr, be-nl, ca-qc, es, sg, ae-difc, gb). Jurisdiction field added
  to Vault, NotairePartner, RecoveryCase, ClientInvite, AuditAnchor (default "fr").
  is_jurisdiction_active() utility in api/core/utils/jurisdiction.py.
  France-specific integrations gated: INSEE, La Poste LReL, FCDDV.
  NotairePartner docstring updated for multi-jurisdiction context.
  Admin: JurisdictionConfig with list_editable active — activate via admin panel,
  no deploy needed. France behaviour unchanged throughout.
Sessions 20-21 built — dual-chain audit anchoring:
  Session 20 (Solana):
    AuditAnchor model + AuditLog.anchor FK
      (migration 0015_session20_audit_anchor_solana).
    core/services/anchor.py — SHA-256 binary Merkle root
      (mirrored in services/chain/src/merkle.ts) +
      anchor_batch() (Solana via sidecar / mock).
    Chain sidecar POST /anchor (Solana memo via
      @solana/web3.js; mock when no SOLANA keypair).
    manage.py anchor_audit_logs [--dry-run].
  Session 21 (L2 / Base):
    Foundry contract contracts/audit-anchor/AuditAnchor.sol
      (anchorBatch / getRecord / verifyBatch; authority-gated).
    AuditAnchor extended with l2_tx_hash, l2_contract_address,
      l2_chain, l2_sequence_number, l2_anchored_at
      (migration 0016_session21_l2_audit_anchor).
    Chain sidecar POST /anchor-l2 (ethers + AuditAnchor
      contract; mock when L2 env vars unset).
    anchor_batch_l2(), anchor_batch_l2_record(),
      anchor_batch_both() (partial-failure tolerant).
    anchor_audit_logs --chain solana|l2|both.
  Deployed to local anvil (smoke); real /anchor-l2 tx and
    on-chain verifyBatch confirmed. Same Merkle root on both
    chains for the same batch.

## Session roadmap

Session 20 — Solana/Anchor audit log — COMPLETE
Session 21 — Solidity/Base AuditAnchor contract — COMPLETE
Session 22 — Jurisdiction-gated refactor — COMPLETE
Session 23 — AuditLog HMAC chain — COMPLETE
Session 24 — Solana per-event emission — COMPLETE

No further build sessions scheduled.
Build complete for pilot launch. Remaining work is
non-build — see "Pending legal hard stops" and
operational items (Solana keypair funding, Base Sepolia
deployment, eIDAS qualified timestamp partner).

## L2 Chain Decision

Chosen: Base (mainnet), with Base Sepolia for dev/test.
  - Why: Base reached Stage 1 decentralization (permissionless
    fault proofs + Security Council, 2025) with the 2026 "Azul"
    upgrade pushing toward Stage 2. Base settles to and posts
    data availability on Ethereum L1, so 20-year verifiability
    rests on Ethereum's permanence, not Base's brand. Backed by
    Coinbase (regulated, MiCA-registered) — strongest
    institutional-longevity story for a French legaltech product.
    Per-tx cost is fractions of a cent; full EVM/Solidity/Foundry
    support; Base Sepolia is a first-class testnet.
  - Ruled out — Optimism: technically equivalent, but as of 2026
    Base is migrating off the OP Stack to its own unified stack;
    aligning with OP would couple us to a relationship the
    dominant partner is unwinding. Superchain governance is
    irrelevant to a write-once-read-forever anchor.
  - Ruled out — Arbitrum: viable, but no institutional/distribution
    edge over Base and weaker recognition with French notaires.
  - Ruled out — Polygon: PoS chain, not an Ethereum-settled rollup
    in the same trust model; weaker L1-inherited permanence for a
    20-year legal-evidence requirement.
  - Caveats / reconsideration triggers: (1) Legal weight comes
    from Ethereum L1 + an eIDAS-qualified timestamp on the SAME
    Merkle root — anchor on-chain AND obtain a qualified
    horodatage; do not rely on the L2 alone. (2) Re-evaluate if
    Base launches a native token that changes fee/governance, if
    Coinbase deprioritizes Base, or if the stack migration
    degrades L1 DA guarantees. (3) For redundancy the same 32-byte
    root can be cheaply re-anchored to Ethereum L1 directly
    (~yearly) given the low frequency.
  Base Sepolia: RPC https://sepolia.base.org, chain ID 84532,
    explorer https://sepolia.basescan.org. Mainnet later: chain
    ID 8453, RPC https://mainnet.base.org, BaseScan basescan.org.

## Key product decisions (locked)

Jurisdiction-gated architecture: JurisdictionConfig model seeded with fr
  (active), lu, be-fr, be-nl, ca-qc, es, sg, ae-difc, gb, sn, ci (11 total,
  all inactive except fr). Activate via admin panel — no deploy needed.
  France behaviour unchanged. is_jurisdiction_active() is the gate for full
  market launch. is_jurisdiction_feature_active() is independent gate for
  cross-border features (asset detection, document checklists, recovery framing).
  Expansion plan:
    Phase 1 (locked): France only
    Phase 2 (planned): lu, be-fr, ca-qc — civil law notaire model
    Phase 3 (optioned): es (civil law) or sg/ae-difc/gb (common law pitch)
    Phase 2 Francophone Africa: sn after France evidence base established
  No schema migration needed to activate any seeded jurisdiction.

Recovery fee applies to full declared global estate value under professio juris,
  not French assets only. The notaire declares total global estate value including
  foreign assets (Luxembourg apartment, Senegalese bank account, crypto).
  RecoveryFee.estate_value covers all of it. RA vault stores coordination
  documents (acte de notoriété, foreign property deeds, correspondent notaire
  correspondence) for use by heirs and local correspondent notaires at death.
  LEGAL FLAGS (require avocat confirmation before Luxembourg/Belgium feature launch):
  (1) 2021 Article 913 amendment confirmed by Cour d'appel de Versailles November
  2025: professio juris does not prevent compensatory levy claims on French-sited
  assets by children with EU connection. Flag in document checklist for vaults
  with lu or be-fr in asset_jurisdictions.
  (2) Bank inheritance fees capped at 1% (€857 max) since November 2025
  (Law 2025-415). Fees eliminated when heirs present acte de notoriété — RA
  vault accelerates this. Note in product messaging.
  (3) Ivory Coast EU AML high-risk June 2025: ci features_active=False by policy.
  Do not enable without legal sign-off.

Pricing model: one-time creation fee (€179 Solo /
  €299 À deux / €349 Proche) + optional annual
  Maintenance du coffre €69/year. No all-in
  subscription model. Decision from pricing council
  June 2026, recorded in PRODUCT.md.

Active-at-death policy: A vault created under the
  one-time model remains eligible for recovery and
  recovery fee collection regardless of maintenance
  subscription status, for the lifetime of
  RestAssured. See PRODUCT.md for full policy and
  engineering constraints.

Recovery fee: 1.5% of estate value, €300 floor,
  €5k cap. Paid from estate at death. Sole unlock
  for shard C release: RecoveryFee.paid = True.
  Never gated on subscription or maintenance status.

Plénitude: €100 one-time add-on, 100% to notaire,
  RA takes nothing. Stripe Connect transfer deferred
  pending CSN déontologie clearance (French avocat).
  Mandatory for Proche vault. Plénitude line item
  is built in checkout — Connect payout is TODO.

Concierge: €149 one-time. La Poste LReL subscription
  cancellation letters at death. NOT bank chasing.

Canal model: Solo / À deux / Proche (consumer).
  MJPM: €25/org/month + €2.50/ward/month (B2B).

Maintenance du coffre: €69/year. Consumer copy never
  says "Veille Testamentaire". Monthly heartbeat,
  NOT continuous monitoring.

## Stripe webhook routing (critical — do not break)

StripeWebhookView routes checkout.session.completed
by metadata key. All future checkout sessions must
follow this routing contract:
  recovery_case_id present → recovery fee payment
  vault_type present, no recovery_case_id → vault
    purchase (creates Vault + VaultOwnership)
  subscription_type=maintenance → MaintenanceSubscription
NEVER include recovery_case_id in vault or
maintenance checkout metadata.

## Pending legal hard stops (pre-production blocking)

1. Recovery fee classification — mandataires en
   successions scope, AMF/ACPR overlap, TVA treatment
   of 1.5% fee. French avocat required before first
   recovery case goes live.
2. Plénitude / CSN déontologie — notaire referral
   fee structure must be cleared before Stripe Connect
   transfer is built or notaire channel goes live.
   Specific questions for notarial deontology specialist:
   (a) Is the €100 Plénitude Stripe Connect payment
   permissible under CSN 2024 RPN, or is it a
   prohibited avantage pécuniaire / apport d'affaires?
   (b) What disclosure language is required for heirs
   regarding RA's 1.5% recovery fee?
   (c) Does a free notaire dashboard constitute an
   in-kind advantage creating independent obligations?
3. Active-at-death policy — avocat confirmation
   required before production. Internal policy
   written in PRODUCT.md, needs legal sign-off.
4. TVA classification of 1.5% recovery fee — likely
   20% standard rate but requires tax counsel
   confirmation before first recovery case.
5. ACPR/DSP2 scope — confirm asset-discovery activities
   (coordinating bank/insurer contact) do not require
   PISP/AISP licensing. Keep RA at mandat administratif
   level acting under notaire authority.

## Pending operational items (pre-launch)

Set AUDIT_CHAIN_HMAC_KEY in production env before pilot launch.
  Generate with: python -c "import secrets; print(secrets.token_hex(32))"
  Rotating the key later requires running:
    python manage.py backfill_audit_chain --verify-after
  on all vaults to recompute chain_hash values with the new key.

Post-pilot trust-proof (www homepage). Conclusion of a
  competitor sweep (Harvey, Wayflyer, Ebury): their
  "impressive" elements are all EARNED social proof or
  multi-product patterns we can't honestly replicate
  pre-launch. Do NOT fabricate any of these — add only
  when the real data exists:
  - Logo strip / marquee — once real notaire-partner or
    press logos exist. (One logo in a scroller reads as
    insecurity; keep the static Trust row until then.)
  - Testimonial carousel — once consented client quotes
    exist (Trustpilot-style).
  - Named case study/ies — once a real succession story
    can be told with consent.
  - Formal cert badges (SOC2/ISO) — only after the
    Session-24 security audit. RGPD / hébergé-en-France /
    zéro-accès are honest CLAIMS and already in Trust;
    keep trust copy factual, not benefit-marketed.
  Already done well, do not "improve" by copying them:
  the warm-human + product-UI pairing (couple-notaire
  photo + Sophie & Bruno vault card in the "Pour vous
  deux" section) — it shows the real notaire moment, our
  moat, and beats their anonymous stock. The notaire is
  our human-partner / social-proof / moat in one; lean
  there, not on generic stock photography.

## Key product decisions (locked — notaire channel)

Notaire dashboard: free during pilot phase.
Paid professional subscription introduced once
succession workflow ROI is demonstrable from
real succession data. No pricing shown on www
during pilot. Two separate commercial
relationships: notaire pays for workflow tool,
estate pays for recovery service.

## Audit chain hardening (Group A fixes — post-ultra remediation pass 1)

Audit chain hardening (A1–A5) and sidecar auth hardening (B4) committed to
branch session/13-death-trigger:

A1 (_hmac_key fail-closed):
  _hmac_key() raises ImproperlyConfigured in production (not in test env)
  when AUDIT_CHAIN_HMAC_KEY is unset. Fails closed — no fallback to a
  publicly-known key in production. _in_test = "test" in sys.argv or
  "pytest" in sys.modules guards the dev fallback for the test suite.

A2 (AuditLogQuerySet append-only guard):
  New AuditLogQuerySet with custom update() and delete() overrides.
  update() allows only anchor, anchor_id, and chain_hash fields.
  All other fields raise ValueError("AuditLog entries are append-only.").
  delete() raises ValueError. Instance-level save()/delete() guards unchanged.
  Wired via objects = AuditLogQuerySet.as_manager() on AuditLog.

A3 (constant-time compare):
  verify_audit_chain() uses hmac.compare_digest() instead of plain !=.
  Prevents HMAC byte-position timing oracle.

A4 (mid-chain gap detection):
  verify_audit_chain() now returns valid=False when an entry has an empty
  chain_hash AFTER the chain has advanced past GENESIS (i.e. mid-chain entry
  with blank hash = possible deletion). At-start empty entries (prev=GENESIS)
  are still skipped as unbackfilled legacy.

A5 (write/verify ordering alignment):
  assign_chain_hash() now uses order_by("created_at", "id").last() —
  identical ordering to verify_audit_chain(). Eliminates microsecond-collision
  false tamper alarms when two entries share the same created_at.

B4 (sidecar auth fail-closed + timingSafeEqual):
  When SIDECAR_AUTH_TOKEN is unset in production (NODE_ENV=production),
  all non-health requests return 401 immediately (fail-closed).
  Dev mode (NODE_ENV != production, no token): skips auth with a warning.
  Token comparison uses crypto.timingSafeEqual (constant-time).
  /health remains exempt in all modes.

Tests: 411 total (8 new). 0 regressions.

## Key technical facts

Ultra remediation pass 2 (#2/#3/#7/#8/#13, Session 25 follow-up):
  Merkle v2 (fix #3): leaf 0x00 prefix, node 0x01 prefix, domain-separated.
    Roots computed before this change are v1 and will not verify against v2.
    All anchors after this commit use v2. Cross-language byte-identical roots
    verified (Python compute_merkle_root ≡ TS computeMerkleRoot for the 3
    Session-20 vectors: E1 b4c01e3f…cd8676, E2 e93af38e…d83f77,
    E3 f4e6e356…92ab8c). MERKLE_VERSION="v2" in anchor.py and exported from
    merkle.ts.
  anchor_batch_both() / anchor_batch() / anchor_batch_l2_record() now verify
    the sidecar-returned root matches the local computation (_verify_root)
    before storing (#8). A divergent leg is treated as failed (never stored);
    the locally computed root is always what is persisted as
    AuditAnchor.merkle_root.
  AuditAnchor.sol rejects zero-address authority in the constructor (#7) —
    "AuditAnchor: authority cannot be zero address". Prevents a misconfigured
    deploy permanently bricking the immutable contract.
  Deploy.s.sol fails hard on missing L2_PRIVATE_KEY (vm.envUint, no Anvil-key
    fallback) and guards block.chainid ∈ {31337, 84532, 8453} (#2). Prevents
    deploying the immutable contract under the world-known Anvil key.
  ClosureLettersView passes actor=request.user into dispatch_lrel; the
    CLOSURE_LETTER_DISPATCHED AuditLog (created in services/laposte.py) now
    records WHO authorized the registered-mail dispatch (#13). SCOPE NOTE:
    the council-chosen scope was actor-accountability only — owner access is
    unchanged. The "restrict to assigned notaire" half of finding #13 was NOT
    implemented: it conflicts with get_owned_vault (notaire ≠ owner) and the
    death-trigger flow is awaiting counsel. Revisit alongside B3 death-gate work.

Request jurisdiction routing: get_request_jurisdiction(request) in
  api/core/utils/jurisdiction.py — resolves active jurisdiction from notaire
  relationship, not IP or asset location.
  Resolution order:
    notaire role → NotairePartner.jurisdiction (active gate applied)
    family_user / mjpm_practitioner → vault.notaire.jurisdiction (most recent
      active vault, active gate applied)
    fallback → fr
  get_notaire_jurisdiction(notaire) — returns active jurisdiction for a
    NotairePartner, "fr" if inactive or None. Uses is_jurisdiction_active()
    not is_jurisdiction_feature_active().
  JurisdictionMiddleware in api/core/middleware.py — sets request.jurisdiction
    on every request. Annotation only, no enforcement. Positioned after
    AuthenticationMiddleware in settings.py MIDDLEWARE list.
  Deferred: Signal 2 (user domicile — no domicile field on UserProfile yet).
    Signal 3 (asset location — not a routing signal, see asset_jurisdictions).

Jurisdiction gate: is_jurisdiction_active(code) in
  api/core/utils/jurisdiction.py. is_jurisdiction_active("fr") always True.
  All other jurisdictions gated by JurisdictionConfig.active field (DB source
  of truth; ACTIVE_JURISDICTIONS env var is test-only override).
  France-specific integrations gated: INSEE ingestion (ingest_insee_deaths
  management command), La Poste LReL (dispatch_lrel in services/laposte.py),
  FCDDV fields (fcddv_reference on Vault, fcddv_registered on NotairePartner).
  NotairePartner model note: partner_role_label varies by jurisdiction —
  "notaire" (fr/lu/be-fr/ca-qc), "notaris" (be-nl), "notario" (es),
  "solicitor" (sg/ae-difc/gb). Model name stays NotairePartner (French origin).

features_active field on JurisdictionConfig — independent of active. True for
  fr, lu, be-fr, sn. False for ci (EU AML high-risk June 2025 — do not
  activate without legal sign-off), ca-qc, es, sg, ae-difc, gb, be-nl.
  is_jurisdiction_feature_active(code) in api/core/utils/jurisdiction.py.
  get_feature_active_jurisdictions() — list of codes with features_active=True.
  has_cross_border_assets(vault) — True if vault has asset_jurisdictions beyond
  primary jurisdiction.
  get_vault_cross_border_jurisdictions(vault) — list of feature-active foreign
  asset jurisdictions for a vault.
  Vault.asset_jurisdictions (JSONField) — declared by notaire at vault creation.
  Validated against is_jurisdiction_feature_active(). Does not affect routing
  — routing follows notaire jurisdiction.
  NOTE: Spec called for ArrayField; JSONField used instead — the SQLite test
  runner (settings.py TEST override) is incompatible with Postgres ArrayField.
  Semantically identical for a list of short strings. Migrate to ArrayField
  if Postgres GIN index lookups are needed and test runner moves to Postgres.
  11 JurisdictionConfig rows total: fr(active), lu, be-fr, be-nl, ca-qc, es,
  sg, ae-difc, gb, sn, ci (all inactive).

Death trigger state machine: LIVE → HALF_TRIGGERED
  (À deux only) → FULLY_TRIGGERED → CLOSED.
  Solo/Proche skip HALF_TRIGGERED.

Shard model: Fragment A = user device, Fragment B =
  RestAssured server, Fragment C = notaire.
  Two of three needed to decrypt. Heir never holds
  a fragment. can_release_shard_c() in
  api/core/services/recovery.py.

Arweave wallet: services/chain/arweave-wallet.json
  (gitignored). Fund at turbo.ar.io before vault
  creation goes live (~$20).

Concierge letters: La Poste LReL (not LRE).
  Mock mode when LA_POSTE_API_KEY not set.

INSEE ingestion: python manage.py ingest_insee_deaths
  Audit-flag only. Zero auto-trigger path.

Audit anchoring (Sessions 20-21):
  Chosen L2: Base (Base Sepolia for testnet). Solana is the
    second chain for dual-chain redundancy.
  Contract: contracts/audit-anchor/ (Foundry). AuditAnchor.sol —
    anchorBatch(bytes32 merkleRoot, uint32 batchSize),
    getRecord(seq), verifyBatch(seq, root); authority-gated,
    append-only records. authority MUST equal the wallet that
    calls anchorBatch (Deploy.s.sol uses vm.addr(pk), NOT
    msg.sender — else NotAuthority).
  ABI path: contracts/audit-anchor/out/AuditAnchor.sol/AuditAnchor.json
  Local smoke deploy (anvil): contract
    0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512 — local only,
    redeploy per environment. Base Sepolia deploy is TODO.
  Merkle root: SHA-256 binary tree, duplicate-last on odd levels, v2
    domain separation (leaf 0x00 prefix, node 0x01 prefix — fix #3).
    Leaf = SHA-256(0x00 || utf8(id|action|timestamp|user_id|vault_id|
    stable_json(metadata))). Parent = SHA-256(0x01 || left || right).
    Implemented identically in api/core/services/anchor.py
    (compute_merkle_root, MERKLE_VERSION="v2") and
    services/chain/src/merkle.ts (MERKLE_VERSION export) — change BOTH or
    roots diverge. Locked v2 test vector (1 entry {id:test-1,VAULT_CREATED,
    2026-06-19T00:00:00Z,nulls,{}}):
    b4c01e3fb2cbc5acd4711325369a370401c98c11c998121f1fb7064e90cd8676
    (v1 root 02eba0b3...314407 is superseded and will NOT verify against v2.)
  Dual-chain: manage.py anchor_audit_logs --chain solana|l2|both.
    Partial anchoring — one chain failing does NOT block the other;
    anchor_chain is downgraded both→solana/l2. anchor_batch_both
    raises only if BOTH chains fail.
  Env vars (read at call time, never module load):
    Django: CHAIN_SIDECAR_URL (unset → mock, Django computes root).
    Sidecar Solana: SOLANA_RPC_URL + SOLANA_SECRET_KEY (+ optional
      SOLANA_CLUSTER); mock otherwise.
    Sidecar L2 (generic aliases the sidecar uses): L2_RPC_URL,
      L2_CONTRACT_ADDRESS, L2_PRIVATE_KEY (+ optional L2_CHAIN);
      mock when L2_RPC_URL or L2_CONTRACT_ADDRESS unset.
    services/chain/.env is gitignored — holds the Arweave JWK and
      L2 config; never commit it.
  Foundry: ~/.foundry/bin (forge/cast/anvil v1.7.1). forge-std in
    contracts/audit-anchor/lib/ (gitignored — run forge install).
  Note: contracts/ is a new top-level dir (outside the original
    CLAUDE.md folder map) — added with approval for Session 21.

AuditLog.chain_hash (Session 23) — HMAC-SHA256 chain per vault. Each entry
  stores HMAC(key=AUDIT_CHAIN_HMAC_KEY, msg=prev_chain_hash +
  canonical_entry_string). Genesis prev_hash = "0" * 64. Assigned automatically
  in AuditLog.save(). verify_audit_chain(vault) detects tampering.
  backfill_audit_chain management command for legacy entries.
  AUDIT_CHAIN_HMAC_KEY must be set in production; dev fallback logs a warning.
  Rotating the key requires full backfill — invalidates all existing chain_hash.
  chain_hash is the event_hash in per-event Solana emission (Session 24).
  canonical_entry_string: id|vault_id|action|actor_id|timestamp|stable_json(metadata)
    Same field order as Merkle leaf in anchor.py, extended with vault_id + actor_id.
  AuditLog.created_at: changed from auto_now_add=True to default=timezone.now
    so the timestamp is available at chain_hash computation time (before INSERT).

SolanaEvent model (Session 24) — one row per AuditLog entry. Created by
  post_save signal via emit_solana_event() in core/services/solana_events.py.
  Payload: vault_id_hash (SHA-256 of vault UUID, not raw UUID), action,
  chain_hash (from Session 23 HMAC chain), sequence_number (1-indexed position
  in vault AuditLog chain), timestamp (Unix seconds of created_at).
  Mock mode: CHAIN_SIDECAR_URL unset → signature is MOCK-EVENT-{uuid}, mock=True.
  Real mode: sidecar POST /anchor-event → Solana devnet memo tx.
  Emission failure is always swallowed — vault operations succeed regardless of
  Solana availability.
  Chain sidecar: anchorEvent() in services/chain/src/solana.ts.
  Keypair cached at module load (fixes code review finding #7 — solanaMode()
  previously parsed JSON secret on every call).
  Devnet wallet: GwKctJhY7eR8Qx3tLtkz8Ukk3Kny2KMs5TcVqvy6BPk (2.19 SOL pre-funded).
  Signal registration: core/signals.py imported in CoreConfig.ready().
  INSTALLED_APPS changed from "core" to "core.apps.CoreConfig" (settings.py).
  Solana two-path summary after Session 24:
    POST /anchor-event — per-event, real-time. Called from Django post_save.
    POST /anchor — batch Merkle root, periodic. Unchanged by Session 24.

Code review fixes (post-Session 21 /code-review ultra, 2026-06-19):
  5 of 15 findings fixed; 10 triaged to later sessions.
  Fix 1: Sidecar auth — X-Internal-Auth header on all non-health routes.
    SIDECAR_AUTH_TOKEN in services/chain/.env (unset = dev mode, no enforcement).
    CHAIN_SIDECAR_AUTH_TOKEN in Django settings. Header sent by anchor.py and
    arweave.py when the env var is non-empty.
  Fix 2: _solana_result() — "merkle_root" key validated inside try/except;
    absent key raises AnchorError, not uncaught KeyError.
  Fix 3: _l2_response() — same validation for /anchor-l2 response.
  Fix 4: l2.ts — tx.wait(1) returning null (reorg) now throws instead of
    recording the dropped tx hash as a confirmed anchor.
  Fix 5: l2.ts — sequence number parsed from AuditAnchored event log in the
    receipt, not from contract.sequenceNumber() (which races under concurrency).
  Remaining 10 findings: #6-#11 to fix pre-Base-Sepolia deploy; #12-#15
    lower severity, triaged to Session 22 backlog.

ClientInvite: token = secrets.token_urlsafe(48),
  expires 30 days, unique per (notaire, email).
  Accept endpoint is public (token IS the credential).
  Password reset flow required for new users to set
  their password after invite acceptance.

Dev environment ports (pinned):
  apps/www  → localhost:3000 (next dev --turbopack)
  apps/app  → localhost:3001 (next dev --turbopack --port 3001,
    set in apps/app/package.json)
  Django    → localhost:8000 (manage.py runserver 8000)
  Start all: pnpm dev from monorepo root + separate
    Django runserver.

apps/app API proxy: next.config.ts has rewrites +
  skipTrailingSlashRedirect: true to forward /api/*
  to http://localhost:8000/api/*. Django setting
  APPEND_SLASH = False to avoid POST redirect errors.
  apps/app/src/middleware.ts returns NextResponse.next()
  for /api/ paths — bypasses next-intl middleware so
  rewrites are reached.

Login serializer: CustomTokenObtainPairSerializer
  overrides __init__ to make 'username' optional and
  accepts 'email' field — maps email → username in
  validate(). Frontend sends email, not username.

apps/www uses src/proxy.ts (not src/middleware.ts) for
  next-intl locale routing. Do not create middleware.ts
  in apps/www — it conflicts.

Dashboard at /dashboard redirects to /coffre/nouveau
  when user has no vault (button CTA). Full wizard
  lives at apps/app/src/app/[locale]/coffre/nouveau/.

Dev superuser: admin@restassured.fr / ra-admin-2026
  (local only — never commit credentials).

## End-of-session update instructions

At the end of every session, Claude Code must update
this file before the final commit:
1. Bump "Current state" — tests count, head migration,
   last session description.
2. Advance "Session roadmap" — mark completed, update
   NEXT pointer.
3. Add any new locked decisions to "Key product
   decisions."
4. Add any new legal hard stops.
5. Add any new technical facts future sessions need.
Do not remove existing content unless superseded.
