"""
Jurisdiction gate utilities — Sessions 22 / 22b.

is_jurisdiction_active(code) — full market launch gate.
is_jurisdiction_feature_active(code) — cross-border feature gate (independent).

France ("fr") is always active and always feature-active.
Activation: flip active/features_active in Django admin — no deploy needed.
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


def is_jurisdiction_feature_active(code: str) -> bool:
    """
    Returns True if jurisdiction-specific features are available for use
    within other active jurisdictions.

    "Features" means: asset detection, document checklist variations,
    recovery fee framing, Concierge upsell, professio juris recommendations
    — for users in active jurisdictions who have assets or connections in
    this jurisdiction.

    Always True for "fr". Independent of is_jurisdiction_active().

    AML note: Ivory Coast (ci) is EU AML high-risk as of June 2025.
    Its features_active is False by policy and must not be enabled without
    legal sign-off regardless of what the DB contains. This function reads
    the DB — ensure ci.features_active stays False in production.

    Never raises. Returns False for unknown codes.
    """
    if code == "fr":
        return True
    try:
        config = JurisdictionConfig.objects.get(code=code)
        return config.features_active
    except JurisdictionConfig.DoesNotExist:
        return False


def get_feature_active_jurisdictions() -> list[str]:
    """
    Returns list of jurisdiction codes where features_active=True.
    Always includes "fr".
    """
    codes = list(
        JurisdictionConfig.objects.filter(features_active=True).values_list(
            "code", flat=True
        )
    )
    if "fr" not in codes:
        codes.append("fr")
    return codes


def get_vault_cross_border_jurisdictions(vault) -> list[str]:
    """
    Returns the list of non-primary jurisdictions where the vault has
    declared assets.

    Filters to only feature-active codes — codes that were valid at
    declaration time but deactivated later are silently excluded.

    Safe to call with None or a vault with no asset_jurisdictions.
    Never raises.
    """
    try:
        codes = vault.asset_jurisdictions or []
        primary = vault.jurisdiction or "fr"
        return [
            c
            for c in codes
            if is_jurisdiction_feature_active(c) and c != primary
        ]
    except Exception:
        return []


def has_cross_border_assets(vault) -> bool:
    """
    Returns True if the vault has declared assets in any jurisdiction
    beyond its primary jurisdiction.
    Convenience wrapper around get_vault_cross_border_jurisdictions().
    """
    return bool(get_vault_cross_border_jurisdictions(vault))
