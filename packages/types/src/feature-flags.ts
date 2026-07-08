/**
 * All feature flag keys for deferred integrations per SPEC.md §3.7
 * forward-compatibility audit. Every flag defaults to false.
 *
 * Activation per flag:
 *   AISP_ENABLED           — DSP2/AISP infra gate: ACPR counsel sign-off +
 *                            partnership signed. UI can be off while infra is on.
 *   AISP_LIVING_INVENTORY  — AISP partnership signed (Bridge/Powens/Tink/Linxo)
 *                            + ACPR counsel sign-off on licensing (UNSETTLED May 2026)
 *   FRANCE_CONNECT         — DINUM Datapass approval received
 *   CAPACITOR_WRAPPERS     — App Store absence confirmed hurting conversion (v1.1)
 *   REAL_CICLADE           — CDC partnership signed
 *   GENAPI_API_PUSH        — Genapi/iNot partnership signed
 *   LEMONWAY_LIVE_ESCROW   — PSP partnership signed + legal review cleared (§10.8)
 *   FRANCE_CONNECT_KYC     — Same gate as FRANCE_CONNECT
 *   MEMORY_CAPSULE_SKU     — v2 SKU ready (Stripe Price ID configured)
 *   NOTAIRE_INAPP_C_DELIVERY — French notarial counsel (+ maybe CSN/ADSN) clears
 *                            relaying an encrypted Shard C to the notaire; then
 *                            owner seals C to the notaire's domain-hosted X25519
 *                            key (WKD, RA can't substitute) and RA relays the
 *                            opaque blob. RA never sees plaintext C.
 */
export const FLAGS = {
  AISP_ENABLED: "aisp-enabled",
  AISP_LIVING_INVENTORY: "aisp-living-inventory",
  FRANCE_CONNECT: "france-connect",
  CAPACITOR_WRAPPERS: "capacitor-wrappers",
  REAL_CICLADE: "real-ciclade",
  GENAPI_API_PUSH: "genapi-api-push",
  LEMONWAY_LIVE_ESCROW: "lemonway-live-escrow",
  FRANCE_CONNECT_KYC: "france-connect-kyc",
  MEMORY_CAPSULE_SKU: "memory-capsule-sku",
  NOTAIRE_INAPP_C_DELIVERY: "notaire-inapp-c-delivery",
} as const;

export type FlagKey = (typeof FLAGS)[keyof typeof FLAGS];
