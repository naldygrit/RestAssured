"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/api";
import type {
  VaultSummary,
  DocumentStatus,
  FragmentHolder,
  VaultDocumentSummary,
  VaultAssetSummary,
  VaultBeneficiarySummary,
  VaultFragment,
} from "@restassured/types";
import { DOCUMENT_CATEGORY_LABELS } from "@restassured/types";
import { LangToggle } from "@/components/LangToggle";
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
  XIcon,
} from "@phosphor-icons/react";

const GOLD = "#c4a050";
const GOLD_DEEP = "#8a6a1c";
const AMBER = "#b45309";
const FOREST = "#0f1a0a";
const PANEL = "#f1ece1";

const DRAWER_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

// Section ids are the scroll-spy anchors. `soon` nav items have no section yet —
// clicking them opens an explanatory drawer instead of scrolling. `labelKey` is a
// `dashboard` namespace key resolved with useTranslations at render time.
const NAV = [
  { id: "overview", labelKey: "navOverview", icon: SquaresFourIcon },
  { id: "documents", labelKey: "navDocuments", icon: FileTextIcon },
  { id: "patrimoine", labelKey: "navPatrimoine", icon: BankIcon },
  { id: "beneficiaires", labelKey: "navBeneficiaires", icon: UsersIcon },
  { id: "notaire", labelKey: "navNotaire", icon: ScalesIcon, soon: true },
  { id: "fragments", labelKey: "navFragments", icon: KeyIcon },
  { id: "transmission", labelKey: "navTransmission", icon: PaperPlaneTiltIcon, soon: true },
] as const;

const SECTION_IDS = ["overview", "documents", "patrimoine", "beneficiaires", "fragments"] as const;

const FRAGMENT_ICON: Record<FragmentHolder, typeof KeyIcon> = {
  device: DeviceMobileIcon,
  server: CloudIcon,
  notaire: ScalesIcon,
};
// `dashboard` namespace keys resolved with useTranslations at render time.
const FRAGMENT_TAG_KEY: Record<FragmentHolder, string> = {
  device: "fragmentTagA",
  server: "fragmentTagB",
  notaire: "fragmentTagC",
};
const FRAGMENT_NOTE_KEY: Record<FragmentHolder, string> = {
  device: "fragmentNoteA",
  server: "fragmentNoteB",
  notaire: "fragmentNoteC",
};

// Visual badge styling per status; `labelKey`/`noteKey` are `dashboard` namespace
// keys resolved with useTranslations at render time.
const DOC_BADGE: Record<DocumentStatus, { labelKey: string; bg: string; fg: string; noteKey: string }> = {
  sealed: { labelKey: "docStatusSealed", bg: "rgba(196,160,80,0.22)", fg: GOLD_DEEP, noteKey: "docNoteSealed" },
  secured: { labelKey: "docStatusSecured", bg: "rgba(196,160,80,0.12)", fg: GOLD_DEEP, noteKey: "docNoteSecured" },
  copy: { labelKey: "docStatusCopy", bg: "rgba(15,26,10,0.08)", fg: "rgba(15,26,10,0.55)", noteKey: "docNoteCopy" },
  todo: { labelKey: "docStatusTodo", bg: "rgba(180,83,9,0.1)", fg: AMBER, noteKey: "docNoteTodo" },
};

// What the detail drawer is currently showing.
type Selected =
  | { kind: "document"; data: VaultDocumentSummary }
  | { kind: "asset"; data: VaultAssetSummary }
  | { kind: "beneficiary"; data: VaultBeneficiarySummary }
  | { kind: "fragment"; data: VaultFragment }
  | { kind: "info"; title: string; body: string };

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

function FieldRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-6 py-2.5" style={{ borderBottom: "0.5px solid rgba(15,26,10,0.08)" }}>
      <span className="flex-shrink-0 text-[0.62rem] uppercase tracking-wider" style={{ color: "rgba(15,26,10,0.45)" }}>
        {label}
      </span>
      <span className="text-right text-[0.8rem] font-medium" style={{ color: FOREST }}>
        {value}
      </span>
    </div>
  );
}

