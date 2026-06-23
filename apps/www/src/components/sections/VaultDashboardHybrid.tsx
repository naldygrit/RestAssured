"use client";

import { useTranslations, useLocale } from "next-intl";
import {
  SquaresFourIcon,
  FileTextIcon,
  BankIcon,
  UsersIcon,
  ScalesIcon,
  KeyIcon,
  PaperPlaneTiltIcon,
  PulseIcon,
  SealCheckIcon,
} from "@phosphor-icons/react";

type Doc = { name: string; date: string; tag: string; todo?: boolean };
type Asset = { name: string; note: string };
type Metric = { label: string; value: string };

const GOLD = "#c4a050";
const GOLD_DEEP = "#8a6a1c";
const FOREST = "#0f1a0a";
const PANEL = "#f1ece1";

const NAV = {
  fr: ["Tableau de bord", "Documents", "Patrimoine", "Bénéficiaires", "Notaire", "Clé & fragments", "Transmission"],
  en: ["Dashboard", "Documents", "Assets", "Beneficiaries", "Notaire", "Key & shards", "Transfer"],
} as const;

const NAV_ICONS = [SquaresFourIcon, FileTextIcon, BankIcon, UsersIcon, ScalesIcon, KeyIcon, PaperPlaneTiltIcon];

const COPY = {
  fr: {
    ready: "Votre coffre est prêt",
    notaire: "Maître Leroux, notaire · Bordeaux",
    maintenance: "À jour · vérifié ce mois-ci",
    completeness: "Complet à 90 %",
    metrics: [
      { label: "Documents", value: "6" },
      { label: "Patrimoine", value: "4" },
      { label: "Bénéficiaires", value: "3" },
      { label: "Notaire", value: "Confirmé" },
    ],
    todoLabel: "Votre prochaine étape",
    todo: "Ajoutez vos directives anticipées",
    docsTitle: "Documents",
    documents: [
      { name: "Testament olographe", date: "12 mars 2024", tag: "Copie" },
      { name: "Volontés personnelles", date: "5 avr. 2024", tag: "Scellé" },
      { name: "Mandat de protection future", date: "18 nov. 2023", tag: "Scellé" },
      { name: "Contrat d'assurance-vie", date: "3 janv. 2023", tag: "Scellé" },
      { name: "Lettres à mes proches", date: "2 juin 2024", tag: "Scellé" },
      { name: "Directives anticipées", date: "—", tag: "À ajouter", todo: true },
    ] as Doc[],
    patriTitle: "Patrimoine",
    assets: [
      { name: "Résidence principale, Bordeaux", note: "À jour" },
      { name: "Comptes bancaires", note: "2 · suivis" },
      { name: "Assurance-vie AXA", note: "À jour" },
    ] as Asset[],
    maintTitle: "Maintenance du coffre",
    maintLines: ["Vérification mensuelle · 30 s", "Bénéficiaires joignables", "Notaire prévenu si besoin"],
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
    maintenance: "Up to date · checked this month",
    completeness: "90% complete",
    metrics: [
      { label: "Documents", value: "6" },
      { label: "Assets", value: "4" },
      { label: "Beneficiaries", value: "3" },
      { label: "Notaire", value: "Confirmed" },
    ],
    todoLabel: "Your next step",
    todo: "Add your advance directives",
    docsTitle: "Documents",
    documents: [
      { name: "Holographic will", date: "12 Mar 2024", tag: "Copy" },
      { name: "Personal wishes", date: "5 Apr 2024", tag: "Sealed" },
      { name: "Future protection mandate", date: "18 Nov 2023", tag: "Sealed" },
      { name: "Life-insurance policy", date: "3 Jan 2023", tag: "Sealed" },
      { name: "Letters to loved ones", date: "2 Jun 2024", tag: "Sealed" },
      { name: "Advance directives", date: "—", tag: "To add", todo: true },
    ] as Doc[],
    patriTitle: "Assets",
    assets: [
      { name: "Primary residence, Bordeaux", note: "Up to date" },
      { name: "Bank accounts", note: "2 · tracked" },
      { name: "AXA life insurance", note: "Up to date" },
    ] as Asset[],
    maintTitle: "Vault maintenance",
    maintLines: ["Monthly check · 30 s", "Beneficiaries reachable", "Notaire alerted if needed"],
    beneTitle: "Beneficiaries",
    bene: [
      { name: "Hugo Fontaine", rel: "Son" },
      { name: "Léa Fontaine", rel: "Daughter" },
      { name: "Fondation Curie", rel: "Bequest" },
    ],
    search: "Search your vault",
  },
} as const;

