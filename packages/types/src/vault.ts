/**
 * Vault type and state enums — mirrors Django models.py (Session 5).
 * VaultOwnership join table (1-N owners) is the critical schema decision:
 * Solo is a special case of multi-owner, NOT a separate architecture.
 * See SPEC.md §3.7 forward-compatibility audit and §5 vault types.
 */

/** Consumer tiers: Solo, À deux (JOINT), Protection (GUARDIAN). FAMILY deprecated. */
export enum VaultType {
  SOLO = "solo",
  JOINT = "joint",
  FAMILY = "family", // Deprecated as consumer tier. Merged into SOLO configuration.
                     // Keep for backward compat with existing Django model.
  GUARDIAN = "guardian",
}

/**
 * Vault lifecycle state machine (SPEC §3.7 forward-compat).
 * Solo skips HALF_TRIGGERED. Joint requires it for Sequential Release.
 */
export enum VaultTriggerState {
  LIVE = "live",
  HALF_TRIGGERED = "half_triggered", // Joint only: first spouse died
  FULLY_TRIGGERED = "fully_triggered",
  CLOSED = "closed",
}

/**
 * Per-owner role within a vault (VaultOwnership.role column).
 * MANDATAIRE carries an additional mandate_type field (Session 5 model).
 */
export enum VaultRole {
  PRIMARY_OWNER = "primary_owner",
  JOINT_OWNER = "joint_owner",
  COLLABORATOR = "collaborator", // Family Vault — read access, no representation
  MANDATAIRE = "mandataire", // Guardian Vault — represents the ward
  WARD = "ward", // Guardian Vault — protected person
}

/** Guardian Vault mandate types (SPEC §5 Guardian Vault section). */
export enum MandateType {
  HABILITATION_FAMILIALE = "habilitation_familiale",
  TUTELLE = "tutelle",
  CURATELLE = "curatelle",
  MPF = "mpf", // Mandat de protection future
  MJPM = "mjpm", // Mandataire judiciaire à la protection des majeurs
  SAUVEGARDE_DE_JUSTICE = "sauvegarde_de_justice",
}
