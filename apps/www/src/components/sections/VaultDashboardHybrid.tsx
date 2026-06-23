"use client";

import { useTranslations, useLocale } from "next-intl";
import {
  SquaresFourIcon,
  FileTextIcon,
  UsersIcon,
  ScalesIcon,
  KeyIcon,
  PaperPlaneTiltIcon,
  PulseIcon,
  SealCheckIcon,
} from "@phosphor-icons/react";

type Inv = { name: string; tag: string; todo?: boolean };
type Metric = { label: string; value: string };

const GOLD = "#c4a050";
const GOLD_DEEP = "#8a6a1c";
const FOREST = "#0f1a0a";
const PANEL = "#f1ece1";

const NAV = {
  fr: ["Tableau de bord", "Documents", "Bénéficiaires", "Notaire", "Clé & fragments", "Transmission"],
  en: ["Dashboard", "Documents", "Beneficiaries", "Notaire", "Key & shards", "Transfer"],
} as const;

const COPY = {
  fr: {
    ready: "Votre coffre est prêt",
    notaire: "Maître Leroux, notaire · Bordeaux",
    heartbeat: "Présence confirmée · ce mois-ci",
    completeness: "Complet à 90 %",
    metrics: [
      { label: "Documents", value: "6" },
      { label: "Bénéficiaires", value: "3" },
      { label: "Clé", value: "2/3" },
      { label: "Notaire", value: "Confirmé" },
    ],
    todoLabel: "Votre prochaine étape",
    todo: "Ajoutez vos directives anticipées",
    docsTitle: "Vos documents",
    inventory: [
      { name: "Testament olographe", tag: "Copie" },
      { name: "Volontés funéraires", tag: "Scellé" },
      { name: "Inventaire des biens", tag: "Scellé" },
      { name: "Assurance-vie", tag: "Scellé" },
      { name: "Lettres à mes proches", tag: "Scellé" },
      { name: "Directives anticipées", tag: "À ajouter", todo: true },
    ] as Inv[],
    auditTitle: "Journal d'audit",
    auditLine: "147 entrées scellées et horodatées",
    beneTitle: "Bénéficiaires",
    bene: [
      { name: "Hugo Fontaine", rel: "Fils" },
      { name: "Léa Fontaine", rel: "Fille" },
      { name: "Fondation Curie", rel: "Legs" },
    ],
    search: "Rechercher dans votre coffre",
  },
  en: {
    ready: "Your vault is ready",
    notaire: "Maître Leroux, notaire · Bordeaux",
    heartbeat: "Presence confirmed · this month",
    completeness: "90% complete",
    metrics: [
      { label: "Documents", value: "6" },
      { label: "Beneficiaries", value: "3" },
      { label: "Key", value: "2/3" },
      { label: "Notaire", value: "Confirmed" },
    ],
    todoLabel: "Your next step",
    todo: "Add your advance directives",
    docsTitle: "Your documents",
    inventory: [
      { name: "Holographic will", tag: "Copy" },
      { name: "Funeral wishes", tag: "Sealed" },
      { name: "Asset inventory", tag: "Sealed" },
      { name: "Life insurance", tag: "Sealed" },
      { name: "Letters to loved ones", tag: "Sealed" },
      { name: "Advance directives", tag: "To add", todo: true },
    ] as Inv[],
    auditTitle: "Audit log",
    auditLine: "147 entries sealed and timestamped",
    beneTitle: "Beneficiaries",
    bene: [
      { name: "Hugo Fontaine", rel: "Son" },
      { name: "Léa Fontaine", rel: "Daughter" },
      { name: "Fondation Curie", rel: "Bequest" },
    ],
    search: "Search your vault",
  },
} as const;

const NAV_ICONS = [SquaresFourIcon, FileTextIcon, UsersIcon, ScalesIcon, KeyIcon, PaperPlaneTiltIcon];

