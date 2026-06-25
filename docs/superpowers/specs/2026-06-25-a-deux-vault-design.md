# À deux vault — design spec

**Date:** 2026-06-25
**Status:** Draft v2 — revised after a gpt-5.2 adversarial pass (envelope encryption, global invisibility, DDV modeling). Awaiting genuine 5-model council pass. Legal foundation verified by web search; notaire sign-off still required.
**Scope:** How the "À deux" (couples) vault works: one shared vault, two private dashboards, one notaire.

---

## 1. Decision in one line

**À deux = one shared `Vault`, owned by two people, where the joint estate is shared but each
partner's will and heir designations are private — including invisible — to the other.** Each
partner gets their own dashboard view. One notaire. One key ceremony. One subscription.

This *keeps* the existing single-vault data model. It does **not** split into two vaults.

## 2. Why (legal foundation)

Two distinct legal facts, verified 2026-06-25:

1. **A couple cannot share one *will*.** Art. 968 Code civil prohibits the *testament conjonctif* —
   two people making a will in the same instrument, including by mutual/reciprocal disposition.
   Violation = nullity (Art. 1001). A single merged will-instrument would be void.
2. **A spouse's will is confidential from the other spouse — by default and by law.** During the
   testator's lifetime, only the testator may access their will; a spouse cannot even require the
   notaire to *confirm a will exists*. A will is revocable at any time with no duty to inform the
   spouse. The *testament mystique* exists to keep a will secret from everyone, partner included.

The resolution of these two facts:

- The **vault** is a shared encrypted *container* — a safe, not a legal instrument. Sharing it is fine.
- The **wills inside** stay **separate instruments, one per partner**, and **private to each partner**.

So "1 vault, 2 dashboards" is the legally correct shape, and the privacy partition is **mandated**,
not a preference. The earlier "two separate vaults" idea was a category error (conflating the
container with the instrument) and is rejected.

> ⚠️ A French notaire/avocat must confirm before build: (a) storage never co-mingles the two wills
> into one signed instrument; (b) reciprocal designations made in two *separate* private wills do
> not risk requalification as a disguised *testament conjonctif*; (c) *donation au dernier vivant*
> is the instrument surfaced for survivor protection.

## 3. What makes À deux ≠ two Solos

The shared container is the product. Shared across both owners:

- one `Vault` (joint patrimoine, property, insurance, identity docs)
- one notaire (holds Shard C for the vault)
- one Plénitude appointment (one in-person notarial validation covers both)
- one key ceremony / 2-of-3 key for the vault
- one price (€299 the pair vs €179×2)

Private to each owner (invisible to the other):

- their own will instrument
- their own beneficiary / heir designations and the conditions on them

## 4. The privacy partition (the core mechanic)

### 4.1 Document visibility

Add a `visibility` field to `Document`:

```
visibility = shared | private   # default: shared
```

- `shared` — visible to both owners (property, financial, assurance_vie, insurance, joint legal docs).
- `private` — visible only to `uploaded_by` while alive, and to the notaire post-mortem. The will and,
  by default, identity documents are `private`.

`uploaded_by` already exists on `Document` and identifies the owning partner for `private` docs.

### 4.2 Beneficiary / designation scoping

Add `designated_by` (owner FK) to `Beneficiary`. A beneficiary row and its
`ConditionalPermission` are private to the designating owner. The other partner cannot see whom
their spouse named.

### 4.3 Invisibility is a global property, not a dashboard rule

French law forbids even *confirming the existence* of the other's will. So a partner's private
items must be **absent from every surface the co-owner can observe** — not merely filtered from the
document list. Filtering `VaultSummary.counts` is necessary but nowhere near sufficient: a hidden
object still emits events, anchors, and invoices.

**Rule:** every read model, aggregate, log, export, webhook, email, metric, and on-chain anchor
visible to or derivable by the co-owner must be **viewer-scoped identically to the document list.**
A private item must change *nothing* the co-owner can see.

Side channels that exist in this codebase today and must be closed:

| Surface | Leak | Required behavior |
|---|---|---|
| `AuditLog` | "X uploaded/sealed a document" entry | private-item audit rows never surfaced to the co-owner; viewer-scoped |
| `Document.arweave_tx_id` (Arweave anchor, mig 0011) | on-chain tx linkable to the vault confirms a sealing | private wills not anchored under a co-owner-linkable identifier (see §4.5) |
| Solana event anchoring (mig 0020) | same as Arweave | same |
| Storage/size totals, Stripe line items | "+1 doc", overage, invoice line | aggregates exclude private items from the co-owner's view |
| Notifications / email / activity feed | "new will sealed in your vault" | no co-owner notification for the partner's private actions |

**Acceptance gate (test):** acting as co-owner A, capture every API response, count, total, audit
feed, and notification; have co-owner B add and seal a private will; re-capture. **No
co-owner-visible response may differ** — not a count, timestamp, etag, pagination total, or feed
entry. This diff test is a merge gate for the partition.

### 4.5 Cryptographic enforcement — privacy is enforced by keys, not by the API

A shared 2-of-3 vault key would make the co-owner a *privileged insider*: with vault access, only
API filtering stops them decrypting the partner's "private" will — and that fails on any ciphertext
leak (DB export, support dump, client cache, endpoint bug) or against a co-owner who is the adversary
(exactly the §2 legal scenario). Authorization is the wrong security model for a guarantee the law
treats as absolute.

Therefore privacy is enforced **cryptographically**, using only the project's existing audited
primitives (no new crypto invention — but new key-wrapping *behavior*):

- **Envelope encryption per document.** Each document has its own DEK. The DEK is wrapped to a
  recipient set:
  - `shared` docs → wrapped to **both owners + the notaire** key scheme.
  - `private` docs → wrapped to **owner + notaire only**; the co-owner is **excluded** and is
    cryptographically incapable of decrypting, even with full vault access or a raw DB dump.
- The 2-of-3 ceremony for vault-level recovery is unchanged; this is a per-document recipient policy
  layered on top, not a second ceremony.
- Post-mortem, the notaire's recipient capability is what releases a private will to the deceased's
  heirs (consistent with §5).

This supersedes the earlier "no new crypto" framing (see §8).

### 4.6 Two dashboards

Each dashboard renders: **shared zone** (joint patrimoine, the notaire, Plénitude status, shared
completeness) **+ the viewer's own private zone** (my will, my designations). The partner's private
zone does not appear in any form.

## 5. Trigger / transmission semantics

Independent transmission per death (confirmed direction). Each will takes effect at **its own**
testator's death — there is no legal "hold everything until the second death".

```
À deux:  LIVE → HALF_TRIGGERED → FULLY_TRIGGERED → CLOSED
```

- **1st death** — the deceased's private will + their designations release to **their** heirs.
  Shared docs remain; the survivor keeps the live vault. → `HALF_TRIGGERED` (meaning: one owner's
  transmission executed, survivor still active). This is a coherent meaning for the existing state.
- **2nd death** — the survivor's will releases. → `FULLY_TRIGGERED` → `CLOSED`.

`AFTER_SECOND_DEATH` stops being the vault-wide default. It becomes an **optional per-designation
condition** for *shared* items the couple wants released only after both die (e.g. a joint letter to
children). A partner's own will defaults to `IMMEDIATE` (releases at their own death).

## 6. "Protection du conjoint survivant" — copy is the bug, not the mechanics

Survivor protection is delivered by **what's in each will + a *donation au dernier vivant***, not by
sealing a vault until both die. The current `/commencer` copy ("après le second décès") implies a
single release event and is legally misleading. It needs a legal-accuracy rewrite via
copywriting + `ra-french-voice`, e.g.:

> *À chaque décès, le coffre du défunt s'ouvre selon son testament; le conjoint survivant est
> protégé par la donation au dernier vivant.*

### 6.1 Modeling the donation au dernier vivant (DDV)

The promise can't rest on the DDV rhetorically while modeling nothing for it. Minimal modeling:

