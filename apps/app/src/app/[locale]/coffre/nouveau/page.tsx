"use client";

import { Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useForm, FormProvider, useFormContext, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { z } from "zod";
import { apiFetch } from "@/lib/api";
import { CONDITION_DEFAULTS } from "@restassured/types";
import { randomBytes } from "@restassured/crypto";
import { runKeyCeremony } from "@/lib/ceremony";

// ─── Schema ───────────────────────────────────────────────────────────────────

const CONSUMER_VAULT_TYPES = ["solo", "a_deux", "proche"] as const;
type ConsumerVaultType = (typeof CONSUMER_VAULT_TYPES)[number];

const CONDITION_TYPES = [
  { value: "immediate", label: "Accès immédiat au décès" },
  { value: "after_second_death", label: "Après le second décès (À deux)" },
  { value: "after_delay_days", label: "Après délai (jours)" },
  { value: "on_incapacity", label: "Sur incapacité confirmée" },
] as const;

const beneficiarySchema = z.object({
  name: z.string().min(1, "Nom requis"),
  email: z.string().optional(),
  beneficiary_type: z.enum(["heir", "universal_legatee", "specific_legatee", "residual_legatee"]),
  condition_type: z.enum(["immediate", "after_second_death", "after_delay_days", "on_incapacity"]),
});

const wizardSchema = z.object({
  vault_type: z.enum(CONSUMER_VAULT_TYPES),
  co_owner_email: z.string().optional(),
  mandate_type: z.string().optional(),
  preferred_department: z.string().max(3).optional(),
  beneficiaries: z.array(beneficiarySchema),
});

type WizardValues = z.infer<typeof wizardSchema>;

const STEP_FIELDS: Record<number, (keyof WizardValues)[]> = {
  1: ["vault_type"],
  2: ["co_owner_email", "mandate_type"],
  3: ["preferred_department"],
  4: [],
  5: ["beneficiaries"],
};

const STEP_LABELS = ["Type de coffre", "Informations", "Notaire", "Actes", "Bénéficiaires", "Sécurité"];

// Vault is paid once at creation; Plénitude is settled with the notaire, Concierge
// at creation or alongside Plénitude. These selections are captured as intent here —
// nothing is charged inside the wizard (see Stripe checkout endpoints).
const BASE_PRICE: Record<ConsumerVaultType, number> = { solo: 179, a_deux: 299, proche: 349 };
const PLENITUDE_PRICE = 100;
const CONCIERGE_PRICE = 149;

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// ─── Step 1: Vault type selector ──────────────────────────────────────────────

const TYPE_OPTIONS = [
  {
    value: "solo" as const,
    tier: "Pour vous seul(e)",
    name: "Solo",
    price: "179 €",
    desc: "Vous désignez librement qui reçoit quoi. Votre notaire détient une clé.",
    urgent: false,
  },
  {
    value: "a_deux" as const,
    tier: "Pour vous deux",
    name: "À deux",
    price: "299 €",
    desc: "En union libre, votre partenaire n'hérite pas automatiquement. Ce coffre change ça.",
    urgent: true,
  },
  {
    value: "proche" as const,
    tier: "Pour votre proche",
    name: "Proche protégé",
    price: "349 €",
    desc: "Votre notaire évalue la situation de votre proche et recommande le cadre adapté — arrangement familial ou habilitation.",
    urgent: false,
  },
];

function Step1() {
  const {
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<WizardValues>();
  const selected = watch("vault_type");

  return (
    <div>
      <h2
        className="mb-2 text-xl font-medium text-ra-forest sm:text-2xl"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
      >
        Quel type de coffre souhaitez-vous créer ?
      </h2>
      <p className="mb-6 text-sm text-slate-500">
        Vous ne pouvez choisir qu&apos;un seul type.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {TYPE_OPTIONS.map((opt) => {
          const isSelected = selected === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setValue("vault_type", opt.value, { shouldValidate: true })}
              aria-pressed={isSelected}
              className="relative rounded-sm p-4 text-left transition-[transform] duration-100 active:scale-[0.98]"
              style={{
                background: isSelected ? "#131f0d" : "#f9f6f0",
                border: isSelected
                  ? "1.5px solid #c4a050"
                  : "0.5px solid rgba(196,160,80,0.25)",
              }}
            >
              {opt.urgent && (
                <span
                  className="absolute right-2 top-2 rounded px-1.5 py-0.5 text-xs font-bold"
                  style={{
                    background: "rgba(239,68,68,0.15)",
                    color: "#ef4444",
                    border: "0.5px solid rgba(239,68,68,0.3)",
                  }}
                >
                  Urgent
                </span>
              )}
              <p
                className="mb-0.5 text-xs font-semibold uppercase tracking-widest"
                style={{
                  color: isSelected
                    ? "rgba(196,160,80,0.7)"
                    : "rgba(100,116,139,0.7)",
                }}
              >
                {opt.tier}
              </p>
              <p
                className="mb-1 text-base font-medium"
                style={{
                  fontFamily: "var(--font-playfair), Georgia, serif",
                  color: isSelected ? "#e8d9b0" : "#0f1a0a",
                }}
              >
                {opt.name}
              </p>
              <p
                className="mb-3 text-xs leading-relaxed"
                style={{
                  color: isSelected ? "rgba(232,217,176,0.6)" : "#64748b",
                }}
              >
                {opt.desc}
              </p>
              <p
                className="text-sm font-semibold"
                style={{ color: isSelected ? "#c4a050" : "#0f1a0a" }}
              >
                {opt.price}
                <span
                  className="ml-1 text-xs font-normal"
                  style={{
                    color: isSelected ? "rgba(196,160,80,0.5)" : "#94a3b8",
                  }}
                >
                  achat unique
                </span>
              </p>
            </button>
          );
        })}
      </div>
      {errors.vault_type && (
        <p className="mt-3 text-xs text-red-500">{errors.vault_type.message}</p>
      )}
    </div>
  );
}

