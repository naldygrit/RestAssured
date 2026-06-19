from django.core.exceptions import ObjectDoesNotExist

from core.models import RecoveryCase, RecoveryFee


# Shard C holder is always a NotairePartner regardless of jurisdiction. In France
# this is a notaire. In other jurisdictions it is the equivalent regulated professional.
# The release gate is jurisdiction-agnostic: RecoveryFee.paid = True is the only unlock.
def can_release_shard_c(vault) -> bool:
    """
    Returns True if shard C may be released to the notaire/beneficiary.
    Gated ONLY on RecoveryFee.paid and RecoveryCase.status.
    Never on subscription or maintenance billing status. See PRODUCT.md.
    """
    try:
        rc = vault.recovery_case
    except (RecoveryCase.DoesNotExist, ObjectDoesNotExist):
        return False
    try:
        rf = rc.recovery_fee
    except (RecoveryFee.DoesNotExist, ObjectDoesNotExist):
        return False
    return rf.paid and rc.status in (RecoveryCase.Status.PAID, RecoveryCase.Status.RELEASED)
