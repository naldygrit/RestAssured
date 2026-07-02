"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useForm, FormProvider, useFormContext, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { apiFetch } from "@/lib/api";
import { CONDITION_DEFAULTS } from "@restassured/types";
import { randomBytes } from "@restassured/crypto";
import { runKeyCeremony } from "@/lib/ceremony";
import { LangToggle } from "@/components/LangToggle";

// ─── Schema ───────────────────────────────────────────────────────────────────

const CONSUMER_VAULT_TYPES = ["solo", "a_deux", "proche"] as const;
type ConsumerVaultType = (typeof CONSUMER_VAULT_TYPES)[number];

const CONDITION_TYPES = [
  { value: "immediate", labelKey: "immediate" },
  { value: "after_second_death", labelKey: "afterSecondDeath" },
  { value: "after_delay_days", labelKey: "afterDelayDays" },
  { value: "on_incapacity", labelKey: "onIncapacity" },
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
  notaire_mode: z.enum(["directory", "own"]).optional(),
  notaire_id: z.string().optional(),
  own_notaire_email: z.string().optional(),
  beneficiaries: z.array(beneficiarySchema),
});

type WizardValues = z.infer<typeof wizardSchema>;

const STEP_FIELDS: Record<number, (keyof WizardValues)[]> = {
  1: ["vault_type"],
  2: ["co_owner_email", "mandate_type"],
  3: ["preferred_department", "notaire_mode", "notaire_id", "own_notaire_email"],
  4: [],
  5: ["beneficiaries"],
};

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
    price: "179 €",
    urgent: false,
  },
  {
    value: "a_deux" as const,
    price: "299 €",
    urgent: true,
  },
  {
    value: "proche" as const,
    price: "349 €",
    urgent: false,
  },
];

function Step1() {
  const t = useTranslations("wizard");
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
        {t("step1.title")}
      </h2>
      <p className="mb-6 text-sm text-slate-500">
        {t("step1.subtitle")}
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
                  {t("step1.urgentBadge")}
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
                {t(`vaultTypes.${opt.value}.tier`)}
              </p>
              <p
                className="mb-1 text-base font-medium"
                style={{
                  fontFamily: "var(--font-playfair), Georgia, serif",
                  color: isSelected ? "#e8d9b0" : "#0f1a0a",
                }}
              >
                {t(`vaultTypes.${opt.value}.name`)}
              </p>
              <p
                className="mb-3 text-xs leading-relaxed"
                style={{
                  color: isSelected ? "rgba(232,217,176,0.6)" : "#64748b",
                }}
              >
                {t(`vaultTypes.${opt.value}.desc`)}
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
                  {t("step1.oneTime")}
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
  { value: "habilitation_familiale", labelKey: "habilitationFamiliale" },
  { value: "tutelle", labelKey: "tutelle" },
  { value: "curatelle", labelKey: "curatelle" },
  { value: "mpf", labelKey: "mpf" },
  { value: "sauvegarde", labelKey: "sauvegarde" },
];