function categoryLabel(category: string) {
  return DOCUMENT_CATEGORY_LABELS[category] ?? category;
}

function drawerHeading(s: Selected, t: (key: string) => string): { eyebrow: string; title: string } {
  switch (s.kind) {
    case "document":
      return { eyebrow: t("drawerEyebrowDocument"), title: s.data.title };
    case "asset":
      return { eyebrow: t("drawerEyebrowAsset"), title: s.data.label };
    case "beneficiary":
      return { eyebrow: t("drawerEyebrowBeneficiary"), title: s.data.name };
    case "fragment":
      return { eyebrow: t(FRAGMENT_TAG_KEY[s.data.holder]), title: s.data.label };
    case "info":
      return { eyebrow: t("drawerEyebrowInfo"), title: s.title };
  }
}

function DrawerBody({ s }: { s: Selected }) {
  const t = useTranslations("dashboard");
  if (s.kind === "document") {
    const badge = DOC_BADGE[s.data.status];
    return (
      <div>
        <FieldRow label={t("fieldType")} value={categoryLabel(s.data.category)} />
        <FieldRow label={t("fieldStatus")} value={t(badge.labelKey)} />
        <FieldRow label={t("fieldDate")} value={s.data.date ?? "—"} />
        <p className="mt-4 text-[0.74rem] leading-relaxed" style={{ color: "rgba(15,26,10,0.6)" }}>
          {t(badge.noteKey)}
        </p>
        {s.data.status === "todo" && (
          <button
            type="button"
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-md py-2.5 text-[0.78rem] font-semibold transition-opacity hover:opacity-90"
            style={{ background: FOREST, color: "#e8d9b0" }}
          >
            <PlusIcon size={14} weight="bold" aria-hidden="true" />
            {t("addThisDocument")}
          </button>
        )}
      </div>
    );
  }
  if (s.kind === "asset") {
    return (
      <div>
        <FieldRow label={t("fieldCategory")} value={categoryLabel(s.data.category)} />
        <FieldRow label={t("fieldDetail")} value={s.data.detail ?? "—"} />
        <p className="mt-4 text-[0.74rem] leading-relaxed" style={{ color: "rgba(15,26,10,0.6)" }}>
          {t("assetDrawerNote")}
        </p>
      </div>
    );
  }
  if (s.kind === "beneficiary") {
    return (
      <div>
        <FieldRow label={t("fieldRelation")} value={s.data.relation ?? "—"} />
        <p className="mt-4 text-[0.74rem] leading-relaxed" style={{ color: "rgba(15,26,10,0.6)" }}>
          {t("beneficiaryDrawerNote")}
        </p>
      </div>
    );
  }
  if (s.kind === "fragment") {
    return (
      <div>
        <FieldRow label={t("fieldHolder")} value={s.data.label} />
        <FieldRow label={t("fieldStatus")} value={s.data.held ? t("fragmentHeld") : t("fragmentPending")} />
        <p className="mt-4 text-[0.74rem] leading-relaxed" style={{ color: "rgba(15,26,10,0.6)" }}>
          {t(FRAGMENT_NOTE_KEY[s.data.holder])}
        </p>
      </div>
    );
  }
  return (
    <p className="text-[0.78rem] leading-relaxed" style={{ color: "rgba(15,26,10,0.6)" }}>
      {s.body}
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
  const t = useTranslations("dashboard");
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("overview");
  const [selected, setSelected] = useState<Selected | null>(null);
  // Shard C recovery: when the notaire never took custody (C undelivered) and the
  // vault is still empty, the owner can discard the abandoned hand-off and re-key.
  // Resets server-side (ceremony/reset), then re-enters the ceremony for this vault.
  const [regenBusy, setRegenBusy] = useState(false);
  const [regenError, setRegenError] = useState<string | null>(null);
  // Re-keying discards the master key: gate the POST behind an explicit confirm.
  const [regenConfirm, setRegenConfirm] = useState(false);
  // milestones.fragmentCReceived (backend: ShareEscrow.delivered_at for the
  // notaire holder) is the Shard C custody signal — NOT notaire.confirmed,
  // which means the Plénitude appointment was confirmed, a different fact.
  // Using the wrong field here either hides "regenerate" for a Standard-path
  // vault (notaire.confirmed is always false there) or wrongly hides it for a
  // Plénitude vault whose appointment is confirmed but Shard C genuinely
  // isn't yet.
  const canRegenerate =
    summary.notaire !== null &&
    !summary.milestones.fragmentCReceived &&
    summary.counts.documents === 0;

  async function handleRegenerate() {
    setRegenBusy(true);
    setRegenError(null);
    try {
      const res = await apiFetch(`/api/v1/vaults/${summary.id}/ceremony/reset/`, {
        method: "POST",
      });
      if (!res.ok) {
        // 409 → C already delivered, or the vault now holds documents. Surface the
        // server's reason; the affordance is gated but state can change under us.
        const body = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(body.detail ?? t("regenError"));
      }
      router.push(`/coffre/nouveau?regenerate=${summary.id}`);
    } catch (err) {
      setRegenError(err instanceof Error ? err.message : t("regenError"));
      setRegenBusy(false);
    }
    // On success we navigate away — leave busy set so the button can't re-fire.
  }
  // The drawer body. Set when opening (in the handler, never in an effect) and left
  // in place on close, so the content stays rendered while the panel slides out.
  const [drawerContent, setDrawerContent] = useState<Selected | null>(null);
  function openDrawer(s: Selected) {
    setDrawerContent(s);
    setSelected(s);
    setRegenConfirm(false);
    setRegenError(null);
  }

  // Esc closes the drawer.
  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  // Scroll-spy: highlight the nav entry for the section currently in view.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) setActiveSection(visible[0].target.id.replace("sec-", ""));
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    SECTION_IDS.forEach((id) => {
      const el = document.getElementById(`sec-${id}`);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  function scrollToSection(id: string) {
    document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function onNav(item: (typeof NAV)[number]) {
    if ("soon" in item && item.soon) {
      if (item.id === "notaire") {
        openDrawer({
          kind: "info",
          title: t("navNotaire"),
          body: summary.notaire
            ? t("notaireDrawerBody", { name: summary.notaire.name, city: summary.notaire.city })
            : t("notaireDrawerBodyEmpty"),
        });
      } else {
        openDrawer({
          kind: "info",
          title: t("navTransmission"),
          body: t("transmissionDrawerBody"),
        });
      }
      return;
    }
    setActiveSection(item.id);
    scrollToSection(item.id);
  }

  const initials = summary.ownerName
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");

  const completeness = summary.completeness; // backend-owned, dynamic

  const metrics = [
    { label: t("navDocuments"), value: String(summary.counts.documents), icon: FileTextIcon, target: "documents" as const },
    { label: t("navPatrimoine"), value: String(summary.counts.assets), icon: BankIcon, target: "patrimoine" as const },
    { label: t("navBeneficiaires"), value: String(summary.counts.beneficiaries), icon: UsersIcon, target: "beneficiaires" as const },
    {
      label: t("navNotaire"),
      value: summary.notaire?.confirmed ? t("notaireConfirmed") : t("notairePending"),
      icon: ScalesIcon,
      target: "notaire" as const,
    },
  ];

  const drawerOpen = selected !== null;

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
        {NAV.map((item) => {
          const { labelKey, icon: Icon, id } = item;
          const soon = "soon" in item && item.soon;
          const active = !soon && id === activeSection;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNav(item)}
              className="flex items-center gap-3 rounded-md px-3 py-2.5 text-left text-[0.78rem] transition-colors hover:bg-[rgba(196,160,80,0.1)]"
              style={
                active
                  ? { background: "rgba(196,160,80,0.18)", color: FOREST, fontWeight: 600 }
                  : { color: "rgba(15,26,10,0.55)" }
              }
            >
              <Icon size={16} weight={active ? "fill" : "regular"} color={active ? GOLD_DEEP : "rgba(15,26,10,0.5)"} aria-hidden="true" />
              <span className="truncate">{t(labelKey)}</span>
              {soon && (
                <span className="ml-auto text-[0.5rem] uppercase tracking-wider" style={{ color: "rgba(15,26,10,0.35)" }}>
                  {t("soonBadge")}
                </span>
              )}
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
            {t("searchPlaceholder")}
          </div>
          <div className="flex flex-shrink-0 items-center gap-4">
            <LangToggle tone="light" />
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
                    {t("logout")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable content */}
        <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6">
          {/* Status */}
          <div id="sec-overview" className="rounded-xl p-5" style={{ background: PANEL, scrollMarginTop: "72px" }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <SealCheckIcon size={20} weight="fill" color={GOLD_DEEP} aria-hidden="true" />
                  <span
                    className="text-lg font-semibold leading-tight"
                    style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: FOREST }}
                  >
                    {t("vaultReady")}
                  </span>
                </div>
                <p className="mt-1 text-xs" style={{ color: "rgba(15,26,10,0.5)" }}>
                  {summary.ownerName}
                  {summary.notaire ? ` · ${summary.notaire.name}, notaire · ${summary.notaire.city}` : ""}
                </p>
                {summary.maintenance?.active && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[0.7rem]" style={{ color: GOLD_DEEP }}>
                    <PulseIcon size={13} weight="bold" aria-hidden="true" />
                    {summary.maintenance.checkedThisMonth ? t("maintenanceUpToDate") : t("maintenanceActive")}
                  </p>
                )}
              </div>
              <span
                className="flex-shrink-0 rounded-md px-2.5 py-1 text-[0.66rem] font-bold"
                style={{ background: "rgba(196,160,80,0.18)", color: GOLD_DEEP }}
              >
                {t("completeBadge", { percent: completeness })}
              </span>
            </div>
            <div
              className="mt-3 h-1.5 w-full overflow-hidden rounded-full"
              style={{ background: "rgba(15,26,10,0.08)" }}
              role="progressbar"
              aria-valuenow={completeness}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full rounded-full" style={{ width: `${completeness}%`, background: GOLD }} />
            </div>
          </div>

          {/* Metric tiles — each scrolls to (or opens) its area */}
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {metrics.map(({ label, value, icon: Icon, target }) => (
              <button
                key={label}
                type="button"
                onClick={() => onNav(NAV.find((n) => n.id === target)!)}
                className="rounded-xl p-3.5 text-center transition-transform hover:-translate-y-px"
                style={{ background: PANEL }}
              >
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
              </button>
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
                  {t("nextStepEyebrow")}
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

          {/* Documents */}
          <div id="sec-documents" className="mt-7" style={{ scrollMarginTop: "72px" }}>
            <SectionLabel>{t("navDocuments")}</SectionLabel>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {summary.documents.map((d) => {
                const badge = DOC_BADGE[d.status];
                const isTodo = d.status === "todo";
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => openDrawer({ kind: "document", data: d })}
                    className="flex flex-col rounded-lg p-3.5 text-left transition-transform hover:-translate-y-px"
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
                        {t(badge.labelKey)}
                      </span>
                    </div>
                    <p className="text-[0.82rem] font-medium" style={{ color: isTodo ? "rgba(15,26,10,0.55)" : FOREST }}>
                      {d.title}
                    </p>
                    <p className="mt-1 text-[0.62rem]" style={{ fontFamily: "var(--font-geist-mono), monospace", color: "rgba(15,26,10,0.4)" }}>
                      {d.date ?? "—"}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Patrimoine */}
          <div id="sec-patrimoine" className="mt-7" style={{ scrollMarginTop: "72px" }}>
            <SectionLabel>{t("navPatrimoine")}</SectionLabel>
            <div className="space-y-2">
              {summary.assets.length === 0 && (
                <p className="rounded-lg px-4 py-3 text-[0.72rem]" style={{ background: PANEL, color: "rgba(15,26,10,0.5)" }}>
                  {t("patrimoineEmpty")}
                </p>
              )}
              {summary.assets.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => openDrawer({ kind: "asset", data: a })}
                  className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left transition-transform hover:-translate-y-px"
                  style={{ background: "#fff", border: "0.5px solid rgba(196,160,80,0.2)" }}
                >
                  <BankIcon size={16} color={GOLD_DEEP} aria-hidden="true" className="flex-shrink-0" />
                  <span className="flex-1 truncate text-[0.82rem] font-medium" style={{ color: FOREST }}>
                    {a.label}
                  </span>
                  <span className="flex-shrink-0 text-[0.66rem]" style={{ color: "rgba(15,26,10,0.45)" }}>
                    {a.detail ?? DOCUMENT_CATEGORY_LABELS[a.category] ?? a.category}
                  </span>
                </button>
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
                      {t("maintenanceTitle")}
                    </span>
                  </div>
                  <p className="mt-1.5 pl-[26px] text-[0.66rem]" style={{ color: "rgba(15,26,10,0.55)" }}>
                    {t("maintenanceDetail")}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Bénéficiaires */}
          <div id="sec-beneficiaires" className="mt-7" style={{ scrollMarginTop: "72px" }}>
            <SectionLabel>{t("navBeneficiaires")}</SectionLabel>
            <div className="space-y-2">
              {summary.beneficiaries.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => openDrawer({ kind: "beneficiary", data: b })}
                  className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left transition-transform hover:-translate-y-px"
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
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  openDrawer({
                    kind: "info",
                    title: t("addBeneficiary"),
                    body: t("addBeneficiaryDrawerBody"),
                  })
                }
                className="flex w-full items-center gap-2 rounded-lg px-4 py-3 text-[0.78rem] font-medium transition-opacity hover:opacity-80"
                style={{ border: "1px dashed rgba(196,160,80,0.4)", color: GOLD_DEEP }}
              >
                <PlusIcon size={14} weight="bold" aria-hidden="true" />
                {t("addBeneficiary")}
              </button>
            </div>
          </div>

          {/* Fragments cryptographiques */}
          <div id="sec-fragments" className="mt-7 pb-6" style={{ scrollMarginTop: "72px" }}>
            <SectionLabel>{t("fragmentsHeading")}</SectionLabel>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {summary.fragments.map((f) => {
                const Icon = FRAGMENT_ICON[f.holder];
                return (
                  <button
                    key={f.holder}
                    type="button"
                    onClick={() => openDrawer({ kind: "fragment", data: f })}
                    className="flex items-center gap-2.5 rounded-lg px-3.5 py-3 text-left transition-transform hover:-translate-y-px"
                    style={{ background: PANEL }}
                  >
                    <Icon size={16} weight="regular" color={GOLD_DEEP} aria-hidden="true" className="flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[0.56rem] uppercase tracking-wider" style={{ color: "rgba(15,26,10,0.45)" }}>
                        {t(FRAGMENT_TAG_KEY[f.holder])}
                      </div>
                      <div className="truncate text-xs font-medium" style={{ color: FOREST }}>
                        {f.label}
                      </div>
                    </div>
                    {f.held && <SealCheckIcon size={14} weight="fill" color={GOLD_DEEP} aria-hidden="true" className="flex-shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Detail drawer — slides in from the right when an item is clicked */}
      <div
        aria-hidden={!drawerOpen}
        onClick={() => setSelected(null)}
        className="fixed inset-0 z-40"
        style={{
          background: "rgba(15,26,10,0.35)",
          opacity: drawerOpen ? 1 : 0,
          pointerEvents: drawerOpen ? "auto" : "none",
          transition: "opacity 220ms ease",
        }}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-hidden={!drawerOpen}
        className="fixed right-0 top-0 z-50 flex h-full w-full max-w-sm flex-col"
        style={{
          background: "#faf8f2",
          borderLeft: "0.5px solid rgba(196,160,80,0.3)",
          transform: drawerOpen ? "translateX(0)" : "translateX(100%)",
          transition: `transform 360ms ${DRAWER_EASE}`,
          boxShadow: drawerOpen ? "-12px 0 40px rgba(15,26,10,0.18)" : "none",
        }}
      >
        {drawerContent && (
          <>
            <div className="flex items-start justify-between gap-3 px-5 py-4" style={{ borderBottom: "0.5px solid rgba(15,26,10,0.08)" }}>
              <div className="min-w-0">
                <div className="text-[0.56rem] font-semibold uppercase tracking-[0.18em]" style={{ color: GOLD_DEEP }}>
                  {drawerHeading(drawerContent, t).eyebrow}
                </div>
                <div
                  className="mt-1 text-base font-semibold leading-snug"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: FOREST }}
                >
                  {drawerHeading(drawerContent, t).title}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label={t("close")}
                className="flex-shrink-0 rounded-md p-1 transition-colors hover:bg-[rgba(15,26,10,0.06)]"
              >
                <XIcon size={18} color="rgba(15,26,10,0.5)" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              <DrawerBody s={drawerContent} />
              {/* Shard C recovery — only in the notaire (C) fragment drawer, and
                  only when C is undelivered on a still-empty vault (re-key is safe
                  when there is no encrypted content to strand). */}
              {drawerContent.kind === "fragment" &&
                drawerContent.data.holder === "notaire" &&
                !drawerContent.data.held &&
                canRegenerate && (
                  <div
                    className="mt-6 rounded-lg px-4 py-4"
                    style={{ background: "rgba(180,83,9,0.08)", border: "0.5px solid rgba(180,83,9,0.25)" }}
                  >
                    <p className="text-[0.74rem] font-semibold" style={{ color: AMBER }}>
                      {t("regenTitle")}
                    </p>
                    <p className="mt-1.5 text-[0.72rem] leading-relaxed" style={{ color: "rgba(15,26,10,0.6)" }}>
                      {t("regenExplain")}
                    </p>
                    {!regenConfirm ? (
                      <button
                        type="button"
                        onClick={() => setRegenConfirm(true)}
                        className="mt-3 inline-flex items-center gap-2 rounded-md px-3.5 py-2.5 text-xs font-semibold transition-opacity hover:opacity-90"
                        style={{ background: "transparent", color: AMBER, border: "1px solid rgba(180,83,9,0.4)" }}
                      >
                        <KeyIcon size={14} weight="regular" aria-hidden="true" />
                        {t("regenAction")}
                      </button>
                    ) : (
                      <div className="mt-3 flex flex-col gap-2">
                        <p className="text-[0.72rem] font-semibold" style={{ color: AMBER }}>
                          {t("regenConfirmPrompt")}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleRegenerate}
                            disabled={regenBusy}
                            className="inline-flex items-center gap-2 rounded-md px-3.5 py-2.5 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
                            style={{ background: FOREST, color: "#e8d9b0" }}
                          >
                            {regenBusy ? t("regenBusy") : t("regenConfirmAction")}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRegenConfirm(false);
                              setRegenError(null);
                            }}
                            disabled={regenBusy}
                            className="rounded-md px-3 py-2.5 text-xs font-medium transition-opacity hover:opacity-70 disabled:opacity-50"
                            style={{ color: "rgba(15,26,10,0.55)" }}
                          >
                            {t("regenCancel")}
                          </button>
                        </div>
                      </div>
                    )}
                    {regenError && (
                      <p className="mt-2 text-[0.72rem]" style={{ color: "#8b1a1a" }}>
                        {regenError}
                      </p>
                    )}
                  </div>
                )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
