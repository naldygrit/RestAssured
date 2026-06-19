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
- Shard C release is gated on RecoveryFee.paid = True
  and RecoveryCase.status = APPROVED, never on
  subscription or maintenance billing status
- Vault.trigger_state transitions at death are
  independent of billing status
- FROZEN or lapsed maintenance state does not block
  beneficiary recovery

This policy is a hard constraint on all future
entitlement engineering. Any code that gates shard
release, RecoveryCase creation, or post-mortem access
on billing status violates this policy and must be
rejected in review.
