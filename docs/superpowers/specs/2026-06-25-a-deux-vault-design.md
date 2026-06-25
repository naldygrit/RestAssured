# À deux vault — design spec

**Date:** 2026-06-25
**Status:** Draft — awaiting genuine council pass (PAL/OpenRouter was down at authoring; legal foundation verified by web search only)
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

### 4.3 Invisibility, not just locking

French law forbids even *confirming the existence* of the other's will. Therefore a partner's
private items must be **absent from the other partner's view entirely** — not shown as "locked":

- Each viewer's `VaultSummary.counts.documents` / `beneficiaries` **excludes** the other owner's
  private items.
- No badge, count, date, or placeholder may leak that a private item exists.
- The dashboard read-model filters `private` items to `viewer == uploaded_by` / `designated_by`.

### 4.4 Two dashboards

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

## 7. What changes in code (small, additive — not a re-architecture)

| Area | Change |
|---|---|
| `models.py` `Document` | add `visibility` (shared/private), default shared |
| `models.py` `Beneficiary` | add `designated_by` owner FK |
| `models.py` `VaultOwnership` | `CO_OWNER` role retained — it is correct for À deux |
| `models.py` `TriggerState` | `HALF_TRIGGERED` retained, meaning clarified (per-death) |
| `serializers.py:59` | À deux own-will default condition → `IMMEDIATE`, not `AFTER_SECOND_DEATH` |
| dashboard read-model (`VaultSummary`) | filter `private` items per viewer; exclude from counts |
| `coffre/nouveau` wizard | `co_owner_email` → invite partner as co-owner of the **same** vault |
| `packages/types/src/vault.ts` | mirror visibility enum + corrected condition default |
| migrations | one additive migration for the two new fields; dev data migration if any À deux vaults exist |

**Timing advantage:** the `HALF_TRIGGERED` / sequential-release machinery lives on the parked
`session/13-death-trigger` branch (blocked on counsel) and is **not in production**. Fold this
correction into that branch's unparking rather than shipping twice.

## 8. Out of scope / non-goals

- No second `Vault` per couple. No `CoupleLink` cross-vault entity.
- No change to Solo / Proche / MJPM vault types.
- No new crypto. The 2-of-3 key ceremony for the shared vault is unchanged (Session 9 scope).
- Document-level encryption of `private` docs from the co-owner at the crypto layer is **not**
  specified here — v1 enforces privacy at the API/read-model layer (visibility filtering). Whether
  `private` docs also need a per-owner key so the co-owner *cryptographically* cannot read them is an
  open question for the council pass (see §10).

## 9. Open questions for the council pass (when PAL is back)

1. Is API-layer visibility filtering sufficient for `private` wills, or must `private` docs be
   encrypted to a per-owner key so the co-owner cannot decrypt them even with vault access?
2. Does sharing one 2-of-3 key across both owners weaken the confidentiality guarantee in §4?
3. Confirm `HALF_TRIGGERED` per-death semantics with the Session 13 counsel gate.
4. Validate the §6 copy rewrite with `ra-french-voice` + legal review.

## 10. Human sign-off required before build

French notaire/avocat confirmation on §2 ⚠️ and §9.1–9.3. This rests on web-search-verified law
plus single-model analysis; the genuine multi-model council did not run (PAL/OpenRouter down at
authoring).

---

### Sources
- Art. 968 Code civil (prohibition testament conjonctif), nullity Art. 1001 — Légifrance.
- Notarial confidentiality of wills between spouses; *testament mystique* — notaires.fr, Chambre de Paris.
- Digital-vault per-section permission best practice — Trust & Will, FreeWill, Empathy LifeVault.
