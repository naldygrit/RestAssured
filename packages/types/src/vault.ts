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

// ─── Dashboard read-model (contract-first) ─────────────────────────────────────
// The shape the consumer dashboard renders. The frontend codes against this; the
// Django GET /api/v1/vaults/ summary endpoint must serve it (Session 7+, pending
// plan-eng-review). Until that endpoint lands, the dashboard fetch is non-200 and
// the empty state shows — no fake data.

/** Which custodian holds a 2-of-3 key fragment (A = device, B = RA server, C = notaire). */
export type FragmentHolder = "device" | "server" | "notaire";

/** Seal state of a document in the vault. */
export type DocumentSealStatus = "sealed" | "copy" | "todo";

export interface VaultFragment {
  holder: FragmentHolder;
  label: string; // "Votre appareil" · "Serveur RestAssured" · "Maître Leroux, notaire"
  held: boolean; // custody confirmed
}

export interface VaultDocumentSummary {
  id: string;
  title: string;
  status: DocumentSealStatus;
  date: string | null; // pre-formatted FR date; null when status === "todo"
}

export interface VaultAssetSummary {
  id: string;
  label: string; // "Résidence principale, Bordeaux"
  detail?: string; // "Bordeaux" · "AXA" · "2 comptes"
}

export interface VaultBeneficiarySummary {
  id: string;
  name: string;
  relation?: string;
}

export interface VaultNextStep {
  label: string; // "Planifiez votre rendez-vous Plénitude"
  href?: string;
}

export interface VaultSummary {
  id: string;
  ownerName: string;
  vaultType: VaultType;
  notaire: { name: string; city: string; confirmed: boolean } | null;
  completeness: number; // 0–100
  maintenance: { active: boolean; checkedThisMonth: boolean } | null;
  plenitudeChosen: boolean;
  counts: { documents: number; assets: number; beneficiaries: number };
  fragments: VaultFragment[];
  nextStep: VaultNextStep | null;
  documents: VaultDocumentSummary[];
  assets: VaultAssetSummary[];
  beneficiaries: VaultBeneficiarySummary[];
}
