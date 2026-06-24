"use client";

import { useState } from "react";
import type { VaultSummary, DocumentSealStatus, FragmentHolder } from "@restassured/types";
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
  PlusIcon,
  DeviceMobileIcon,
  CloudIcon,
} from "@phosphor-icons/react";

const GOLD = "#c4a050";
const GOLD_DEEP = "#8a6a1c";
const AMBER = "#b45309";
const FOREST = "#0f1a0a";
const PANEL = "#f1ece1";

const NAV = [
  { label: "Tableau de bord", icon: SquaresFourIcon },
  { label: "Documents", icon: FileTextIcon },
  { label: "Patrimoine", icon: BankIcon },
  { label: "Bénéficiaires", icon: UsersIcon },
  { label: "Notaire", icon: ScalesIcon },
  { label: "Clé & fragments", icon: KeyIcon },
  { label: "Transmission", icon: PaperPlaneTiltIcon },
] as const;

const FRAGMENT_ICON: Record<FragmentHolder, typeof KeyIcon> = {
  device: DeviceMobileIcon,
  server: CloudIcon,
  notaire: ScalesIcon,
};
const FRAGMENT_TAG: Record<FragmentHolder, string> = {
  device: "Fragment A",
  server: "Fragment B",
  notaire: "Fragment C",
};

const DOC_BADGE: Record<DocumentSealStatus, { label: string; bg: string; fg: string }> = {
  sealed: { label: "Scellé", bg: "rgba(196,160,80,0.18)", fg: GOLD_DEEP },
  copy: { label: "Copie", bg: "rgba(15,26,10,0.08)", fg: "rgba(15,26,10,0.55)" },
  todo: { label: "À ajouter", bg: "rgba(180,83,9,0.1)", fg: AMBER },
};

function SectionLabel({ children }: { children: string }) {
  return (
    <p
      className="mb-3 text-[0.62rem] font-semibold uppercase tracking-[0.18em]"
      style={{ color: "rgba(15,26,10,0.42)" }}
    >
      {children}
    </p>
  );
}

