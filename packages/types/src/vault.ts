/**
 * Consumer vault types — values match Django Vault.VaultType choices exactly.
 * Session 15: renamed gardien_family → proche, gardien_mjpm → mjpm, removed famille.
 * See SPEC.md §3.7 and session 15 schema reconciliation.
 */
export enum VaultType {
  SOLO = "solo",
  JOINT = "a_deux",   // Django: a_deux
  PROCHE = "proche",  // Django: proche — informal family caregiving, notaire-assessed
  MJPM = "mjpm",      // Django: mjpm — judicial mandate, professional guardian
}

/** Condition types for ConditionalPermission — values match Django choices exactly. */
export enum ConditionType {
  IMMEDIATE = "immediate",
  AFTER_SECOND_DEATH = "after_second_death",
  AFTER_DELAY_DAYS = "after_delay_days",
  ON_INCAPACITY = "on_incapacity",
}

/**
 * Default condition per vault type — canonical source of truth for both wizard
 * and API. Python mirror: api/core/serializers.py _CONDITION_DEFAULT.
 */
export const CONDITION_DEFAULTS = {
  [VaultType.SOLO]: ConditionType.IMMEDIATE,
  [VaultType.JOINT]: ConditionType.AFTER_SECOND_DEATH,
  [VaultType.PROCHE]: ConditionType.ON_INCAPACITY,
} as const;

/**
 * Vault lifecycle state machine (SPEC §3.7 forward-compat).
 * Solo / Proche / MJPM skip HALF_TRIGGERED. Joint requires it for Sequential Release.
 */
export enum VaultTriggerState {
  LIVE = "live",
  HALF_TRIGGERED = "half_triggered", // Joint only: first spouse died
  FULLY_TRIGGERED = "fully_triggered",
  CLOSED = "closed",
}

/**
 * Per-owner role within a vault (VaultOwnership.role column).
 * GUARDIAN carries an additional mandate_type field (Session 5 model).
 */
export enum VaultRole {
  PRIMARY_OWNER = "primary_owner",
  JOINT_OWNER = "joint_owner",
  COLLABORATOR = "collaborator",
  GUARDIAN = "guardian",
  PROTECTED = "protected_person",
}

/** Mandate types for MJPM vaults — values match Django MJPMMeasure.MandateType exactly. */
export enum MandateType {
  HABILITATION_FAMILIALE = "habilitation_familiale",
  TUTELLE = "tutelle",
  CURATELLE = "curatelle",
  MPF = "mpf",
  MJPM_PROFESSIONAL = "mjpm_professional",
  SAUVEGARDE = "sauvegarde",
}

/** Canal — how the vault entered the system (Django Vault.Canal). */
export enum Canal {
  A_SELF = "a_self",
  A_PLENITUDE = "a_plenitude",
  PROCHE = "proche",
  DIRECT = "direct",
  MJPM = "mjpm",
}