// Hybrid Tableau de bord — state-led (readiness + metrics + next step), three distinct
// layers (Documents / Patrimoine / Maintenance), plus the strengths adopted from the
// files-list version: full Fragments A/B/C reveal, dated documents, Transmission nav.
export function VaultDashboardHybrid() {
  const t = useTranslations("hero");
  const locale = useLocale() === "en" ? "en" : "fr";
  const c = COPY[locale];
  const nav = NAV[locale];
  const shards = t.raw("shards") as string[];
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
          const active = i === 0;
          return (
            <div key={label} className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[0.66rem]"
              style={active ? { background: "rgba(196,160,80,0.18)", color: FOREST, fontWeight: 600 } : { color: "rgba(15,26,10,0.55)" }}>
              <Icon size={14} weight={active ? "fill" : "regular"} color={active ? GOLD_DEEP : "rgba(15,26,10,0.5)"} aria-hidden="true" />
              <span className="truncate">{label}</span>
            </div>
          );
        })}
      </aside>

      {/* Main */}
      <main className="flex flex-1 flex-col">
        <div className="flex items-center justify-between gap-3 px-5 py-3" style={{ borderBottom: "1px solid rgba(15,26,10,0.07)" }}>
          <div className="flex-1 rounded-md px-3 py-2 text-[0.66rem]" style={{ background: PANEL, color: "rgba(15,26,10,0.4)" }}>{c.search}</div>
          <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-[0.6rem] font-bold" style={{ background: GOLD, color: FOREST }}>{initials}</div>
        </div>

        <div className="flex flex-col gap-3.5 p-5">
          {/* STATE */}
          <div className="rounded-lg p-4" style={{ background: PANEL }}>
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <SealCheckIcon size={18} weight="fill" color={GOLD_DEEP} aria-hidden="true" />
                  <span className="text-[1.05rem] font-semibold leading-tight" style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: FOREST }}>{c.ready}</span>
                </div>
                <div className="mt-1 text-[0.68rem]" style={{ color: "rgba(15,26,10,0.5)" }}>{owner} · {c.notaire}</div>
                <div className="mt-1.5 flex items-center gap-1.5 text-[0.62rem]" style={{ color: GOLD_DEEP }}>
                  <PulseIcon size={12} weight="bold" aria-hidden="true" /> {c.maintenance}
                </div>
              </div>
              <span className="flex-shrink-0 rounded-md px-2.5 py-1 text-[0.6rem] font-bold" style={{ background: "rgba(196,160,80,0.18)", color: GOLD_DEEP }}>{c.completeness}</span>
            </div>
          </div>

          {/* METRIC TILES */}
          <div className="grid grid-cols-4 gap-2">
            {c.metrics.map((m: Metric) => (
              <div key={m.label} className="rounded-lg p-2.5 text-center" style={{ background: PANEL }}>
                <div className="text-[0.9rem] font-semibold" style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: FOREST }}>{m.value}</div>
                <div className="mt-0.5 text-[0.48rem] uppercase tracking-wider" style={{ color: "rgba(15,26,10,0.45)" }}>{m.label}</div>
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

          {/* FRAGMENTS A/B/C — the zero-access proof (adopted from files-list) */}
          <div className="rounded-lg p-4" style={{ border: "1px solid rgba(196,160,80,0.45)", background: "rgba(196,160,80,0.05)" }}>
            <div className="mb-3 text-[0.58rem] font-semibold uppercase tracking-[0.18em]" style={{ color: GOLD_DEEP, fontFamily: "var(--font-geist-mono), monospace" }}>
              {t("shardsLabel")}
            </div>
            <div className="flex items-stretch gap-2">
              {shards.map((shard, i) => (
                <div key={i} className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2.5 py-2" style={{ background: PANEL }}>
                  <KeyIcon size={12} weight="fill" color={GOLD} aria-hidden="true" className="flex-shrink-0" />
                  <span className="truncate text-[0.58rem]" style={{ color: "rgba(15,26,10,0.72)" }}>{shard}</span>
                </div>
              ))}
            </div>
          </div>

          {/* DOCUMENTS — stored files, dated */}
          <div>
            <div className="mb-2 text-[0.6rem] font-semibold uppercase tracking-[0.18em]" style={{ color: "rgba(15,26,10,0.4)" }}>{c.docsTitle}</div>
            <div className="grid grid-cols-3 gap-2.5">
              {c.documents.map((d) => (
                <div key={d.name} className="rounded-lg p-3" style={{ background: PANEL, opacity: d.todo ? 0.6 : 1, border: d.todo ? "1px dashed rgba(15,26,10,0.2)" : "none" }}>
                  <div className="mb-2 flex items-center justify-between">
                    <FileTextIcon size={15} color={GOLD_DEEP} aria-hidden="true" />
                    <span className="rounded px-1.5 py-0.5 text-[0.44rem] font-bold uppercase tracking-wider" style={{ background: "rgba(196,160,80,0.16)", color: GOLD_DEEP }}>{d.tag}</span>
                  </div>
                  <div className="text-[0.62rem] font-medium leading-tight" style={{ color: FOREST }}>{d.name}</div>
                  <div className="mt-1 text-[0.5rem]" style={{ fontFamily: "var(--font-geist-mono), monospace", color: "rgba(15,26,10,0.4)" }}>{d.date}</div>
                </div>
              ))}
            </div>
          </div>

          {/* PATRIMOINE — assets, distinct, kept à jour */}
          <div>
            <div className="mb-2 text-[0.6rem] font-semibold uppercase tracking-[0.18em]" style={{ color: "rgba(15,26,10,0.4)" }}>{c.patriTitle}</div>
            <div className="space-y-2">
              {c.assets.map((a) => (
                <div key={a.name} className="flex items-center justify-between rounded-md px-3 py-2" style={{ background: PANEL }}>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <BankIcon size={14} color={GOLD_DEEP} aria-hidden="true" className="flex-shrink-0" />
                    <span className="truncate text-[0.64rem] font-medium" style={{ color: FOREST }}>{a.name}</span>
                  </div>
                  <span className="flex-shrink-0 text-[0.52rem]" style={{ fontFamily: "var(--font-geist-mono), monospace", color: GOLD_DEEP }}>{a.note}</span>
                </div>
              ))}
            </div>
          </div>

          {/* MAINTENANCE — monthly check (locked framing) */}
          <div className="rounded-lg p-3.5" style={{ background: PANEL }}>
            <div className="mb-2 flex items-center gap-2">
              <PulseIcon size={13} weight="bold" color={GOLD_DEEP} aria-hidden="true" />
              <span className="text-[0.62rem] font-semibold" style={{ color: FOREST }}>{c.maintTitle}</span>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {c.maintLines.map((l) => (
                <span key={l} className="text-[0.55rem]" style={{ color: "rgba(15,26,10,0.55)" }}>· {l}</span>
              ))}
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