export function VaultDashboard({
  summary,
  email,
  onLogout,
}: {
  summary: VaultSummary;
  email?: string;
  onLogout: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const initials = summary.ownerName
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");

  const metrics = [
    { label: "Documents", value: String(summary.counts.documents), icon: FileTextIcon },
    { label: "Patrimoine", value: String(summary.counts.assets), icon: BankIcon },
    { label: "Bénéficiaires", value: String(summary.counts.beneficiaries), icon: UsersIcon },
    {
      label: "Notaire",
      value: summary.notaire?.confirmed ? "Confirmé" : "En attente",
      icon: ScalesIcon,
    },
  ];

  return (
    <div className="flex min-h-screen w-full bg-ra-parchment text-left">
      {/* Sidebar — desktop only */}
      <aside
        className="hidden w-56 flex-shrink-0 flex-col gap-0.5 p-4 lg:flex"
        style={{ background: PANEL, borderRight: "1px solid rgba(15,26,10,0.07)" }}
      >
        <div
          className="mb-5 px-2 text-base font-semibold"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: FOREST, letterSpacing: "0.03em" }}
        >
          Rest<span style={{ color: GOLD_DEEP }}>Assured</span>
        </div>
        {NAV.map(({ label, icon: Icon }, i) => {
          const active = i === 0;
          return (
            <button
              key={label}
              type="button"
              className="flex items-center gap-3 rounded-md px-3 py-2.5 text-left text-[0.78rem] transition-colors"
              style={
                active
                  ? { background: "rgba(196,160,80,0.18)", color: FOREST, fontWeight: 600 }
                  : { color: "rgba(15,26,10,0.55)" }
              }
            >
              <Icon size={16} weight={active ? "fill" : "regular"} color={active ? GOLD_DEEP : "rgba(15,26,10,0.5)"} aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header
          className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6"
          style={{ borderBottom: "1px solid rgba(15,26,10,0.07)", background: "#faf8f2" }}
        >
          <span
            className="text-base font-semibold lg:hidden"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: FOREST, letterSpacing: "0.03em" }}
          >
            Rest<span style={{ color: GOLD_DEEP }}>Assured</span>
          </span>
          <div
            className="hidden flex-1 rounded-md px-3 py-2 text-xs sm:block lg:max-w-sm"
            style={{ background: PANEL, color: "rgba(15,26,10,0.4)" }}
          >
            Rechercher dans votre coffre
          </div>
          <div className="flex flex-shrink-0 items-center gap-4">
            <div className="relative">
              <BellIcon size={18} color="rgba(15,26,10,0.5)" aria-hidden="true" />
              <span
                className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full"
                style={{ background: AMBER, border: "1px solid #faf8f2" }}
                aria-hidden="true"
              />
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className="flex items-center gap-1.5 transition-opacity hover:opacity-80"
              >
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[0.62rem] font-bold"
                  style={{ background: GOLD, color: FOREST }}
                >
                  {initials}
                </span>
                <CaretDownIcon size={11} color="rgba(15,26,10,0.45)" aria-hidden="true" />
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-10 z-10 w-56 rounded-md p-1.5 shadow-lg"
                  style={{ background: "#fff", border: "0.5px solid rgba(196,160,80,0.3)" }}
                >
                  {email && (
                    <p className="truncate px-3 py-2 text-[0.7rem]" style={{ color: "rgba(15,26,10,0.5)" }}>
                      {email}
                    </p>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={onLogout}
                    className="w-full rounded px-3 py-2 text-left text-[0.78rem] font-medium transition-colors hover:bg-ra-parchment"
                    style={{ color: FOREST }}
                  >
                    Déconnexion
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable content */}
        <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6">
          {/* Status */}
          <div className="rounded-xl p-5" style={{ background: PANEL }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <SealCheckIcon size={20} weight="fill" color={GOLD_DEEP} aria-hidden="true" />
                  <span
                    className="text-lg font-semibold leading-tight"
                    style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: FOREST }}
                  >
                    Votre coffre est prêt
                  </span>
                </div>
                <p className="mt-1 text-xs" style={{ color: "rgba(15,26,10,0.5)" }}>
                  {summary.ownerName}
                  {summary.notaire ? ` · ${summary.notaire.name}, notaire · ${summary.notaire.city}` : ""}
                </p>
                {summary.maintenance?.active && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[0.7rem]" style={{ color: GOLD_DEEP }}>
                    <PulseIcon size={13} weight="bold" aria-hidden="true" />
                    {summary.maintenance.checkedThisMonth ? "À jour · vérifié ce mois-ci" : "Maintenance active"}
                  </p>
                )}
              </div>
              <span
                className="flex-shrink-0 rounded-md px-2.5 py-1 text-[0.66rem] font-bold"
                style={{ background: "rgba(196,160,80,0.18)", color: GOLD_DEEP }}
              >
                Complet à {summary.completeness} %
              </span>
            </div>
            <div
              className="mt-3 h-1.5 w-full overflow-hidden rounded-full"
              style={{ background: "rgba(15,26,10,0.08)" }}
              role="progressbar"
              aria-valuenow={summary.completeness}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full rounded-full" style={{ width: `${summary.completeness}%`, background: GOLD }} />
            </div>
          </div>

          {/* Metric tiles */}
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {metrics.map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-xl p-3.5 text-center" style={{ background: PANEL }}>
                <Icon size={15} color={GOLD_DEEP} aria-hidden="true" className="mx-auto mb-1.5" />
                <div
                  className="text-lg font-semibold leading-none"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: FOREST }}
                >
                  {value}
                </div>
                <div className="mt-1 text-[0.56rem] uppercase tracking-wider" style={{ color: "rgba(15,26,10,0.45)" }}>
                  {label}
                </div>
              </div>
            ))}
          </div>

          {/* Next step */}
          {summary.nextStep && (
            <a
              href={summary.nextStep.href ?? "#"}
              className="mt-3 flex items-center justify-between rounded-xl px-4 py-3.5 transition-colors hover:opacity-90"
              style={{ border: "1px solid rgba(180,83,9,0.4)", background: "rgba(180,83,9,0.06)" }}
            >
              <div>
                <div className="text-[0.56rem] font-semibold uppercase tracking-[0.18em]" style={{ color: AMBER }}>
                  Votre prochaine étape
                </div>
                <div className="mt-0.5 text-sm font-medium" style={{ color: FOREST }}>
                  {summary.nextStep.label}
                </div>
              </div>
              <span className="flex-shrink-0 text-base font-bold" style={{ color: AMBER }} aria-hidden="true">
                →
              </span>
            </a>
          )}

          {/* Fragments cryptographiques */}
          <div className="mt-7">
            <SectionLabel>Fragments cryptographiques</SectionLabel>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {summary.fragments.map((f) => {
                const Icon = FRAGMENT_ICON[f.holder];
                return (
                  <div
                    key={f.holder}
                    className="flex items-center gap-2.5 rounded-lg px-3.5 py-3"
                    style={{ background: PANEL }}
                  >
                    <Icon size={16} weight="regular" color={GOLD_DEEP} aria-hidden="true" className="flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[0.56rem] uppercase tracking-wider" style={{ color: "rgba(15,26,10,0.45)" }}>
                        {FRAGMENT_TAG[f.holder]}
                      </div>
                      <div className="truncate text-xs font-medium" style={{ color: FOREST }}>
                        {f.label}
                      </div>
                    </div>
                    {f.held && <SealCheckIcon size={14} weight="fill" color={GOLD_DEEP} aria-hidden="true" className="flex-shrink-0" />}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Documents */}
          <div className="mt-7">
            <SectionLabel>Documents</SectionLabel>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {summary.documents.map((d) => {
                const badge = DOC_BADGE[d.status];
                const isTodo = d.status === "todo";
                return (
                  <div
                    key={d.id}
                    className="flex flex-col rounded-lg p-3.5"
                    style={{
                      background: isTodo ? "transparent" : "#fff",
                      border: isTodo ? "1px dashed rgba(180,83,9,0.35)" : "0.5px solid rgba(196,160,80,0.2)",
                    }}
                  >
                    <div className="mb-3 flex items-start justify-between">
                      <FileTextIcon size={16} color={isTodo ? AMBER : GOLD_DEEP} aria-hidden="true" />
                      <span
                        className="rounded px-1.5 py-0.5 text-[0.52rem] font-bold uppercase tracking-wider"
                        style={{ background: badge.bg, color: badge.fg }}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <p className="text-[0.82rem] font-medium" style={{ color: isTodo ? "rgba(15,26,10,0.55)" : FOREST }}>
                      {d.title}
                    </p>
                    <p className="mt-1 text-[0.62rem]" style={{ fontFamily: "var(--font-geist-mono), monospace", color: "rgba(15,26,10,0.4)" }}>
                      {d.date ?? "—"}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Patrimoine */}
          <div className="mt-7">
            <SectionLabel>Patrimoine</SectionLabel>
            <div className="space-y-2">
              {summary.assets.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center gap-3 rounded-lg px-4 py-3"
                  style={{ background: "#fff", border: "0.5px solid rgba(196,160,80,0.2)" }}
                >
                  <BankIcon size={16} color={GOLD_DEEP} aria-hidden="true" className="flex-shrink-0" />
                  <span className="flex-1 truncate text-[0.82rem] font-medium" style={{ color: FOREST }}>
                    {a.label}
                  </span>
                  {a.detail && (
                    <span className="flex-shrink-0 text-[0.66rem]" style={{ color: "rgba(15,26,10,0.45)" }}>
                      {a.detail}
                    </span>
                  )}
                </div>
              ))}

              {/* Maintenance du coffre — the add-on, surfaced post-activation */}
              {summary.maintenance?.active && (
                <div
                  className="rounded-lg px-4 py-3"
                  style={{ background: PANEL, border: "0.5px solid rgba(196,160,80,0.25)" }}
                >
                  <div className="flex items-center gap-2.5">
                    <PulseIcon size={16} weight="bold" color={GOLD_DEEP} aria-hidden="true" />
                    <span className="text-[0.82rem] font-medium" style={{ color: FOREST }}>
                      Maintenance du coffre
                    </span>
                  </div>
                  <p className="mt-1.5 pl-[26px] text-[0.66rem]" style={{ color: "rgba(15,26,10,0.55)" }}>
                    Vérification mensuelle · 30 s &nbsp;·&nbsp; Bénéficiaires joignables &nbsp;·&nbsp; Notaire prévenu si besoin
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Bénéficiaires */}
          <div className="mt-7 pb-6">
            <SectionLabel>Bénéficiaires</SectionLabel>
            <div className="space-y-2">
              {summary.beneficiaries.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center gap-3 rounded-lg px-4 py-3"
                  style={{ background: "#fff", border: "0.5px solid rgba(196,160,80,0.2)" }}
                >
                  <span
                    className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-[0.6rem] font-bold"
                    style={{ background: "rgba(196,160,80,0.2)", color: GOLD_DEEP }}
                  >
                    {b.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                  </span>
                  <span className="flex-1 truncate text-[0.82rem] font-medium" style={{ color: FOREST }}>
                    {b.name}
                  </span>
                  {b.relation && (
                    <span className="flex-shrink-0 text-[0.66rem]" style={{ color: "rgba(15,26,10,0.45)" }}>
                      {b.relation}
                    </span>
                  )}
                </div>
              ))}
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-4 py-3 text-[0.78rem] font-medium transition-opacity hover:opacity-80"
                style={{ border: "1px dashed rgba(196,160,80,0.4)", color: GOLD_DEEP }}
              >
                <PlusIcon size={14} weight="bold" aria-hidden="true" />
                Ajouter un bénéficiaire
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
