# RestAssured — GDPR Gap Register

> Working compliance tracker. Not legal advice — blocking items require qualified French
> data-protection counsel before pilot. Produced via the `gdpr` skill audit (June 2026).

Status legend: ✅ Fixed · 🟠 Deferred to named session · ⚖️ Needs counsel · 🔵 Ops task

| # | Gap | Article | Severity | Status | Owner / fix |
|---|-----|---------|----------|--------|-------------|
| 1 | Vault creation lawful basis = contract | 6(1)(b) | — | ✅ | Correct as-is |
| 2 | Heartbeat verification basis = contract; ensure no Art. 9 inference | 6(1)(b), 9 | Non-blocking | 🟠 S? | Confirm Heartbeat infers no health data |
| 3 | Notaire role: processor (pre-trigger) vs independent controller (post-transmission) undetermined | 26, 28 | **Blocking** | ⚖️ | Determine role; add Art. 26 joint-controller terms or controller handover. Sessions 10/12 |
| 4 | Arweave under a **consent** basis is unworkable (immutable + withdrawable consent conflict) | 6(1)(a), 7(3), 17 | **Blocking before S14** | 🟠 S14 / ⚖️ | Ciphertext-only + crypto-shredding + basis 6(1)(b). Privacy policy already states "ciphertext only, no cleartext PII" — back it with a DPIA |
| 5 | MatchID death detection mis-based on vital interests | 6(1)(d)→(b); Recital 27; Loi I&L Art. 85 | **Blocking before S11** | 🟠 S11 / ⚖️ | Re-base on contract for the living subscriber; cite French post-mortem provisions |
| 6 | **Shamir 2-of-3 breaks naïve crypto-shredding** — destroying only RA's shard leaves 2 shares = key recoverable | 17 | **Blocking** (erasure claim) | ⚖️ + S9 | Erasure must drop below threshold (destroy ≥2 shares) or destroy ciphertext store. Maintain auditable key-destruction records (EDPB 02/2025). Implement in S9 key ceremony |
| 7 | Data minimisation on Beneficiary/heir model — collect name + 1 channel only | 5(1)(c) | Non-blocking | 🟠 S8 | Data-map Beneficiary model; justify each field |
| 8 | Arweave = Chapter V transfer with no SCC counterparty | 44–49 | **Blocking before S14** | 🟠 S14 / ⚖️ | Defensible only if node operators hold ciphertext, never key shares (anonymous to them). DPIA + counsel |
| 9 | Privacy policy: automated-decision-making (death trigger → release) not disclosed | 13(2)(f), 22 | **Blocking** | ✅ | Added §9 "Décisions automatisées" with the notaire human-in-loop safeguard |
| 10 | Privacy policy: no statutory/contractual-requirement note | 13(2)(e) | Non-blocking | 🔵 | Trivial — add one line to §2 |
| 11 | DPO contact mailbox inconsistent (privacy@ vs dpo@) | 12 | Non-blocking | ✅ | Standardised on `dpo@restassured.fr` across policy + Art. 14 notice |
| 12 | Backblaze location mismatch (policy said USA/EU; DPA says EU) | 13(1)(f) | Non-blocking | ✅ | Policy now "EU Central (Amsterdam) — DPA Art. 28", aligned with DPA |
| 13 | DPA: DPIA-assistance clause missing | 28(3)(f), 35–36 | Non-blocking | ✅ | Added clause 9 + RoPA note |
| 14 | Art. 14 notice: recipients, specific legitimate interest, restriction right | 14(1)(e), 14(2)(b), 18 | Non-blocking | ✅ | All three added |
| 15 | CGU: no privacy-policy cross-link | 13(1)(c),(e) | Non-blocking | ✅ | Added link in Art. 6 |
| 16 | DPO appointment | 37 | Non-blocking at pilot | 🔵 | Not legally mandatory at pilot scale (zero-knowledge = no cleartext Art. 9). Strongly recommended; designate before scaling. Make `dpo@` operational |
| 17 | `dpo@` / consumer-mediator mailboxes not yet operational | 12; L612-1 conso | **Blocking** (pilot) | 🔵 | Stand up the mailbox + designate a consumer mediator before go-live |

## Blocking items summary (must clear before pilot)
- **#3** notaire controller role (counsel)
- **#6** Shamir threshold-aware erasure semantics (counsel + Session 9)
- **#9** automated-decision disclosure — ✅ done
- **#17** operational DPO mailbox + named consumer mediator (ops)

## Blocking before their named session
- **#4, #8** Arweave basis + Chapter V transfers → Session 14 (DPIA required)
- **#5** MatchID basis → Session 11