// ─── Step 2: Context ──────────────────────────────────────────────────────────

const MANDATE_TYPES = [
  { value: "habilitation_familiale", label: "Habilitation familiale" },
  { value: "tutelle", label: "Tutelle" },
  { value: "curatelle", label: "Curatelle" },
  { value: "mpf", label: "Mandat de protection future" },
  { value: "sauvegarde", label: "Sauvegarde de justice" },
];

function Step2() {
  const {
    register,
    watch,
    formState: { errors },
  } = useFormContext<WizardValues>();
  const vaultType = watch("vault_type");

  if (vaultType === "a_deux") {
    return (
      <div>
        <h2
          className="mb-2 text-xl font-medium text-ra-forest sm:text-2xl"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
        >
          Qui est votre co-titulaire ?
        </h2>
        <p className="mb-6 text-sm text-slate-500">
          Votre partenaire recevra une invitation à rejoindre le coffre. Les deux
          signatures sont requises pour toute modification.
        </p>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-widest text-slate-400">
            Adresse email du co-titulaire
          </span>
          <input
            type="email"
            {...register("co_owner_email")}
            placeholder="partenaire@exemple.fr"
            className="w-full rounded-sm border px-3 py-2.5 text-sm outline-none focus:border-ra-amber"
            style={{
              border: "0.5px solid rgba(196,160,80,0.3)",
              background: "#fff",
            }}
          />
          {errors.co_owner_email && (
            <p className="mt-1 text-xs text-red-500">
              {errors.co_owner_email.message}
            </p>
          )}
        </label>
      </div>
    );
  }

  if (vaultType === "proche") {
    return (
      <div>
        <h2
          className="mb-2 text-xl font-medium text-ra-forest sm:text-2xl"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
        >
          Votre régime de protection
        </h2>
        <p className="mb-6 text-sm text-slate-500">
          Le type de mandat détermine les droits d&apos;accès délégués dans votre
          coffre.
        </p>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-widest text-slate-400">
            Régime de protection
          </span>
          <select
            {...register("mandate_type")}
            defaultValue=""
            className="w-full rounded-sm border px-3 py-2.5 text-sm outline-none focus:border-ra-amber"
            style={{
              border: "0.5px solid rgba(196,160,80,0.3)",
              background: "#fff",
            }}
          >
            <option value="" disabled>
              Choisissez votre régime
            </option>
            {MANDATE_TYPES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    );
  }

  return (
    <div>
      <h2
        className="mb-2 text-xl font-medium text-ra-forest sm:text-2xl"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
      >
        Votre coffre Solo
      </h2>
      <p className="mb-4 text-sm leading-relaxed text-slate-500">
        Votre coffre sera enregistré à votre nom. Vous désignez librement vos
        bénéficiaires à l&apos;étape suivante.
      </p>
      <div
        className="rounded-sm p-4 text-sm"
        style={{
          background: "#f0f9f0",
          border: "0.5px solid rgba(15,26,10,0.15)",
          color: "#0f1a0a",
        }}
      >
        Aucune information supplémentaire n&apos;est requise pour cette étape.
        Cliquez sur Continuer.
      </div>
    </div>
  );
}

// ─── Add-on toggle (Plénitude / Concierge) ────────────────────────────────────

function AddOnToggle({
  active,
  onToggle,
  locked,
  title,
  price,
  desc,
  rec,
}: {
  active: boolean;
  onToggle: () => void;
  locked?: boolean;
  title: string;
  price: string;
  desc: string;
  rec?: string;
}) {
  return (
    <div
      className="rounded-sm p-4 transition-colors"
      style={{
        background: active ? "#131f0d" : "#f9f6f0",
        border: active ? "1.5px solid #c4a050" : "0.5px solid rgba(196,160,80,0.25)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p className="text-sm font-semibold" style={{ color: active ? "#e8d9b0" : "#0f1a0a" }}>
              {title}
            </p>
            <span className="text-sm font-bold" style={{ color: active ? "#c4a050" : "#0f1a0a" }}>
              {price}
            </span>
          </div>
          <p
            className="mt-1 text-xs leading-relaxed"
            style={{ color: active ? "rgba(232,217,176,0.62)" : "#64748b" }}
          >
            {desc}
          </p>
          {rec && (
            <p
              className="mt-1.5 text-xs font-medium uppercase tracking-wide"
              style={{ color: active ? "rgba(196,160,80,0.55)" : "rgba(100,116,139,0.7)" }}
            >
              {rec}
            </p>
          )}
        </div>
        {locked ? (
          <span
            className="flex-shrink-0 rounded px-2 py-1 text-xs font-semibold"
            style={{ background: "rgba(196,160,80,0.25)", color: active ? "#e8d9b0" : "#0f1a0a" }}
          >
            Inclus
          </span>
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={active}
            aria-label={title}
            onClick={onToggle}
            className="relative h-6 w-11 flex-shrink-0 rounded-full transition-[background-color,transform] duration-200 active:scale-95"
            style={{ background: active ? "#c4a050" : "rgba(196,160,80,0.3)" }}
          >
            <span
              className="absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200"
              style={{ transform: active ? "translateX(22px)" : "translateX(4px)" }}
            />
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Step 3: Notaire ──────────────────────────────────────────────────────────

function Step3({
  plenitude,
  onPlenitudeChange,
  concierge,
  onConciergeChange,
}: {
  plenitude: boolean;
  onPlenitudeChange: (v: boolean) => void;
  concierge: boolean;
  onConciergeChange: (v: boolean) => void;
}) {
  const { register, watch } = useFormContext<WizardValues>();
  const vaultType = watch("vault_type");
  const isProche = vaultType === "proche";
  // Proche protégé requires notarial support from the start — Plénitude is forced on.
  const effectivePlenitude = isProche || plenitude;
  const base = vaultType ? BASE_PRICE[vaultType] : 0;
  const total =
    base + (effectivePlenitude ? PLENITUDE_PRICE : 0) + (concierge ? CONCIERGE_PRICE : 0);
  return (
    <div>
      <h2
        className="mb-2 text-xl font-medium text-ra-forest sm:text-2xl"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
      >
        Votre notaire partenaire
      </h2>
      <p className="mb-6 text-sm leading-relaxed text-slate-500">
        Votre notaire reçoit une clé cryptographique (Shard C) de votre coffre.
        Sans lui, personne ne peut ouvrir votre coffre après votre décès. Il
        orchestre aussi la transmission à vos bénéficiaires.
      </p>
      <div
        className="mb-6 rounded-sm p-4 text-sm leading-relaxed"
        style={{
          background: "#fdf8ef",
          border: "0.5px solid rgba(196,160,80,0.3)",
          color: "#64480a",
        }}
      >
        Nous vous assignons un notaire partenaire dans votre département sous 24
        heures après la création du coffre. Vous pouvez indiquer votre département
        ci-dessous pour accélérer la correspondance.
      </div>
      {/* Renforcez votre accompagnement — contextual add-ons, captured as intent */}
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold text-ra-forest">
          Renforcez votre accompagnement
        </p>
        <span className="text-xs text-slate-400">
          Optionnel · rien n&apos;est prélevé maintenant
        </span>
      </div>
      <div className="mb-4 space-y-3">
        <AddOnToggle
          active={effectivePlenitude}
          onToggle={() => onPlenitudeChange(!plenitude)}
          locked={isProche}
          title="Plénitude"
          price={`+${PLENITUDE_PRICE} €`}
          desc="Votre notaire vous reçoit en étude, conduit un bilan patrimonial, génère votre clé en personne et valide votre transmission. La totalité est reversée à votre notaire."
          rec={
            isProche
              ? "Accompagnement notarial requis pour ce coffre"
              : "La validation en personne, en étude, et votre preuve certifiée"
          }
        />
        <AddOnToggle
          active={concierge}
          onToggle={() => onConciergeChange(!concierge)}
          title="Concierge"
          price={`+${CONCIERGE_PRICE} €`}
          desc="Vos lettres de clôture rédigées à l'avance et envoyées par La Poste au moment venu, sans rien demander à vos proches."
        />
      </div>

      {/* Live total */}
      <div
        className="mb-6 flex items-center justify-between gap-4 rounded-sm p-4"
        style={{ background: "#0f1a0a", border: "0.5px solid rgba(196,160,80,0.25)" }}
      >
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-widest"
            style={{ color: "rgba(232,217,176,0.5)" }}
          >
            Total estimé
          </p>
          <p
            className="text-2xl font-bold"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "#c4a050" }}
          >
            {total} €
          </p>
        </div>
        <div className="text-right text-xs leading-relaxed" style={{ color: "rgba(232,217,176,0.6)" }}>
          <p>Coffre {base} € · réglé à la création</p>
          {effectivePlenitude && <p>+ Plénitude {PLENITUDE_PRICE} € · avec votre notaire</p>}
          {concierge && <p>+ Concierge {CONCIERGE_PRICE} €</p>}
        </div>
      </div>

      <label className="block">
        <span className="mb-1 block text-xs font-semibold uppercase tracking-widest text-slate-400">
          Département (optionnel)
        </span>
        <input
          type="text"
          {...register("preferred_department")}
          placeholder="75"
          maxLength={3}
          className="w-24 rounded-sm border px-3 py-2.5 text-sm outline-none focus:border-ra-amber"
          style={{
            border: "0.5px solid rgba(196,160,80,0.3)",
            background: "#fff",
          }}
        />
      </label>
    </div>
  );
}

// ─── Step 4: Bénéficiaires ────────────────────────────────────────────────────

const BENEFICIARY_TYPES = [
  { value: "heir", label: "Héritier réservataire" },
  { value: "universal_legatee", label: "Légataire universel" },
  { value: "specific_legatee", label: "Légataire particulier" },
  { value: "residual_legatee", label: "Légataire résiduel" },
];

function Step4() {
  const {
    control,
    register,
    watch,
    formState: { errors },
  } = useFormContext<WizardValues>();
  const vaultType = watch("vault_type");
  const { fields, append, remove } = useFieldArray({
    control,
    name: "beneficiaries",
  });

  const arrayError =
    errors.beneficiaries && !Array.isArray(errors.beneficiaries)
      ? (errors.beneficiaries as { message?: string }).message
      : null;

  return (
    <div>
      <h2
        className="mb-2 text-xl font-medium text-ra-forest sm:text-2xl"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
      >
        Désignez vos bénéficiaires
      </h2>
      <p className="mb-6 text-sm text-slate-500">
        Ajoutez au moins un bénéficiaire. Vous pourrez en ajouter d&apos;autres
        depuis votre tableau de bord.
      </p>

      <div className="space-y-3">
        {fields.map((field, i) => {
          const fieldErrors = Array.isArray(errors.beneficiaries)
            ? errors.beneficiaries[i]
            : undefined;
          return (
            <div
              key={field.id}
              className="rounded-sm p-4"
              style={{
                background: "#f9f6f0",
                border: "0.5px solid rgba(196,160,80,0.2)",
              }}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                  Bénéficiaire {i + 1}
                </span>
                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    className="text-xs text-slate-400 transition-colors hover:text-red-500"
                  >
                    Supprimer
                  </button>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-400">
                    Nom complet *
                  </span>
                  <input
                    type="text"
                    {...register(`beneficiaries.${i}.name`)}
                    placeholder="Marie Dupont"
                    className="w-full rounded-sm border px-3 py-2 text-sm outline-none focus:border-ra-amber"
                    style={{
                      border: "0.5px solid rgba(196,160,80,0.3)",
                      background: "#fff",
                    }}
                  />
                  {fieldErrors?.name && (
                    <p className="mt-0.5 text-xs text-red-500">
                      {fieldErrors.name.message}
                    </p>
                  )}
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-400">
                    Email (optionnel)
                  </span>
                  <input
                    type="email"
                    {...register(`beneficiaries.${i}.email`)}
                    placeholder="marie@exemple.fr"
                    className="w-full rounded-sm border px-3 py-2 text-sm outline-none focus:border-ra-amber"
                    style={{
                      border: "0.5px solid rgba(196,160,80,0.3)",
                      background: "#fff",
                    }}
                  />
                </label>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-400">
                    Qualité *
                  </span>
                  <select
                    {...register(`beneficiaries.${i}.beneficiary_type`)}
                    defaultValue="heir"
                    className="w-full rounded-sm border px-3 py-2 text-sm outline-none focus:border-ra-amber"
                    style={{
                      border: "0.5px solid rgba(196,160,80,0.3)",
                      background: "#fff",
                    }}
                  >
                    {BENEFICIARY_TYPES.map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-400">
                    Condition d&apos;accès
                  </span>
                  <select
                    {...register(`beneficiaries.${i}.condition_type`)}
                    className="w-full rounded-sm border px-3 py-2 text-sm outline-none focus:border-ra-amber"
                    style={{
                      border: "0.5px solid rgba(196,160,80,0.3)",
                      background: "#fff",
                    }}
                  >
                    {CONDITION_TYPES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() =>
          append({
            name: "",
            email: "",
            beneficiary_type: "heir",
            condition_type: CONDITION_DEFAULTS[vaultType] ?? "immediate",
          })
        }
        className="mt-3 flex items-center gap-1.5 text-sm font-medium text-ra-amber transition-opacity hover:opacity-80"
      >
        <span>+</span> Ajouter un bénéficiaire
      </button>

      {arrayError && (
        <p className="mt-2 text-xs text-red-500">{arrayError}</p>
      )}
    </div>
  );
}

// ─── Step (Actes) — legal-acts audit ──────────────────────────────────────────
// Two acts are generated free as templates (legal without a notaire); the rest
// require a notaire and are surfaced with their tariff, routed to Plénitude.
// Money note: acts are captured as intent only. The bundled Stripe Connect
// charge to the notaire is flag-gated and built post-CSN-déontologie clearance.

type LegalAct = {
  id: string;
  name: string;
  kind: "template" | "notaire";
  tarif: string;
  tarifNote?: string;
  desc: string;
};

const LEGAL_ACTS: LegalAct[] = [
  {
    id: "testament_olographe",
    name: "Testament olographe",
    kind: "template",
    tarif: "Gratuit · inclus",
    desc: "Nous générons votre modèle personnalisé selon votre situation familiale. Vous le recopiez à la main et le déposez dans votre coffre.",
  },
  {
    id: "clause_av",
    name: "Clause bénéficiaire assurance-vie",
    kind: "template",
    tarif: "Gratuit · inclus",
    desc: "Nous générons votre clause personnalisée. Vous l'envoyez à votre assureur par recommandé et déposez la confirmation.",
  },
  {
    id: "testament_authentique",
    name: "Testament authentique",
    kind: "notaire",
    tarif: "135 €",
    tarifNote: "tarif réglementé",
    desc: "Rédigé par votre notaire, valeur probante maximale, enregistré au FCDDV.",
  },
  {
    id: "donation_epoux",
    name: "Donation entre époux",
    kind: "notaire",
    tarif: "200 – 400 €",
    tarifNote: "tarif libre selon l'étude",
    desc: "Protège votre conjoint au-delà de la réserve légale. Acte notarié obligatoire.",
  },
  {
    id: "donation_partage",
    name: "Donation-partage",
    kind: "notaire",
    tarif: "Sur devis",
    tarifNote: "proportionnel aux biens transmis",
    desc: "Transmission de votre vivant avec gel de la valeur fiscale. Acte notarié.",
  },
  {
    id: "mpf_notarie",
    name: "Mandat de protection future (notarié)",
    kind: "notaire",
    tarif: "150 – 300 €",
    tarifNote: "tarif libre",
    desc: "Désigne qui gère vos affaires si vous devenez incapable. Pouvoirs étendus.",
  },
  {
    id: "sci",
    name: "SCI familiale",
    kind: "notaire",
    tarif: "Sur devis",
    tarifNote: "selon votre patrimoine",
    desc: "Structure juridique pour une transmission immobilière optimisée. Acte notarié et frais d'immatriculation.",
  },
];

function ActCard({
  act,
  selected,
  onToggle,
}: {
  act: LegalAct;
  selected: boolean;
  onToggle?: () => void;
}) {
  const isTemplate = act.kind === "template";
  const active = isTemplate || selected;
  return (
    <div
      className="rounded-sm p-4"
      style={{
        background: active ? "#131f0d" : "#f9f6f0",
        border: active ? "1px solid #c4a050" : "0.5px solid rgba(196,160,80,0.25)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p className="text-sm font-semibold" style={{ color: active ? "#e8d9b0" : "#0f1a0a" }}>
              {act.name}
            </p>
            <span className="text-xs font-bold" style={{ color: active ? "#c4a050" : "#0f1a0a" }}>
              {act.tarif}
            </span>
            {act.tarifNote && (
              <span className="text-xs" style={{ color: active ? "rgba(232,217,176,0.5)" : "#94a3b8" }}>
                {act.tarifNote}
              </span>
            )}
          </div>
          <p
            className="mt-1 text-xs leading-relaxed"
            style={{ color: active ? "rgba(232,217,176,0.62)" : "#64748b" }}
          >
            {act.desc}
          </p>
        </div>
        {isTemplate ? (
          <span
            className="flex-shrink-0 rounded px-2 py-1 text-xs font-semibold"
            style={{ background: "rgba(196,160,80,0.25)", color: "#e8d9b0" }}
          >
            Inclus
          </span>
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={selected}
            aria-label={act.name}
            onClick={onToggle}
            className="relative mt-0.5 h-6 w-11 flex-shrink-0 rounded-full transition-[background-color] duration-200 active:scale-95"
            style={{ background: selected ? "#c4a050" : "rgba(196,160,80,0.3)" }}
          >
            <span
              className="absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200"
              style={{ transform: selected ? "translateX(22px)" : "translateX(4px)" }}
            />
          </button>
        )}
      </div>
    </div>
  );
}

function ActsStep({
  selectedActs,
  onToggleAct,
}: {
  selectedActs: Set<string>;
  onToggleAct: (id: string) => void;
}) {
  const templates = LEGAL_ACTS.filter((a) => a.kind === "template");
  const notaireActs = LEGAL_ACTS.filter((a) => a.kind === "notaire");
  return (
    <div>
      <h2
        className="mb-2 text-xl font-medium text-ra-forest sm:text-2xl"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
      >
        Vos actes juridiques
      </h2>
      <p className="mb-6 text-sm leading-relaxed text-slate-500">
        Deux modèles sont générés gratuitement selon votre situation. Les actes qui
        nécessitent un notaire sont rédigés en étude, au tarif indiqué, avec l&apos;option
        Plénitude.
      </p>

      <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
        Inclus dans votre coffre
      </p>
      <div className="mb-6 space-y-3">
        {templates.map((act) => (
          <ActCard key={act.id} act={act} selected />
        ))}
      </div>

      <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
        Avec l&apos;option Plénitude — rédigés par votre notaire
      </p>
      <div className="space-y-3">
        {notaireActs.map((act) => (
          <ActCard
            key={act.id}
            act={act}
            selected={selectedActs.has(act.id)}
            onToggle={() => onToggleAct(act.id)}
          />
        ))}
      </div>

      <p className="mt-4 text-xs leading-relaxed text-slate-500">
        Ces actes sont facturés séparément par votre notaire, au tarif indiqué.
        RestAssured ne perçoit rien sur les actes.
      </p>
    </div>
  );
}

// ─── Password strength meter ───────────────────────────────────────────────────

function _passwordLevel(pw: string): 0 | 1 | 2 | 3 {
  if (pw.length === 0) return 0;
  let score = 0;
  if (pw.length >= 12) score++;
  if (pw.length >= 16) score++;
  if (/[a-z]/.test(pw)) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^a-zA-Z0-9]/.test(pw)) score++;
  if (score >= 6) return 3;
  if (score >= 4) return 2;
  if (score >= 2) return 1;
  return 0;
}

const _STRENGTH_META: Array<{ label: string; color: string }> = [
  { label: "Faible", color: "#ef4444" },
  { label: "Moyen", color: "#f59e0b" },
  { label: "Bon", color: "#22c55e" },
  { label: "Fort", color: "#16a34a" },
];

function PasswordStrengthBar({ password }: { password: string }) {
  if (!password) return null;
  const level = _passwordLevel(password);
  const { label, color } = _STRENGTH_META[level];
  return (
    <div className="mt-2" aria-label={`Force du mot de passe : ${label}`}>
      <div className="flex gap-1">
        {([0, 1, 2, 3] as const).map((i) => (
          <div
            key={i}
            className="h-1 flex-1 rounded-full"
            style={{ background: i <= level ? color : "rgba(196,160,80,0.15)" }}
          />
        ))}
      </div>
      <p className="mt-1 text-xs font-semibold" style={{ color }}>
        {label}
      </p>
    </div>
  );
}

// ─── Step 5: Key ceremony ─────────────────────────────────────────────────────

function Step5({
  ceremonyState,
  password,
  onPasswordChange,
  confirm,
  onConfirmChange,
  passwordError,
}: {
  ceremonyState: "idle" | "running" | "done" | "error";
  password: string;
  onPasswordChange: (v: string) => void;
  confirm: string;
  onConfirmChange: (v: string) => void;
  passwordError: string | null;
}) {
  const inputStyle = {
    border: "0.5px solid rgba(196,160,80,0.3)",
    background: "#fff",
  };

  return (
    <div>
      <h2
        className="mb-2 text-xl font-medium text-ra-forest sm:text-2xl"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
      >
        Sécurisez votre coffre
      </h2>
      <p className="mb-2 text-sm leading-relaxed text-slate-500">
        Choisissez un mot de passe fort pour chiffrer votre clé maîtresse.
        Ce mot de passe n&apos;est <strong>jamais</strong> transmis à nos serveurs —
        seul vous pouvez ouvrir votre coffre. Notez-le dans un endroit sûr.
      </p>
      <div
        className="mb-5 rounded-sm p-3 text-xs leading-relaxed"
        style={{
          background: "#fdf8ef",
          border: "0.5px solid rgba(196,160,80,0.3)",
          color: "#64480a",
        }}
      >
        ⚠ Si vous perdez ce mot de passe, vous aurez besoin de votre notaire
        et de votre héritier désigné pour reconstituer votre clé (protocole 2/3).
      </div>

      {(ceremonyState === "idle" || ceremonyState === "error") && (
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-widest text-slate-400">
              Mot de passe du coffre
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              placeholder="Minimum 12 caractères"
              autoComplete="new-password"
              className="w-full rounded-sm border px-3 py-2.5 text-sm outline-none focus:border-ra-amber"
              style={inputStyle}
            />
            <PasswordStrengthBar password={password} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-widest text-slate-400">
              Confirmer le mot de passe
            </span>
            <input
              type="password"
              value={confirm}
              onChange={(e) => onConfirmChange(e.target.value)}
              placeholder="Répétez le mot de passe"
              autoComplete="new-password"
              className="w-full rounded-sm border px-3 py-2.5 text-sm outline-none focus:border-ra-amber"
              style={inputStyle}
            />
          </label>
          {passwordError && (
            <p className="text-xs text-red-500">{passwordError}</p>
          )}
        </div>
      )}

      {ceremonyState === "running" && (
        <div
          className="flex items-center gap-3 rounded-sm p-4 text-sm"
          style={{
            background: "#f0f9f0",
            border: "0.5px solid rgba(15,26,10,0.15)",
            color: "#0f1a0a",
          }}
        >
          <span className="animate-spin inline-block">⚙</span>
          Génération des clés cryptographiques…
        </div>
      )}
      {ceremonyState === "done" && (
        <div
          className="flex items-center gap-3 rounded-sm p-4 text-sm"
          style={{
            background: "#f0f9f0",
            border: "0.5px solid rgba(15,26,10,0.15)",
            color: "#0f1a0a",
          }}
        >
          ✓ Cérémonie terminée — redirection…
        </div>
      )}
    </div>
  );
}

// ─── Wizard shell ─────────────────────────────────────────────────────────────

function VaultWizard() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [vaultId, setVaultId] = useState<string | null>(null);
  const [ceremonyState, setCeremonyState] = useState<"idle" | "running" | "done" | "error">("idle");
  const [ceremonyPassword, setCeremonyPassword] = useState("");
  const [ceremonyConfirm, setCeremonyConfirm] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  // Contextual add-on intent (captured in Step 3, settled later — not charged in-wizard).
  // Prefilled from the /commencer recommendation wizard via ?plenitude=1.
  const [plenitude, setPlenitude] = useState(searchParams.get("plenitude") === "1");
  const [concierge, setConcierge] = useState(false);
  // Selected notaire acts (intent only). Choosing one implies Plénitude. The
  // bundled Stripe Connect charge to the notaire is flag-gated, post-clearance.
  const [selectedActs, setSelectedActs] = useState<Set<string>>(new Set());
  function toggleAct(id: string) {
    setSelectedActs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else {
        next.add(id);
        setPlenitude(true);
      }
      return next;
    });
  }

  const presetType = searchParams.get("type") as ConsumerVaultType | null;
  const validPreset =
    presetType && CONSUMER_VAULT_TYPES.includes(presetType) ? presetType : undefined;

  const methods = useForm<WizardValues>({
    resolver: zodResolver(wizardSchema),
    defaultValues: {
      vault_type: validPreset,
      co_owner_email: "",
      mandate_type: "",
      preferred_department: "",
      beneficiaries: [],
    },
  });

  const { trigger, getValues, setError } = methods;

  async function goNext() {
    if (step === 6) {
      setPasswordError(null);
      if (ceremonyPassword.length < 12) {
        setPasswordError("Le mot de passe doit contenir au moins 12 caractères.");
        return;
      }
      if (ceremonyPassword !== ceremonyConfirm) {
        setPasswordError("Les mots de passe ne correspondent pas.");
        return;
      }
      await handleCeremony();
      return;
    }

    if (step === 5) {
      const beneficiaries = getValues("beneficiaries");
      if (!beneficiaries || beneficiaries.length === 0) {
        setError("beneficiaries", {
          type: "manual",
          message: "Ajoutez au moins un bénéficiaire",
        });
        return;
      }
      await handleVaultCreate();
      return;
    }

    const fieldsToValidate = STEP_FIELDS[step];
    const valid =
      fieldsToValidate.length === 0 || (await trigger(fieldsToValidate));
    if (!valid) return;

    setDirection(1);
    setStep((s) => s + 1);
  }

  function goBack() {
    if (step === 6) return; // cannot go back after vault is created
    setDirection(-1);
    setStep((s) => s - 1);
  }

  async function handleVaultCreate() {
    const values = getValues();
    setSubmitting(true);
    setSubmitError(null);
    try {
      const payload: Record<string, unknown> = {
        vault_type: values.vault_type,
      };
      if (values.beneficiaries?.length) {
        payload.beneficiaries = values.beneficiaries.map((b) => ({
          name: b.name,
          email: b.email ?? "",
          beneficiary_type: b.beneficiary_type,
          condition_type: b.condition_type,
        }));
      }
      const res = await apiFetch(`${API_BASE}/api/v1/vaults/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          (body as { detail?: string }).detail ?? `Erreur ${res.status}`
        );
      }
      const data = (await res.json()) as { id: string };
      setVaultId(data.id);
      setDirection(1);
      setStep(6);
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : "Une erreur est survenue."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCeremony() {
    if (!vaultId) return;
    setSubmitting(true);
    setSubmitError(null);
    setCeremonyState("running");
    try {
      const salt = randomBytes(16);
      await runKeyCeremony({
        vaultId,
        dak: { kind: "argon2id", password: ceremonyPassword, salt },
        apiBase: `${API_BASE}/api/v1`,
      });
      // Zero the password from state after use — best-effort (GC may retain copies)
      setCeremonyPassword("");
      setCeremonyConfirm("");

      const res = await apiFetch(
        `${API_BASE}/api/v1/vaults/${vaultId}/ceremony/complete/`,
        { method: "POST" }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          (body as { detail?: string }).detail ?? `Erreur ${res.status}`
        );
      }
      setCeremonyState("done");
      router.replace("/dashboard");
    } catch (err: unknown) {
      setCeremonyState("error");
      setSubmitError(
        err instanceof Error ? err.message : "Une erreur est survenue."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const slideVariants = {
    enter: (d: number) => ({ x: d > 0 ? 48 : -48, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (d: number) => ({ x: d > 0 ? -48 : 48, opacity: 0 }),
  };

  return (
    <main className="flex min-h-screen flex-col bg-ra-parchment">
      {/* Header */}
      <header
        className="flex w-full items-center justify-between px-6 py-4"
        style={{
          background: "#0f1a0a",
          borderBottom: "0.5px solid rgba(196,160,80,0.2)",
        }}
      >
        <span
          className="text-base font-semibold tracking-wide"
          style={{
            fontFamily: "var(--font-cormorant), Georgia, serif",
            color: "#e8d9b0",
            letterSpacing: "0.04em",
          }}
        >
          Rest<span style={{ color: "#c4a050" }}>Assured</span>
        </span>
        <span
          className="text-xs"
          style={{ color: "rgba(232,217,176,0.4)" }}
        >
          Étape {step} / 6
        </span>
      </header>

      {/* Progress bar */}
      <div
        className="h-0.5 w-full"
        style={{ background: "rgba(196,160,80,0.15)" }}
      >
        <div
          className="h-full transition-[width] duration-500"
          style={{ width: `${(step / 6) * 100}%`, background: "#c4a050" }}
        />
      </div>

      {/* Step pills */}
      <div className="mx-auto w-full max-w-2xl px-4 pt-6 sm:px-6">
        <div className="flex items-center gap-2">
          {STEP_LABELS.map((label, i) => {
            const n = i + 1;
            const active = n === step;
            const done = n < step;
            return (
              <div key={n} className="flex items-center gap-1.5">
                {i > 0 && (
                  <div
                    className="h-px w-4 flex-shrink-0"
                    style={{
                      background: done
                        ? "#c4a050"
                        : "rgba(196,160,80,0.2)",
                    }}
                  />
                )}
                <div
                  className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold"
                  style={
                    done
                      ? { background: "#c4a050", color: "#0f1a0a" }
                      : active
                      ? {
                          background: "#0f1a0a",
                          color: "#c4a050",
                          border: "1.5px solid #c4a050",
                        }
                      : {
                          background: "transparent",
                          color: "rgba(196,160,80,0.3)",
                          border: "0.5px solid rgba(196,160,80,0.2)",
                        }
                  }
                >
                  {done ? "✓" : n}
                </div>
                <span
                  className="hidden text-xs font-medium sm:block"
                  style={{
                    color: active
                      ? "#0f1a0a"
                      : done
                      ? "#c4a050"
                      : "rgba(100,116,139,0.6)",
                  }}
                >
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step content */}
      <FormProvider {...methods}>
        <div className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6">
          <div
            className="overflow-hidden rounded-sm bg-white p-6 shadow-sm"
            style={{ border: "0.5px solid rgba(196,160,80,0.15)" }}
          >
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={step}
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ type: "spring", stiffness: 50, damping: 18 }}
              >
                {step === 1 && <Step1 />}
                {step === 2 && <Step2 />}
                {step === 3 && (
                  <Step3
                    plenitude={plenitude}
                    onPlenitudeChange={setPlenitude}
                    concierge={concierge}
                    onConciergeChange={setConcierge}
                  />
                )}
                {step === 4 && <ActsStep selectedActs={selectedActs} onToggleAct={toggleAct} />}
                {step === 5 && <Step4 />}
                {step === 6 && (
                  <Step5
                    ceremonyState={ceremonyState}
                    password={ceremonyPassword}
                    onPasswordChange={setCeremonyPassword}
                    confirm={ceremonyConfirm}
                    onConfirmChange={setCeremonyConfirm}
                    passwordError={passwordError}
                  />
                )}
              </motion.div>
            </AnimatePresence>

            {submitError && (
              <p
                className="mt-4 rounded-sm p-3 text-xs text-red-600"
                style={{
                  background: "rgba(239,68,68,0.08)",
                  border: "0.5px solid rgba(239,68,68,0.25)",
                }}
              >
                {submitError}
              </p>
            )}

            {/* Navigation */}
            <div className="mt-8 flex items-center justify-between gap-4">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={goBack}
                  disabled={submitting}
                  className="text-sm font-medium transition-opacity hover:opacity-70 disabled:opacity-40"
                  style={{ color: "#64748b" }}
                >
                  ← Retour
                </button>
              ) : (
                <div />
              )}
              <button
                type="button"
                onClick={goNext}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] disabled:opacity-50"
              >
                {submitting
                  ? (step === 6 ? "Génération des clés…" : "Création en cours…")
                  : step === 6
                  ? "Sécuriser mon coffre →"
                  : step === 5
                  ? "Créer mon coffre →"
                  : "Continuer →"}
              </button>
            </div>
          </div>
        </div>
      </FormProvider>
    </main>
  );
}

// ─── Page export ──────────────────────────────────────────────────────────────

export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-ra-parchment">
          <div className="text-sm text-slate-400">Chargement…</div>
        </main>
      }
    >
      <VaultWizard />
    </Suspense>
  );
}
