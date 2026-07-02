"""
core/flags.py — OpenFeature SDK wiring for the Django API.

All deferred-integration flags default to False. Each flag's activation
condition is documented inline per SPEC.md §3.7 forward-compatibility audit.

Usage:
    from core.flags import get_flag, FLAGS
    if get_flag(FLAGS.AISP_LIVING_INVENTORY):
        ...  # Only runs after AISP partnership signs + ACPR counsel sign-off

DO NOT flip flags in code. Flip them via the OpenFeature provider configuration
or an environment variable when the external dependency is ready.
"""

from dataclasses import dataclass
from typing import Any

from openfeature import api
from openfeature.provider.in_memory_provider import InMemoryFlag, InMemoryProvider


@dataclass(frozen=True)
class _FlagKeys:
    """String keys matching packages/types/src/feature-flags.ts FLAGS const."""

    AISP_LIVING_INVENTORY: str = "aisp-living-inventory"
    FRANCE_CONNECT: str = "france-connect"
    CAPACITOR_WRAPPERS: str = "capacitor-wrappers"
    REAL_CICLADE: str = "real-ciclade"
    GENAPI_API_PUSH: str = "genapi-api-push"
    LEMONWAY_LIVE_ESCROW: str = "lemonway-live-escrow"
    FRANCE_CONNECT_KYC: str = "france-connect-kyc"
    MEMORY_CAPSULE_SKU: str = "memory-capsule-sku"
    NOTAIRE_INAPP_C_DELIVERY: str = "notaire-inapp-c-delivery"


FLAGS = _FlagKeys()

# Activation conditions (all False at v1 launch):
#   AISP_LIVING_INVENTORY  — AISP partnership signed (Bridge/Powens/Tink/Linxo)
#                            AND ACPR-facing fintech counsel confirms licensing
#                            (UNSETTLED as of May 2026 per §10.11)
#   FRANCE_CONNECT         — DINUM Datapass habilitation approved
#   CAPACITOR_WRAPPERS     — App Store gap confirmed hurting conversion (v1.1)
#   REAL_CICLADE           — CDC partnership signed
#   GENAPI_API_PUSH        — Genapi/iNot partnership signed
#   LEMONWAY_LIVE_ESCROW   — PSP partnership signed + §10.8 legal review cleared
#   FRANCE_CONNECT_KYC     — Same gate as FRANCE_CONNECT
#   MEMORY_CAPSULE_SKU     — v2 SKU ready (Stripe Price ID configured)
#   NOTAIRE_INAPP_C_DELIVERY — French notarial counsel (+ maybe CSN/ADSN) confirms
#                            a third party may relay an encrypted key fragment to a
#                            notaire (déontologie / REAL closed-network / secret
#                            professionnel / RGPD art.32 / notaire insurance).
#                            When on: owner seals Shard C to the notaire's X25519
#                            key (fetched + fingerprint-pinned from the notaire's
#                            own domain — WKD pattern, so RA cannot substitute it)
#                            and RA relays the opaque sealed blob; notaire decrypts
#                            in-dashboard. RA never sees plaintext C. Council
#                            2026-07-02; see memory project_shard-c-notaire-delivery.
_FLAG_DEFINITIONS = {
    FLAGS.AISP_LIVING_INVENTORY: InMemoryFlag(default_variant="off", variants={"on": True, "off": False}),
    FLAGS.FRANCE_CONNECT: InMemoryFlag(default_variant="off", variants={"on": True, "off": False}),
    FLAGS.CAPACITOR_WRAPPERS: InMemoryFlag(default_variant="off", variants={"on": True, "off": False}),
    FLAGS.REAL_CICLADE: InMemoryFlag(default_variant="off", variants={"on": True, "off": False}),
    FLAGS.GENAPI_API_PUSH: InMemoryFlag(default_variant="off", variants={"on": True, "off": False}),
    FLAGS.LEMONWAY_LIVE_ESCROW: InMemoryFlag(default_variant="off", variants={"on": True, "off": False}),
    FLAGS.FRANCE_CONNECT_KYC: InMemoryFlag(default_variant="off", variants={"on": True, "off": False}),
    FLAGS.MEMORY_CAPSULE_SKU: InMemoryFlag(default_variant="off", variants={"on": True, "off": False}),
    FLAGS.NOTAIRE_INAPP_C_DELIVERY: InMemoryFlag(default_variant="off", variants={"on": True, "off": False}),
}


def _bootstrap_provider() -> None:
    """Register the in-memory provider once at Django startup (called from AppConfig.ready)."""
    api.set_provider(InMemoryProvider(_FLAG_DEFINITIONS))


def get_flag(key: str, default: bool = False) -> bool:
    """
    Evaluate a boolean feature flag.

    Falls back to `default` on any evaluation error so a missing or
    misconfigured flag never raises in production.
    """
    try:
        client = api.get_client()
        return client.get_boolean_value(key, default)
    except Exception:
        return default
