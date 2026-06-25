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

// ─── Dashboard read-model (contract-first, hybrid) ─────────────────────────────
// The shape GET /api/v1/vaults/ serves to the consumer dashboard. Hybrid of the
// rich first cut and the engineering review (2026-06): keeps assets[] and the full
// document-status lifecycle as FIRST-CLASS, backend-owned, dynamic fields, but the
// backend never invents data — v1 derives them from real records, and the contract
// stays stable so the source can grow (e.g. a dedicated Asset model) without churn.
// Review-driven keeps: deterministic ordering (createdAt), milestone facts behind
// the completeness number, bounded preview lists. Until the endpoint lands the
// dashboard fetch is non-200 and the empty state shows.

/** Which custodian holds a 2-of-3 key fragment (A = device, B = RA server, C = notaire). */
export type FragmentHolder = "device" | "server" | "notaire";

// Backend-owned, DYNAMIC document lifecycle — recomputed server-side and changes as
// a document progresses. "sealed" (Arweave-anchored) is emitted ONLY when actually
// true; "secured" = encrypted + stored; "copy" = unsealed copy; "todo" = not yet added.
export type DocumentStatus = "sealed" | "secured" | "copy" | "todo";

// The asset-bearing subset of Document.Category — what v1 derives Patrimoine from.
export const PATRIMOINE_CATEGORIES = ["property", "financial", "assurance_vie", "insurance"] as const;
export type PatrimoineCategory = (typeof PATRIMOINE_CATEGORIES)[number];

export const DOCUMENT_CATEGORY_LABELS: Record<string, string> = {
  identity: "Identité",
  property: "Bien immobilier",
  financial: "Financier",
  insurance: "Assurance",
  assurance_vie: "Assurance-vie",
  legal: "Acte juridique",
  personal: "Personnel",
  other: "Autre",
};

export interface VaultFragment {
  holder: FragmentHolder;
  label: string; // "Votre appareil" · "Serveur RestAssured" · "Maître Leroux, notaire"
  held: boolean; // custody confirmed (derived from ShareEscrow — never shard material)
}

export interface VaultDocumentSummary {
  id: string;
  title: string;
  category: string; // Document.Category value
  status: DocumentStatus; // backend-owned, dynamic
  date: string | null; // pre-formatted FR date; null when status === "todo"
}

// Patrimoine line item. First-class in the contract; v1 backend derives it from the
// asset-bearing Document.Category subset. `category` ties each item to the taxonomy
// so the source can later move to a dedicated Asset model transparently.
export interface VaultAssetSummary {
  id: string;
  label: string; // "Résidence principale, Bordeaux"
  category: string; // PatrimoineCategory — property · financial · assurance_vie · insurance
  detail?: string; // "AXA" · "2 comptes"
}

export interface VaultBeneficiarySummary {
  id: string;
  name: string;
  relation?: string;
}

/** Milestone facts behind the completeness number — drive the "what's left" checklist. */
export interface VaultMilestones {
  vaultCreated: boolean;
  notaireConfirmed: boolean;
  fragmentCReceived: boolean;
  beneficiariesDesignated: boolean;
  plenitudeBooked: boolean;
}

export interface VaultNextStep {
  label: string; // "Planifiez votre rendez-vous Plénitude"
  href?: string;
}

export interface VaultSummary {
  id: string;
  createdAt: string; // ISO — deterministic ordering, so "first vault" never flips
  ownerName: string;
  vaultType: VaultType;
  notaire: { name: string; city: string; confirmed: boolean } | null;
  maintenance: { active: boolean; checkedThisMonth: boolean } | null;
  plenitudeChosen: boolean;
  completeness: number; // 0–100, backend-owned and dynamic
  milestones: VaultMilestones; // the facts behind the number
  counts: { documents: number; assets: number; beneficiaries: number };
  fragments: VaultFragment[];
  nextStep: VaultNextStep | null;
  // Bounded preview lists (recent N). Full lists lazy-load from their own endpoints.
  documents: VaultDocumentSummary[];
  assets: VaultAssetSummary[];
  beneficiaries: VaultBeneficiarySummary[];
}
