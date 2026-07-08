# test

## Active-at-death policy (pricing council decision, June 2026)

A vault created under the one-time model remains eligible
for recovery and recovery fee collection regardless of
maintenance subscription status, for the lifetime of
RestAssured.

Operational consequences of this policy:
- RecoveryCase creation is permitted regardless of
  Vault maintenance subscription state
- RecoveryFee collection proceeds regardless of
  Vault maintenance subscription state
- Shard C release is gated on Vault.trigger_state ==
  FULLY_TRIGGERED (death confirmed) and RecoveryCase.status
  reaching APPROVED or later (heir verification — the
  notaire has verified the acte de décès + acte de
  notoriété/dévolution successorale). RecoveryFee.paid is
  NEVER part of the gate — the fee is a commercial step
  collected after verification, never the unlock condition
  (GATE-1, counsel brief A1: conditioning a bereaved
  family's access on payment of a private fee is the
  "pay-to-grieve" issue this predicate exists to prevent)
- Vault.trigger_state transitions at death are
  independent of billing status
- FROZEN or lapsed maintenance state does not block
  beneficiary recovery
- MaintenanceSubscription status — ACTIVE, PAST_DUE,
  CANCELLED, or TRIALING — never gates Shard C release,
  RecoveryCase creation, or any post-mortem access. It
  gates only the Living Inventory / Active Heartbeat
  features available during the owner's lifetime.

This policy is a hard constraint on all future
entitlement engineering. Any code that gates shard
release, RecoveryCase creation, or post-mortem access
on billing status (RecoveryFee.paid or Maintenance/
subscription status) violates this policy and must be
rejected in review.

**Residual risk, tracked but not closed by GATE-1:** the
release gate now trusts RecoveryCase.status reaching
APPROVED as proof of heir verification. In code today,
AWAITING_DOCS → APPROVED requires only IsActiveNotaire +
a status check (RecoveryCaseApproveView) — there is no
enforced verification of the underlying acte de décès /
acte de notoriété documents themselves. GATE-1 correctly
removes payment as an inappropriate gate; it does not add
a compensating verification control at the APPROVED
transition. Whether the current level of trust in a single
notaire's unilateral approval is sufficient, or needs a
stronger corroborating control, is counsel brief A1's open
question (see docs/legal/counsel-brief.md) — do not treat
this file's "heir verification" language as claiming that
question is resolved.
