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
  BellIcon,
  CaretDownIcon,
} from "@phosphor-icons/react";

type Metric = { label: string; value: string };
type Activity = { type: "pulse" | "file" | "seal" | "user"; text: string; date: string };

const GOLD = "#c4a050";
const GOLD_DEEP = "#8a6a1c";
const AMBER = "#b45309"; // "needs attention" status — distinct from the gold "good" state
const FOREST = "#0f1a0a";
const PANEL = "#f1ece1";

const NAV = {
  fr: ["Tableau de bord", "Documents", "Patrimoine", "Bénéficiaires", "Notaire", "Clé & fragments", "Transmission"],
  en: ["Dashboard", "Documents", "Assets", "Beneficiaries", "Notaire", "Key & shards", "Transfer"],
} as const;

const NAV_ICONS = [SquaresFourIcon, FileTextIcon, BankIcon, UsersIcon, ScalesIcon, KeyIcon, PaperPlaneTiltIcon];
const METRIC_ICONS = [FileTextIcon, BankIcon, UsersIcon, ScalesIcon];
const ACT_ICONS = { pulse: PulseIcon, file: FileTextIcon, seal: SealCheckIcon, user: UsersIcon };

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
    todo: "Planifiez votre rendez-vous Plénitude",
    activityTitle: "Activité récente",
    activity: [
      { type: "pulse", text: "Vérification mensuelle effectuée", date: "ce mois-ci" },
      { type: "file", text: "Volontés personnelles ajoutées", date: "5 avr." },
      { type: "seal", text: "Maître Leroux a confirmé l'ancrage", date: "12 mars" },
      { type: "user", text: "Bénéficiaire ajouté · Hugo Fontaine", date: "2 mars" },
    ] as Activity[],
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
    todo: "Book your Plénitude appointment",
    activityTitle: "Recent activity",
    activity: [
      { type: "pulse", text: "Monthly check completed", date: "this month" },
      { type: "file", text: "Personal wishes added", date: "5 Apr" },
      { type: "seal", text: "Maître Leroux confirmed the anchoring", date: "12 Mar" },
      { type: "user", text: "Beneficiary added · Hugo Fontaine", date: "2 Mar" },
    ] as Activity[],
    search: "Search your vault",
  },
} as const;

// Tableau de bord — an OVERVIEW, not a content list: status + key metrics + next
// step + recent activity. The full document/asset/beneficiary lists live on their
// own sidebar pages. Short enough to fit the hero with no bleed.
export function VaultDashboardHybrid() {
  const t = useTranslations("hero");
  const locale = useLocale() === "en" ? "en" : "fr";
  const c = COPY[locale];
  const nav = NAV[locale];
  const owner = t("cardOwner");
  const initials = owner.split(" ").map((w) => w[0]).slice(0, 2).join("");

  return (
    <div aria-hidden="true" className="flex w-full items-stretch text-left" style={{ background: "#faf8f2" }}>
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
        <div className="flex items-center justify-between gap-3 px-4 py-2.5" style={{ borderBottom: "1px solid rgba(15,26,10,0.07)" }}>
          <div className="flex-1 rounded-md px-3 py-2 text-[0.66rem]" style={{ background: PANEL, color: "rgba(15,26,10,0.4)" }}>{c.search}</div>
          <div className="flex flex-shrink-0 items-center gap-3">
            {/* notification bell + status dot */}
            <div className="relative">
              <BellIcon size={15} color="rgba(15,26,10,0.5)" aria-hidden="true" />
              <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full" style={{ background: AMBER, border: "1px solid #faf8f2" }} aria-hidden="true" />
            </div>
            {/* account menu — logout lives here */}
            <div className="flex items-center gap-1">
              <div className="flex h-6 w-6 items-center justify-center rounded-full text-[0.6rem] font-bold" style={{ background: GOLD, color: FOREST }}>{initials}</div>
              <CaretDownIcon size={10} color="rgba(15,26,10,0.4)" aria-hidden="true" />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 p-5">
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
            {/* completeness progress bar — visual for the readiness % */}
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full" style={{ background: "rgba(15,26,10,0.08)" }} aria-hidden="true">
              <div className="h-full rounded-full" style={{ width: "90%", background: GOLD }} />
            </div>
          </div>

          {/* METRIC TILES */}
          <div className="grid grid-cols-4 gap-2">
            {c.metrics.map((m: Metric, i) => {
              const Icon = METRIC_ICONS[i];
              return (
                <div key={m.label} className="rounded-lg p-3 text-center" style={{ background: PANEL }}>
                  <Icon size={13} color={GOLD_DEEP} aria-hidden="true" className="mx-auto mb-1.5" />
                  <div className="text-[1rem] font-semibold" style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: FOREST }}>{m.value}</div>
                  <div className="mt-0.5 text-[0.5rem] uppercase tracking-wider" style={{ color: "rgba(15,26,10,0.45)" }}>{m.label}</div>
                </div>
              );
            })}
          </div>

          {/* NEXT STEP */}
          <div className="flex items-center justify-between rounded-lg px-4 py-3" style={{ border: "1px solid rgba(180,83,9,0.4)", background: "rgba(180,83,9,0.06)" }}>
            <div>
              <div className="text-[0.5rem] font-semibold uppercase tracking-[0.18em]" style={{ color: AMBER }}>{c.todoLabel}</div>
              <div className="mt-0.5 text-[0.74rem] font-medium" style={{ color: FOREST }}>{c.todo}</div>
            </div>
            <span className="flex-shrink-0 text-[0.8rem] font-bold" style={{ color: AMBER }}>→</span>
          </div>

          {/* RECENT ACTIVITY */}
          <div className="rounded-lg p-4" style={{ background: PANEL }}>
            <div className="mb-3 text-[0.58rem] font-semibold uppercase tracking-[0.18em]" style={{ color: "rgba(15,26,10,0.4)" }}>{c.activityTitle}</div>
            <div className="space-y-2.5">
              {c.activity.map((a, i) => {
                const Icon = ACT_ICONS[a.type];
                return (
                  <div key={i} className="flex items-center gap-2.5">
                    <Icon size={13} weight="fill" color={GOLD_DEEP} aria-hidden="true" className="flex-shrink-0" />
                    <span className="flex-1 truncate text-[0.64rem]" style={{ color: "rgba(15,26,10,0.7)" }}>{a.text}</span>
                    <span className="flex-shrink-0 text-[0.52rem]" style={{ fontFamily: "var(--font-geist-mono), monospace", color: "rgba(15,26,10,0.4)" }}>{a.date}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
