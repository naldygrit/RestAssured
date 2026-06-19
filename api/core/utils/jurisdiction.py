"""
Jurisdiction gate utilities — Session 22.

is_jurisdiction_active(code) is the single entry point for all
France-specific integration guards. France ("fr") is always active.
All other jurisdictions are gated by JurisdictionConfig.active.

Activation: flip active=True in Django admin — no deploy needed.
"""

from core.models import JurisdictionConfig


def is_jurisdiction_active(code: str) -> bool:
    """
    Returns True if the jurisdiction is configured and active.

    Always returns True for "fr" — France is unconditionally active.
    For all other codes, reads JurisdictionConfig.active from the database.
    Returns False if the code is not found in JurisdictionConfig.
    """
    if code == "fr":
        return True
    try:
        config = JurisdictionConfig.objects.get(code=code)
        return config.active
    except JurisdictionConfig.DoesNotExist:
        return False


def get_jurisdiction_config(code: str) -> JurisdictionConfig:
    """
    Returns JurisdictionConfig for the given code.
    Raises JurisdictionConfig.DoesNotExist if not found.
    Call is_jurisdiction_active() first to confirm the jurisdiction is ready.
    """
    return JurisdictionConfig.objects.get(code=code)


def get_active_jurisdictions() -> list[str]:
    """
    Returns list of active jurisdiction codes. Always includes "fr".
    """
    codes = list(
        JurisdictionConfig.objects.filter(active=True).values_list("code", flat=True)
    )
    if "fr" not in codes:
        codes.append("fr")
    return codes
