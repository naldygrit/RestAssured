"use client";

import { useTranslations, useLocale } from "next-intl";
import {
  SquaresFourIcon,
  FileTextIcon,
  UsersIcon,
  ScalesIcon,
  KeyIcon,
  PaperPlaneTiltIcon,
} from "@phosphor-icons/react";

type Doc = { name: string; date: string };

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
    sealed: "Coffre scellé et ancré",
    notaire: "Maître Leroux, notaire · Bordeaux",
    docsTitle: "Documents scellés",
    beneTitle: "Bénéficiaires",
    search: "Rechercher dans votre coffre",
    sealedTag: "Scellé",
    bene: [
      { name: "Hugo Fontaine", rel: "Fils", note: "Dossier complet" },
      { name: "Léa Fontaine", rel: "Fille", note: "Dossier complet" },
      { name: "Fondation Curie", rel: "Legs", note: "Assurance-vie" },
    ],
  },
  en: {
    sealed: "Vault sealed and anchored",
    notaire: "Maître Leroux, notaire · Bordeaux",
    docsTitle: "Sealed documents",
    beneTitle: "Beneficiaries",
    search: "Search your vault",
    sealedTag: "Sealed",
    bene: [
      { name: "Hugo Fontaine", rel: "Son", note: "Full file" },
      { name: "Léa Fontaine", rel: "Daughter", note: "Full file" },
      { name: "Fondation Curie", rel: "Bequest", note: "Life insurance" },
    ],
  },
} as const;

const NAV_ICONS = [SquaresFourIcon, FileTextIcon, UsersIcon, ScalesIcon, KeyIcon, PaperPlaneTiltIcon];

// The full vault app — the interface-product centerpiece. Sized to content (taller
// than the visible window) so the hero can crop it at the bottom, Wayflyer-style.
// Reuses `hero` message data (owner, docs, shards); dashboard-only labels are local.
export function VaultDashboard() {
  const t = useTranslations("hero");
  const locale = useLocale() === "en" ? "en" : "fr";
  const docs = t.raw("docs") as Doc[];
  const shards = t.raw("shards") as string[];
  const nav = NAV[locale];
  const c = COPY[locale];
  const owner = t("cardOwner");
  const initials = owner.split(" ").map((w) => w[0]).slice(0, 2).join("");

  return (
    <div className="flex w-full items-stretch text-left" style={{ background: "#faf8f2" }}>
      {/* Sidebar */}
      <aside
        className="flex w-[24%] max-w-[190px] flex-col gap-0.5 p-3.5"
        style={{ background: PANEL, borderRight: "1px solid rgba(15,26,10,0.07)" }}
      >
        <div
          className="mb-4 px-1 text-[0.8rem] font-semibold"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: FOREST, letterSpacing: "0.03em" }}
        >
          Rest<span style={{ color: GOLD_DEEP }}>Assured</span>
        </div>
        {nav.map((label, i) => {
          const Icon = NAV_ICONS[i];
          const active = i === 1; // Documents
          return (
            <div
              key={label}
              className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[0.68rem]"
              style={active ? { background: "rgba(196,160,80,0.18)", color: FOREST, fontWeight: 600 } : { color: "rgba(15,26,10,0.55)" }}
            >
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
          <div className="flex-1 rounded-md px-3 py-2 text-[0.66rem]" style={{ background: PANEL, color: "rgba(15,26,10,0.4)" }}>
            {c.search}
          </div>
          <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-[0.6rem] font-bold" style={{ background: GOLD, color: FOREST }}>
            {initials}
          </div>
        </div>

        {/* Content */}
        <div className="flex flex-col gap-3.5 p-5">
          {/* Status panel */}
          <div className="flex items-start justify-between rounded-lg p-4" style={{ background: PANEL }}>
            <div>
              <div className="text-[1.05rem] font-semibold leading-tight" style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: FOREST }}>
                {c.sealed}
              </div>
              <div className="mt-1 text-[0.68rem]" style={{ color: "rgba(15,26,10,0.5)" }}>
                {owner} · {c.notaire}
              </div>
            </div>
            <span className="flex flex-shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-[0.6rem] font-bold" style={{ background: "rgba(196,160,80,0.18)", color: GOLD_DEEP }}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: GOLD }} /> {t("cardActive")}
            </span>
          </div>

          {/* Fragments — highlighted: the zero-access differentiator */}
          <div className="rounded-lg p-4" style={{ border: "1px solid rgba(196,160,80,0.45)", background: "rgba(196,160,80,0.05)" }}>
            <div className="mb-3 text-[0.6rem] font-semibold uppercase tracking-[0.18em]" style={{ color: GOLD_DEEP, fontFamily: "var(--font-geist-mono), monospace" }}>
              {t("shardsLabel")}
            </div>
            <div className="flex items-stretch gap-2">
              {shards.map((shard, i) => (
                <div key={i} className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2.5 py-2" style={{ background: PANEL }}>
                  <KeyIcon size={13} weight="fill" color={GOLD} aria-hidden="true" className="flex-shrink-0" />
                  <span className="truncate text-[0.6rem]" style={{ color: "rgba(15,26,10,0.72)" }}>{shard}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Document cards — content height, dense */}
          <div>
            <div className="mb-2 text-[0.6rem] font-semibold uppercase tracking-[0.18em]" style={{ color: "rgba(15,26,10,0.4)" }}>{c.docsTitle}</div>
            <div className="grid grid-cols-3 gap-2.5">
              {docs.slice(0, 3).map((doc, i) => (
                <div key={i} className="rounded-lg p-3" style={{ background: PANEL }}>
                  <div className="mb-2 flex items-center justify-between">
                    <FileTextIcon size={15} color={GOLD_DEEP} aria-hidden="true" />
                    <span className="rounded px-1.5 py-0.5 text-[0.48rem] font-bold uppercase tracking-wider" style={{ background: "rgba(196,160,80,0.16)", color: GOLD_DEEP }}>{c.sealedTag}</span>
                  </div>
                  <div className="text-[0.66rem] font-medium leading-tight" style={{ color: FOREST }}>{doc.name}</div>
                  <div className="mt-1.5 text-[0.55rem]" style={{ fontFamily: "var(--font-geist-mono), monospace", color: "rgba(15,26,10,0.4)" }}>{doc.date}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Beneficiaries — gives the panel height to crop into */}
          <div>
            <div className="mb-2 text-[0.6rem] font-semibold uppercase tracking-[0.18em]" style={{ color: "rgba(15,26,10,0.4)" }}>{c.beneTitle}</div>
            <div className="space-y-2">
              {c.bene.map((b) => (
                <div key={b.name} className="flex items-center justify-between rounded-md px-3 py-2" style={{ background: PANEL }}>
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-6 w-6 items-center justify-center rounded-full text-[0.55rem] font-bold" style={{ background: "rgba(196,160,80,0.2)", color: GOLD_DEEP }}>
                      {b.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                    </div>
                    <div>
                      <div className="text-[0.66rem] font-medium" style={{ color: FOREST }}>{b.name}</div>
                      <div className="text-[0.52rem]" style={{ color: "rgba(15,26,10,0.45)" }}>{b.rel}</div>
                    </div>
                  </div>
                  <span className="text-[0.55rem]" style={{ fontFamily: "var(--font-geist-mono), monospace", color: "rgba(15,26,10,0.5)" }}>{b.note}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