// Hybrid Tableau de bord: leads with STATE (readiness + metrics + next step), then
// the FILES (inventory), then protection + beneficiaries. "Tableau de bord" active.
export function VaultDashboardHybrid() {
  const t = useTranslations("hero");
  const locale = useLocale() === "en" ? "en" : "fr";
  const c = COPY[locale];
  const nav = NAV[locale];
  const owner = t("cardOwner");
  const initials = owner.split(" ").map((w) => w[0]).slice(0, 2).join("");

  return (
    <div className="flex w-full items-stretch text-left" style={{ background: "#faf8f2" }}>
      {/* Sidebar */}
      <aside className="flex w-[24%] max-w-[190px] flex-col gap-0.5 p-3.5" style={{ background: PANEL, borderRight: "1px solid rgba(15,26,10,0.07)" }}>
        <div className="mb-4 px-1 text-[0.8rem] font-semibold" style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: FOREST, letterSpacing: "0.03em" }}>
          Rest<span style={{ color: GOLD_DEEP }}>Assured</span>
        </div>
        {nav.map((label, i) => {
          const Icon = NAV_ICONS[i];
          const active = i === 0; // Tableau de bord
          return (
            <div key={label} className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[0.68rem]"
              style={active ? { background: "rgba(196,160,80,0.18)", color: FOREST, fontWeight: 600 } : { color: "rgba(15,26,10,0.55)" }}>
              <Icon size={14} weight={active ? "fill" : "regular"} color={active ? GOLD_DEEP : "rgba(15,26,10,0.5)"} aria-hidden="true" />
              <span className="truncate">{label}</span>
            </div>
          );
        })}
      </aside>

      {/* Main */}
      <main className="flex flex-1 flex-col">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 px-5 py-3" style={{ borderBottom: "1px solid rgba(15,26,10,0.07)" }}>
          <div className="flex-1 rounded-md px-3 py-2 text-[0.66rem]" style={{ background: PANEL, color: "rgba(15,26,10,0.4)" }}>{c.search}</div>
          <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-[0.6rem] font-bold" style={{ background: GOLD, color: FOREST }}>{initials}</div>
        </div>

        <div className="flex flex-col gap-3.5 p-5">
          {/* STATE — readiness */}
          <div className="rounded-lg p-4" style={{ background: PANEL }}>
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <SealCheckIcon size={18} weight="fill" color={GOLD_DEEP} aria-hidden="true" />
                  <span className="text-[1.05rem] font-semibold leading-tight" style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: FOREST }}>{c.ready}</span>
                </div>
                <div className="mt-1 text-[0.68rem]" style={{ color: "rgba(15,26,10,0.5)" }}>{owner} · {c.notaire}</div>
                <div className="mt-1.5 flex items-center gap-1.5 text-[0.62rem]" style={{ color: GOLD_DEEP }}>
                  <PulseIcon size={12} weight="bold" aria-hidden="true" /> {c.heartbeat}
                </div>
              </div>
              <span className="flex-shrink-0 rounded-md px-2.5 py-1 text-[0.6rem] font-bold" style={{ background: "rgba(196,160,80,0.18)", color: GOLD_DEEP }}>{c.completeness}</span>
            </div>
          </div>

          {/* STATE — metric tiles */}
          <div className="grid grid-cols-4 gap-2">
            {c.metrics.map((m: Metric) => (
              <div key={m.label} className="rounded-lg p-2.5 text-center" style={{ background: PANEL }}>
                <div className="text-[0.95rem] font-semibold" style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: FOREST }}>{m.value}</div>
                <div className="mt-0.5 text-[0.5rem] uppercase tracking-wider" style={{ color: "rgba(15,26,10,0.45)" }}>{m.label}</div>
              </div>
            ))}
          </div>

          {/* NEXT STEP */}
          <div className="flex items-center justify-between rounded-lg px-4 py-3" style={{ border: "1px solid rgba(196,160,80,0.45)", background: "rgba(196,160,80,0.06)" }}>
            <div>
              <div className="text-[0.5rem] font-semibold uppercase tracking-[0.18em]" style={{ color: GOLD_DEEP }}>{c.todoLabel}</div>
              <div className="mt-0.5 text-[0.72rem] font-medium" style={{ color: FOREST }}>{c.todo}</div>
            </div>
            <span className="flex-shrink-0 text-[0.8rem] font-bold" style={{ color: GOLD_DEEP }}>→</span>
          </div>

          {/* FILES — the inventory */}
          <div>
            <div className="mb-2 text-[0.6rem] font-semibold uppercase tracking-[0.18em]" style={{ color: "rgba(15,26,10,0.4)" }}>{c.docsTitle}</div>
            <div className="grid grid-cols-3 gap-2.5">
              {c.inventory.map((d) => (
                <div key={d.name} className="rounded-lg p-3" style={{ background: PANEL, opacity: d.todo ? 0.6 : 1, border: d.todo ? "1px dashed rgba(15,26,10,0.2)" : "none" }}>
                  <div className="mb-2 flex items-center justify-between">
                    <FileTextIcon size={15} color={GOLD_DEEP} aria-hidden="true" />
                    <span className="rounded px-1.5 py-0.5 text-[0.48rem] font-bold uppercase tracking-wider" style={{ background: "rgba(196,160,80,0.16)", color: GOLD_DEEP }}>{d.tag}</span>
                  </div>
                  <div className="text-[0.64rem] font-medium leading-tight" style={{ color: FOREST }}>{d.name}</div>
                </div>
              ))}
            </div>
          </div>

          {/* PROTECTION — audit */}
          <div className="flex items-center gap-2.5 rounded-lg px-4 py-3" style={{ background: PANEL }}>
            <SealCheckIcon size={16} weight="fill" color={GOLD_DEEP} aria-hidden="true" className="flex-shrink-0" />
            <div className="min-w-0">
              <div className="text-[0.62rem] font-semibold" style={{ color: FOREST }}>{c.auditTitle}</div>
              <div className="truncate text-[0.55rem]" style={{ fontFamily: "var(--font-geist-mono), monospace", color: "rgba(15,26,10,0.5)" }}>{c.auditLine}</div>
            </div>
          </div>

          {/* Beneficiaries — designated, no allocations */}
          <div>
            <div className="mb-2 text-[0.6rem] font-semibold uppercase tracking-[0.18em]" style={{ color: "rgba(15,26,10,0.4)" }}>{c.beneTitle}</div>
            <div className="space-y-2">
              {c.bene.map((b) => (
                <div key={b.name} className="flex items-center gap-2.5 rounded-md px-3 py-2" style={{ background: PANEL }}>
                  <div className="flex h-6 w-6 items-center justify-center rounded-full text-[0.55rem] font-bold" style={{ background: "rgba(196,160,80,0.2)", color: GOLD_DEEP }}>
                    {b.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                  </div>
                  <div>
                    <div className="text-[0.66rem] font-medium" style={{ color: FOREST }}>{b.name}</div>
                    <div className="text-[0.52rem]" style={{ color: "rgba(15,26,10,0.45)" }}>{b.rel}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
