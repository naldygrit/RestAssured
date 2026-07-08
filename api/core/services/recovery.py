from core.models import RecoveryCase, Vault


# Shard C holder is always a NotairePartner regardless of jurisdiction. In France
# this is a notaire. In other jurisdictions it is the equivalent regulated professional.
# See can_release_shard_c()'s docstring and PRODUCT.md for the GATE-1 policy this
# predicate enforces.
#
# Residual risk (tracked, not closed by GATE-1): AWAITING_DOCS -> APPROVED today
# requires only IsActiveNotaire + a status check (RecoveryCaseApproveView) — there
# is no code-enforced verification of the acte de décès / acte de notoriété
# themselves beyond the assigned notaire's own claim. APPROVED is trusted as a
# proxy for "notaire has verified heirship"; whether that trust is sufficient
# without a stronger corroborating control is exactly counsel brief A1's open
# question, not something this predicate can resolve on its own.
def can_release_shard_c(vault) -> bool:
    """
    Returns True if shard C may be released to the notaire/beneficiary.

    Gated on death confirmation (Vault.trigger_state == FULLY_TRIGGERED) and
    RecoveryCase reaching heir verification: status APPROVED, PAYMENT_PENDING,
    PAID, or RELEASED (the notaire has verified the acte de décès + acte de
    notoriété/dévolution successorale at APPROVED; later statuses are further
    along the same verified case, not a re-verification). Deliberately excludes
    CLOSED — that is post-release archival, not a state this predicate has ever
    needed to unlock from; nothing in the codebase transitions a case to CLOSED
    today. Never gated on RecoveryFee.paid, nor on subscription or maintenance
    billing status — see PRODUCT.md active-at-death policy. The recovery fee is
    a commercial step collected after verification, never the unlock condition
    (GATE-1 / counsel brief A1: conditioning a bereaved family's access on
    payment of a private fee, "pay-to-grieve", is what this predicate exists
    to prevent).
    """
    if vault.trigger_state != Vault.TriggerState.FULLY_TRIGGERED:
        return False
    try:
        rc = vault.recovery_case
    except RecoveryCase.DoesNotExist:
        return False
    return rc.status in (
        RecoveryCase.Status.APPROVED,
        RecoveryCase.Status.PAYMENT_PENDING,
        RecoveryCase.Status.PAID,
        RecoveryCase.Status.RELEASED,
    )