- A first-class **DDV record** per owner (or a dedicated `Document` category + structured
  attestation): captures whether a DDV exists, the notaire who received it, and the date executed.
- A **wizard step** for À deux: *"Souhaitez-vous une donation au dernier vivant ?"* → routes to the
  shared notaire → stores the outcome as a notaire attestation, not a self-declared flag.
- **Timing note:** the DDV is relevant at the **first** death (it protects the survivor then), unlike
  `AFTER_SECOND_DEATH` designations. The model and copy must not conflate the two.

A DDV is itself a notarial act and a per-owner liberality; it is **not** a joint instrument, so it
does not run into Art. 968.

## 7. What changes in code (small, additive — not a re-architecture)

| Area | Change |
|---|---|
| `models.py` `Document` | add `visibility` (shared/private), default shared |
| `models.py` `Beneficiary` | add `designated_by` owner FK |
| `models.py` `VaultOwnership` | `CO_OWNER` role retained — it is correct for À deux |
| `models.py` `TriggerState` | `HALF_TRIGGERED` retained, meaning clarified (per-death) |
| `serializers.py:59` | À deux own-will default condition → `IMMEDIATE`, not `AFTER_SECOND_DEATH` |
| `packages/crypto` (Session 9) | per-document envelope encryption: DEK wrapped to recipient set; `private` excludes co-owner (§4.5) |
| dashboard read-model (`VaultSummary`) | viewer-scope **all** surfaces: counts, audit feed, anchors, totals, notifications (§4.3) |
| `AuditLog` / anchoring / billing | exclude private-item rows, anchors, and line items from the co-owner's view |
| DDV | per-owner DDV record/attestation + wizard step (§6.1) |
| `coffre/nouveau` wizard | `co_owner_email` → invite partner as co-owner of the **same** vault; add DDV prompt |
| `packages/types/src/vault.ts` | mirror visibility enum + corrected condition default |
| migrations | additive migration for new fields (`visibility`, `designated_by`, DDV); dev data migration if any À deux vaults exist |

**Timing advantage:** the `HALF_TRIGGERED` / sequential-release machinery lives on the parked
`session/13-death-trigger` branch (blocked on counsel) and is **not in production**. Fold this
correction into that branch's unparking rather than shipping twice.

## 8. Out of scope / non-goals

- No second `Vault` per couple. No `CoupleLink` cross-vault entity.
- No change to Solo / Proche / MJPM vault types.
- No new crypto **primitives** — but envelope encryption (§4.5) is new key-wrapping *behavior* using
  the existing audited primitives. The earlier "privacy enforced at the API layer only" framing is
  **rejected**: API filtering is insufficient against a co-owner with vault access (§4.5). The 2-of-3
  vault-recovery ceremony itself is unchanged.

## 9. Open questions for the council pass

Resolved since v1 (was §9.1–9.2): API-layer filtering is **not** sufficient; private docs use
envelope encryption excluding the co-owner (§4.5). Remaining:

1. Does the envelope-encryption recipient policy interact cleanly with the post-mortem notaire
   release path and the Arweave/Solana anchoring of private wills (§4.3) without reintroducing an
   existence leak?
2. Is the response-diff acceptance test (§4.3) complete, or are there derived surfaces (search
   indexes, ETags, rate-limit headers) it must also assert on?
3. Confirm `HALF_TRIGGERED` per-death semantics with the Session 13 counsel gate.
4. Validate the §6 copy rewrite + the §6.1 DDV flow with `ra-french-voice` + notaire review.

## 10. Human sign-off required before build

French notaire/avocat confirmation on §2 ⚠️ and the §9 open questions. This rests on
web-search-verified law plus model analysis and pending the 5-model council pass; no human legal
professional has yet reviewed it.

---

### Sources
- Art. 968 Code civil (prohibition testament conjonctif), nullity Art. 1001 — Légifrance.
- Notarial confidentiality of wills between spouses; *testament mystique* — notaires.fr, Chambre de Paris.
- Digital-vault per-section permission best practice — Trust & Will, FreeWill, Empathy LifeVault.
