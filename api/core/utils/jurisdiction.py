"""
Jurisdiction gate utilities — Sessions 22 / 22b.

is_jurisdiction_active(code) — full market launch gate.
is_jurisdiction_feature_active(code) — cross-border feature gate (independent).

France ("fr") is always active and always feature-active.
Activation: flip active/features_active in Django admin — no deploy needed.
"""

from core.models import (
    JurisdictionConfig,
    NotairePartner,
    Vault,
)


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


def get_notaire_jurisdiction(notaire) -> str:
    """
    Returns the active jurisdiction for a NotairePartner.
    Returns "fr" if:
      - notaire is None
      - notaire.jurisdiction is not set
      - notaire.jurisdiction is not active (is_jurisdiction_active() returns False)

    Safe to call with None. Never raises.

    Note: uses is_jurisdiction_active() not is_jurisdiction_feature_active().
    A notaire's jurisdiction must be a full launched market (active), not merely
    feature-active.
    """
    try:
        if not notaire:
            return "fr"
        jurisdiction = getattr(notaire, "jurisdiction", "fr") or "fr"
        if is_jurisdiction_active(jurisdiction):
            return jurisdiction
        return "fr"
    except Exception:
        return "fr"


def get_request_jurisdiction(request) -> str:
    """
    Resolve the active jurisdiction for an authenticated request based on the
    notaire relationship.

    Resolution order:
      1. Notaire role: jurisdiction from the user's NotairePartner record, if
         that jurisdiction is active. Falls back to "fr" if inactive.
      2. Family/MJPM role: jurisdiction from the notaire assigned to the user's
         most recent active vault, if determinable and active. Falls back to "fr".
      3. Unauthenticated or no match: "fr".

    Always returns an active jurisdiction code. Never returns an inactive
    jurisdiction. Never raises — any lookup failure returns "fr".

    Intentional omissions (deferred):
      Signal 2 (user domicile): UserProfile has no country/domicile field.
        Needed when a user browses before having a notaire relationship.
        Deferred — add UserProfile.domicile_country when onboarding flow
        requires it.
      Signal 3 (asset location): asset_jurisdictions on Vault is not a routing
        signal. It affects document checklist and recovery fee framing, not the
        product jurisdiction. A French notaire handling a Franco-Luxembourg
        estate routes to "fr" regardless of "lu" in asset_jurisdictions.

    This is the runtime routing mechanism for multi-jurisdiction expansion.
    IP-based detection is intentionally excluded: for a legal succession product,
    the professional relationship determines applicable law, not browser location.
    """
    try:
        if not request.user or not request.user.is_authenticated:
            return "fr"

        profile = request.user.profile
        role = profile.role

        if role == "notaire":
            notaire = (
                NotairePartner.objects
                .filter(user=request.user)
                .first()
            )
            if notaire:
                return get_notaire_jurisdiction(notaire)
            return "fr"

        if role in ("family_user", "mjpm_practitioner"):
            vault = (
                Vault.objects
                .filter(
                    owner=request.user,
                    is_active=True,
                    notaire__isnull=False,
                )
                .select_related("notaire")
                .order_by("-created_at")
                .first()
            )
            if vault and vault.notaire:
                return get_notaire_jurisdiction(vault.notaire)
            return "fr"

    except Exception:
        return "fr"

    return "fr"