function Step2() {
  const t = useTranslations("wizard");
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
          {t("step2.deux.title")}
        </h2>
        <p className="mb-6 text-sm text-slate-500">
          {t("step2.deux.subtitle")}
        </p>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-widest text-slate-400">
            {t("step2.deux.coOwnerEmailLabel")}
          </span>
          <input
            type="email"
            {...register("co_owner_email")}
            placeholder={t("step2.deux.coOwnerEmailPlaceholder")}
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
          {t("step2.proche.title")}
        </h2>
        <p className="mb-6 text-sm text-slate-500">
          {t("step2.proche.subtitle")}
        </p>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-widest text-slate-400">
            {t("step2.proche.mandateLabel")}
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
              {t("step2.proche.mandatePlaceholder")}
            </option>
            {MANDATE_TYPES.map((m) => (
              <option key={m.value} value={m.value}>
                {t(`mandateTypes.${m.labelKey}`)}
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
        {t("step2.solo.title")}
      </h2>
      <p className="mb-4 text-sm leading-relaxed text-slate-500">
        {t("step2.solo.subtitle")}
      </p>
      <div
        className="rounded-sm p-4 text-sm"
        style={{
          background: "#f0f9f0",
          border: "0.5px solid rgba(15,26,10,0.15)",
          color: "#0f1a0a",
        }}
      >
        {t("step2.solo.note")}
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
  const t = useTranslations("wizard");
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
            {t("common.included")}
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

type DirectoryNotaire = {
  id: string;
  display_name: string;
  city: string;
  departement: string;
  is_plenitude_capable: boolean;
};

// Notaire selection — powers BOTH seed funnels: pick a partner from the neutral
// directory (D2C), or bring your own notaire (which onboards a new notaire).
function NotairePicker() {
  const t = useTranslations("wizard");
  const { watch, setValue, register, formState } = useFormContext<WizardValues>();
  const mode = watch("notaire_mode") ?? "directory";
  const modeError = formState.errors.notaire_mode?.message;
  const selectedId = watch("notaire_id");
  const [list, setList] = useState<DirectoryNotaire[]>([]);
  const [city, setCity] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "directory") return;
    let cancelled = false;
    // Debounce: the city filter updates per keystroke, so wait for a pause
    // before hitting the directory API (avoids a request per character).
    const handle = setTimeout(() => {
      setLoading(true);
      setError(null);
      const url = `${API_BASE}/api/v1/notaires/directory/${city ? `?city=${encodeURIComponent(city)}` : ""}`;
      apiFetch(url)
        .then(async (res) => {
          if (!res.ok) throw new Error(String(res.status));
          const data = (await res.json()) as { results?: DirectoryNotaire[] };
          if (!cancelled) setList(data.results ?? []);
        })
        .catch(() => {
          if (!cancelled) setError(t("step3.notaire.loadError"));
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
    // `t` is intentionally excluded: it is only used for a static error string
    // and must not re-trigger the directory fetch on re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, city]);

  const modeBtn = (m: "directory" | "own", label: string) => (
    <button
      type="button"
      onClick={() => {
        setValue("notaire_mode", m);
        if (m !== "directory") setValue("notaire_id", "");
      }}
      className="rounded-sm px-3 py-1.5 text-xs font-semibold"
      style={{
        border: "0.5px solid rgba(196,160,80,0.4)",
        background: mode === m ? "#0f1a0a" : "#fff",
        color: mode === m ? "#e8d9b0" : "#0f1a0a",
      }}
    >
      {label}
    </button>
  );

  return (
    <div>
      <span className="mb-2 block text-xs font-semibold uppercase tracking-widest text-slate-400">
        {t("step3.notaire.label")}
      </span>
      <div className="mb-3 flex flex-wrap gap-2">
        {modeBtn("directory", t("step3.notaire.modeDirectory"))}
        {modeBtn("own", t("step3.notaire.modeOwn"))}
      </div>
      {modeError && <p className="mb-2 text-xs text-red-500">{modeError}</p>}

      {mode === "directory" && (
        <div className="space-y-2">
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder={t("step3.notaire.cityPlaceholder")}
            className="w-full rounded-sm border px-3 py-2 text-sm outline-none focus:border-ra-amber"
            style={{ border: "0.5px solid rgba(196,160,80,0.3)", background: "#fff" }}
          />
          {loading && <p className="text-xs text-slate-400">{t("step3.notaire.loading")}</p>}
          {error && <p className="text-xs text-red-500">{error}</p>}
          {!loading && !error && list.length === 0 && (
            <p className="text-xs text-slate-400">{t("step3.notaire.empty")}</p>
          )}
          <div className="max-h-56 space-y-2 overflow-y-auto">
            {list.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  setValue("notaire_id", n.id);
                  setValue("notaire_mode", "directory");
                }}
                className="block w-full rounded-sm p-3 text-left text-sm"
                style={{
                  border: `0.5px solid ${selectedId === n.id ? "#0f1a0a" : "rgba(196,160,80,0.3)"}`,
                  background: selectedId === n.id ? "#f0f9f0" : "#fff",
                }}
              >
                <span className="font-semibold text-ra-forest">{n.display_name}</span>
                <span className="ml-2 text-xs text-slate-400">
                  {n.city} · {n.departement}
                </span>
                {n.is_plenitude_capable && (
                  <span className="ml-2 text-xs" style={{ color: "#c4a050" }}>
                    Plénitude
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === "own" && (
        <div>
          <input
            type="email"
            {...register("own_notaire_email")}
            placeholder={t("step3.notaire.ownPlaceholder")}
            className="w-full rounded-sm border px-3 py-2.5 text-sm outline-none focus:border-ra-amber"
            style={{ border: "0.5px solid rgba(196,160,80,0.3)", background: "#fff" }}
          />
          <p className="mt-1 text-xs text-slate-400">{t("step3.notaire.ownHint")}</p>
        </div>
      )}
    </div>
  );
}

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
  const t = useTranslations("wizard");
  const { watch } = useFormContext<WizardValues>();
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
        {t("step3.title")}
      </h2>
      <p className="mb-6 text-sm leading-relaxed text-slate-500">
        {t("step3.intro")}
      </p>
      <div
        className="mb-6 rounded-sm p-4 text-sm leading-relaxed"
        style={{
          background: "#fdf8ef",
          border: "0.5px solid rgba(196,160,80,0.3)",
          color: "#64480a",
        }}
      >
        {t("step3.assignNote")}
      </div>
      {/* Renforcez votre accompagnement — contextual add-ons, captured as intent */}
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold text-ra-forest">
          {t("step3.addOnsHeading")}
        </p>
        <span className="text-xs text-slate-400">
          {t("step3.addOnsNote")}
        </span>
      </div>
      <div className="mb-4 space-y-3">
        <AddOnToggle
          active={effectivePlenitude}
          onToggle={() => onPlenitudeChange(!plenitude)}
          locked={isProche}
          title={t("step3.plenitude.title")}
          price={`+${PLENITUDE_PRICE} €`}
          desc={t("step3.plenitude.desc")}
          rec={
            isProche
              ? t("step3.plenitude.recProche")
              : t("step3.plenitude.rec")
          }
        />
        <AddOnToggle
          active={concierge}
          onToggle={() => onConciergeChange(!concierge)}
          title={t("step3.concierge.title")}
          price={`+${CONCIERGE_PRICE} €`}
          desc={t("step3.concierge.desc")}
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
            {t("step3.totalLabel")}
          </p>
          <p
            className="text-2xl font-bold"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "#c4a050" }}
          >
            {total} €
          </p>
        </div>
        <div className="text-right text-xs leading-relaxed" style={{ color: "rgba(232,217,176,0.6)" }}>
          <p>{t("step3.totalVault", { price: base })}</p>
          {effectivePlenitude && <p>{t("step3.totalPlenitude", { price: PLENITUDE_PRICE })}</p>}
          {concierge && <p>{t("step3.totalConcierge", { price: CONCIERGE_PRICE })}</p>}
        </div>
      </div>

      <NotairePicker />
    </div>
  );
}

// ─── Step 4: Bénéficiaires ────────────────────────────────────────────────────

const BENEFICIARY_TYPES = [
  { value: "heir", labelKey: "heir" },
  { value: "universal_legatee", labelKey: "universalLegatee" },
  { value: "specific_legatee", labelKey: "specificLegatee" },
  { value: "residual_legatee", labelKey: "residualLegatee" },
];

function Step4() {
  const t = useTranslations("wizard");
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
        {t("step4.title")}
      </h2>
      <p className="mb-6 text-sm text-slate-500">
        {t("step4.subtitle")}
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
                  {t("step4.beneficiaryN", { n: i + 1 })}
                </span>
                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    className="text-xs text-slate-400 transition-colors hover:text-red-500"
                  >
                    {t("step4.remove")}
                  </button>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-400">
                    {t("step4.fullNameLabel")}
                  </span>
                  <input
                    type="text"
                    {...register(`beneficiaries.${i}.name`)}
                    placeholder={t("step4.fullNamePlaceholder")}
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
                    {t("step4.emailLabel")}
                  </span>
                  <input
                    type="email"
                    {...register(`beneficiaries.${i}.email`)}
                    placeholder={t("step4.emailPlaceholder")}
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
                    {t("step4.qualityLabel")}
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
                        {t(`beneficiaryTypes.${b.labelKey}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs text-slate-400">
                    {t("step4.conditionLabel")}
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
                        {t(`conditionTypes.${c.labelKey}`)}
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
        <span>+</span> {t("step4.addBeneficiary")}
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
  kind: "template" | "notaire";
  // Numeric tariff string (kept verbatim) OR null when the tariff is a
  // translatable phrase resolved via t(`acts.${id}.tarif`).
  tarif: string | null;
  hasTarifNote?: boolean;
};

const LEGAL_ACTS: LegalAct[] = [
  {
    id: "testament_olographe",
    kind: "template",
    tarif: null,
  },
  {
    id: "clause_av",
    kind: "template",
    tarif: null,
  },
  {
    id: "testament_authentique",
    kind: "notaire",
    tarif: "135 €",
    hasTarifNote: true,
  },
  {
    id: "donation_epoux",
    kind: "notaire",
    tarif: "200 – 400 €",
    hasTarifNote: true,
  },
  {
    id: "donation_partage",
    kind: "notaire",
    tarif: null,
    hasTarifNote: true,
  },
  {
    id: "mpf_notarie",
    kind: "notaire",
    tarif: "150 – 300 €",
    hasTarifNote: true,
  },
  {
    id: "sci",
    kind: "notaire",
    tarif: null,
    hasTarifNote: true,
  },
];

function ActCard({
  act,
  selected,
  suggested,
  onToggle,
}: {
  act: LegalAct;
  selected: boolean;
  suggested?: boolean;
  onToggle?: () => void;
}) {
  const t = useTranslations("wizard");
  const isTemplate = act.kind === "template";
  const active = isTemplate || selected;
  const actName = t(`acts.${act.id}.name`);
  const tarifText = act.tarif ?? t(`acts.${act.id}.tarif`);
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
              {actName}
            </p>
            <span className="text-xs font-bold" style={{ color: active ? "#c4a050" : "#0f1a0a" }}>
              {tarifText}
            </span>
            {act.hasTarifNote && (
              <span className="text-xs" style={{ color: active ? "rgba(232,217,176,0.5)" : "#94a3b8" }}>
                {t(`acts.${act.id}.tarifNote`)}
              </span>
            )}
            {!isTemplate && suggested && (
              <span
                className="rounded-sm px-1.5 py-0.5 text-[0.55rem] font-semibold uppercase tracking-[0.12em]"
                style={{ background: "rgba(196,160,80,0.22)", color: active ? "#c4a050" : "#8a6a1c" }}
              >
                {t("acts.suggested")}
              </span>
            )}
          </div>
          <p
            className="mt-1 text-xs leading-relaxed"
            style={{ color: active ? "rgba(232,217,176,0.62)" : "#64748b" }}
          >
            {t(`acts.${act.id}.desc`)}
          </p>
        </div>
        {isTemplate ? (
          <span
            className="flex-shrink-0 rounded px-2 py-1 text-xs font-semibold"
            style={{ background: "rgba(196,160,80,0.25)", color: "#e8d9b0" }}
          >
            {t("common.included")}
          </span>
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={selected}
            aria-label={actName}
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
  suggestedActs,
  onToggleAct,
}: {
  selectedActs: Set<string>;
  suggestedActs: Set<string>;
  onToggleAct: (id: string) => void;
}) {
  const t = useTranslations("wizard");
  const templates = LEGAL_ACTS.filter((a) => a.kind === "template");
  const notaireActs = LEGAL_ACTS.filter((a) => a.kind === "notaire");
  return (
    <div>
      <h2
        className="mb-2 text-xl font-medium text-ra-forest sm:text-2xl"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
      >
        {t("acts.title")}
      </h2>
      <p className="mb-6 text-sm leading-relaxed text-slate-500">
        {t("acts.intro")}
      </p>

      <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
        {t("acts.includedHeading")}
      </p>
      <div className="mb-6 space-y-3">
        {templates.map((act) => (
          <ActCard key={act.id} act={act} selected />
        ))}
      </div>

      <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
        {t("acts.plenitudeHeading")}
      </p>
      <div className="space-y-3">
        {notaireActs.map((act) => (
          <ActCard
            key={act.id}
            act={act}
            selected={selectedActs.has(act.id)}
            suggested={suggestedActs.has(act.id)}
            onToggle={() => onToggleAct(act.id)}
          />
        ))}
      </div>

      <p className="mt-4 text-xs leading-relaxed text-slate-500">
        {t("acts.footnote")}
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

const _STRENGTH_META: Array<{ labelKey: string; color: string }> = [
  { labelKey: "weak", color: "#ef4444" },
  { labelKey: "fair", color: "#f59e0b" },
  { labelKey: "good", color: "#22c55e" },
  { labelKey: "strong", color: "#16a34a" },
];

function PasswordStrengthBar({ password }: { password: string }) {
  const t = useTranslations("wizard");
  if (!password) return null;
  const level = _passwordLevel(password);
  const { labelKey, color } = _STRENGTH_META[level];
  const label = t(`passwordStrength.${labelKey}`);
  return (
    <div className="mt-2" aria-label={t("step5.strengthAria", { label })}>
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
  shardCB64,
  onHandoffConfirmed,
}: {
  ceremonyState: "idle" | "running" | "done" | "handoff" | "error";
  password: string;
  onPasswordChange: (v: string) => void;
  confirm: string;
  onConfirmChange: (v: string) => void;
  passwordError: string | null;
  shardCB64: string | null;
  onHandoffConfirmed: () => void;
}) {
  const t = useTranslations("wizard");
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
        {t("step5.title")}
      </h2>
      <p className="mb-2 text-sm leading-relaxed text-slate-500">
        {t.rich("step5.intro", {
          strong: (chunks) => <strong>{chunks}</strong>,
        })}
      </p>
      <div
        className="mb-5 rounded-sm p-3 text-xs leading-relaxed"
        style={{
          background: "#fdf8ef",
          border: "0.5px solid rgba(196,160,80,0.3)",
          color: "#64480a",
        }}
      >
        {t("step5.recoveryWarning")}
      </div>

      {(ceremonyState === "idle" || ceremonyState === "error") && (
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-widest text-slate-400">
              {t("step5.passwordLabel")}
            </span>
            <input
              type="password"
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              placeholder={t("step5.passwordPlaceholder")}
              autoComplete="new-password"
              className="w-full rounded-sm border px-3 py-2.5 text-sm outline-none focus:border-ra-amber"
              style={inputStyle}
            />
            <PasswordStrengthBar password={password} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-widest text-slate-400">
              {t("step5.confirmLabel")}
            </span>
            <input
              type="password"
              value={confirm}
              onChange={(e) => onConfirmChange(e.target.value)}
              placeholder={t("step5.confirmPlaceholder")}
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
          {t("step5.generating")}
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
          {t("step5.done")}
        </div>
      )}

      {ceremonyState === "handoff" && shardCB64 && (
        <div className="space-y-4">
          <div
            className="rounded-sm p-3 text-xs leading-relaxed"
            style={{
              background: "#fdf8ef",
              border: "0.5px solid rgba(196,160,80,0.45)",
              color: "#64480a",
            }}
          >
            {t("step5.handoffWarning")}
          </div>
          <div>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-widest text-slate-400">
              {t("step5.handoffKeyLabel")}
            </span>
            <code
              className="block w-full break-all rounded-sm p-3 text-xs"
              style={{ background: "#f8fafc", border: "0.5px solid rgba(196,160,80,0.3)" }}
            >
              {shardCB64}
            </code>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(shardCB64)}
              className="rounded-sm px-4 py-2 text-sm font-semibold"
              style={{ border: "0.5px solid rgba(15,26,10,0.25)", color: "#0f1a0a" }}
            >
              {t("step5.handoffCopy")}
            </button>
            <a
              href={`data:text/plain;charset=utf-8,${encodeURIComponent(shardCB64)}`}
              download="restassured-cle-notaire.txt"
              className="rounded-sm px-4 py-2 text-sm font-semibold"
              style={{ border: "0.5px solid rgba(15,26,10,0.25)", color: "#0f1a0a" }}
            >
              {t("step5.handoffDownload")}
            </a>
          </div>
          <button
            type="button"
            onClick={onHandoffConfirmed}
            className="w-full rounded-sm px-4 py-3 text-sm font-semibold"
            style={{ background: "#0f1a0a", color: "#e8d9b0" }}
          >
            {t("step5.handoffConfirm")}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Wizard shell ─────────────────────────────────────────────────────────────

function VaultWizard() {
  const t = useTranslations("wizard");
  const searchParams = useSearchParams();
  const router = useRouter();
  // Re-key re-entry: the owner dashboard resets an abandoned Shard C hand-off
  // (ceremony/reset) then routes here with ?regenerate=<vaultId>. We skip vault
  // creation + the wizard steps (the vault + its notaire already exist) and jump
  // straight to the key ceremony for that vault.
  const regenerateVaultId = searchParams.get("regenerate");
  const isRegen = Boolean(regenerateVaultId);
  const [step, setStep] = useState(isRegen ? 6 : 1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [vaultId, setVaultId] = useState<string | null>(regenerateVaultId);
  const [ceremonyState, setCeremonyState] = useState<"idle" | "running" | "done" | "handoff" | "error">("idle");
  // Shard C (base64) surfaced ONCE for out-of-band delivery to the notaire.
  // Never sent to RA; cleared as soon as the owner confirms hand-off.
  const [shardCB64, setShardCB64] = useState<string | null>(null);
  const [ceremonyPassword, setCeremonyPassword] = useState("");
  const [ceremonyConfirm, setCeremonyConfirm] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  // Contextual add-on intent (captured in Step 3, settled later — not charged in-wizard).
  // Prefilled from the /commencer recommendation wizard via ?plenitude=1.
  const [plenitude, setPlenitude] = useState(searchParams.get("plenitude") === "1");
  const [concierge, setConcierge] = useState(false);
  // Suggested acts — triaged from the /commencer discovery answers (?property,
  // ?blended). Surfaced as a hint in the Actes step, never auto-selected.
  const suggestedActs = (() => {
    const s = new Set<string>();
    if (searchParams.get("property") === "1") { s.add("sci"); s.add("donation_partage"); }
    if (searchParams.get("blended") === "1") { s.add("donation_partage"); }
    // Donation entre époux is spouses-only — suggest it only when married.
    if (searchParams.get("married") === "1") { s.add("donation_epoux"); }
    return s;
  })();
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

  const { trigger, getValues, setError, clearErrors } = methods;

  async function goNext() {
    if (step === 6) {
      setPasswordError(null);
      if (ceremonyPassword.length < 12) {
        setPasswordError(t("errors.passwordTooShort"));
        return;
      }
      if (ceremonyPassword !== ceremonyConfirm) {
        setPasswordError(t("errors.passwordMismatch"));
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
          message: t("errors.atLeastOneBeneficiary"),
        });
        return;
      }
      await handleVaultCreate();
      return;
    }

    if (step === 3) {
      // Require a notaire — the 2-of-3 model needs a shard-C custodian, so it
      // cannot be deferred: either pick from the directory or invite your own.
      const mode = getValues("notaire_mode") ?? "directory";
      const missing =
        (mode === "directory" && !getValues("notaire_id")) ||
        (mode === "own" && !getValues("own_notaire_email"));
      if (missing) {
        setError("notaire_mode", {
          type: "manual",
          message: t("errors.notaireRequired"),
        });
        return;
      }
      clearErrors("notaire_mode");
      setDirection(1);
      setStep((s) => s + 1);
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
      // Notaire selection (both seed funnels). Directory pick → notaire_id is
      // assigned server-side. "Own" captures the email for hand-brokered notaire
      // onboarding (pilot). A notaire is required — no deferral.
      if (values.notaire_mode) payload.notaire_mode = values.notaire_mode;
      if (values.notaire_id) payload.notaire_id = values.notaire_id;
      if (values.notaire_mode === "own" && values.own_notaire_email) {
        payload.own_notaire_email = values.own_notaire_email;
      }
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
          (body as { detail?: string }).detail ?? t("errors.httpStatus", { status: res.status })
        );
      }
      const data = (await res.json()) as { id: string };
      setVaultId(data.id);
      setDirection(1);
      setStep(6);
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : t("errors.generic")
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
      const result = await runKeyCeremony({
        vaultId,
        dak: { kind: "argon2id", password: ceremonyPassword, salt },
        apiBase: `${API_BASE}/api/v1`,
      });
      // Zero the password from state after use — best-effort (GC may retain copies)
      setCeremonyPassword("");
      setCeremonyConfirm("");

      // Crypto is done: shard B and the C-hash are already escrowed inside
      // runKeyCeremony. Surface Shard C for out-of-band hand-off to the notaire
      // (SPEC §3.4) IMMEDIATELY — RA never held it, and it exists only in this
      // browser, so it must be shown before anything else can fail and lose it.
      setShardCB64(result.shardCB64);
      setCeremonyState("handoff");

      // Fire the attestation (emits the MEK_GENERATED / SHARD_A_STORED audit
      // events). It is idempotent and audit-only, so a failure must NOT discard
      // shard C or block the hand-off. There is NO server-side reconciliation
      // yet, so retry briefly rather than swallow a permanent audit gap.
      // TODO(backend): reconcile a missing ceremony attestation on dashboard load.
      let attested = false;
      for (let attempt = 0; attempt < 3 && !attested; attempt++) {
        try {
          const done = await apiFetch(
            `${API_BASE}/api/v1/vaults/${vaultId}/ceremony/complete/`,
            { method: "POST" }
          );
          attested = done.ok;
        } catch {
          /* transient network error — retry */
        }
      }
    } catch (err: unknown) {
      setCeremonyState("error");
      setSubmitError(
        err instanceof Error ? err.message : t("errors.generic")
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleHandoffConfirmed() {
    // Discard the local Shard C copy and finish — RA never had it.
    setShardCB64(null);
    setCeremonyState("done");
    router.replace("/dashboard");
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
        <div className="flex items-center gap-4">
          <span
            className="text-xs"
            style={{ color: "rgba(232,217,176,0.4)" }}
          >
            {isRegen ? t("nav.rekeyLabel") : t("nav.stepCounter", { step })}
          </span>
          <LangToggle tone="dark" />
        </div>
      </header>

      {/* Progress bar + step pills — hidden in re-key mode (single-step re-entry) */}
      {!isRegen && (
      <div
        className="h-0.5 w-full"
        style={{ background: "rgba(196,160,80,0.15)" }}
      >
        <div
          className="h-full transition-[width] duration-500"
          style={{ width: `${(step / 6) * 100}%`, background: "#c4a050" }}
        />
      </div>
      )}

      {/* Step pills */}
      {!isRegen && (
      <div className="mx-auto w-full max-w-2xl px-4 pt-6 sm:px-6">
        <div className="flex items-center gap-2">
          {(t.raw("stepLabels") as string[]).map((label, i) => {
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
      )}

      {/* Re-key context banner */}
      {isRegen && (
        <div className="mx-auto w-full max-w-2xl px-4 pt-8 sm:px-6">
          <div
            className="rounded-sm px-4 py-3 text-xs leading-relaxed"
            style={{ background: "rgba(196,160,80,0.1)", border: "0.5px solid rgba(196,160,80,0.3)", color: "#0f1a0a" }}
          >
            {t("rekey.banner")}
          </div>
        </div>
      )}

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
                {step === 4 && <ActsStep selectedActs={selectedActs} suggestedActs={suggestedActs} onToggleAct={toggleAct} />}
                {step === 5 && <Step4 />}
                {step === 6 && (
                  <Step5
                    ceremonyState={ceremonyState}
                    password={ceremonyPassword}
                    onPasswordChange={setCeremonyPassword}
                    confirm={ceremonyConfirm}
                    onConfirmChange={setCeremonyConfirm}
                    passwordError={passwordError}
                    shardCB64={shardCB64}
                    onHandoffConfirmed={handleHandoffConfirmed}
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
              {step > 1 && !isRegen ? (
                <button
                  type="button"
                  onClick={goBack}
                  disabled={submitting}
                  className="text-sm font-medium transition-opacity hover:opacity-70 disabled:opacity-40"
                  style={{ color: "#64748b" }}
                >
                  {t("nav.back")}
                </button>
              ) : isRegen && ceremonyState === "idle" ? (
                <button
                  type="button"
                  onClick={() => router.replace("/dashboard")}
                  disabled={submitting}
                  className="text-sm font-medium transition-opacity hover:opacity-70 disabled:opacity-40"
                  style={{ color: "#64748b" }}
                >
                  {t("nav.cancel")}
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
                  ? (step === 6 ? t("nav.generatingKeys") : t("nav.creating"))
                  : step === 6
                  ? t("nav.secureVault")
                  : step === 5
                  ? t("nav.createVault")
                  : t("nav.continue")}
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
  const t = useTranslations("wizard");
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-ra-parchment">
          <div className="text-sm text-slate-400">{t("common.loading")}</div>
        </main>
      }
    >
      <VaultWizard />
    </Suspense>
  );
}
