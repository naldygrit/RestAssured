"use client";

import { useEffect, useState } from "react";
import {
  ConnectAccountOnboarding,
  ConnectComponentsProvider,
} from "@stripe/react-connect-js";
import { loadConnectAndInitialize } from "@stripe/connect-js";
import { getAccessToken } from "@/providers/AuthContext";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface DocumentSummary {
  total_documents: number;
  categories_present: string[];
  completeness_flag: boolean;
  missing_categories: string[];
}

interface DossierVault {
  id: string;
  vault_type: string;
  owner_name: string;
  created_at: string;
  family_complexity: "simple" | "modérée" | "élevée";
  document_summary: DocumentSummary;
  shard_c_pending: boolean;
}

interface DashboardData {
  notaire_id: string;
  is_active_partner: boolean;
  vaults: DossierVault[];
}

// ---------------------------------------------------------------------------
// Stripe Connect initializer (lazy — only called when is_active_partner=false)
// ---------------------------------------------------------------------------

function createStripeInstance() {
  return loadConnectAndInitialize({
    publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "",
    fetchClientSecret: async () => {
      const token = getAccessToken();
      const res = await fetch("/api/v1/notaires/stripe/session/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!res.ok) throw new Error("Failed to fetch Stripe client secret");
      const data = (await res.json()) as { client_secret: string };
      return data.client_secret;
    },
    appearance: { overlays: "dialog" },
  });
}

// ---------------------------------------------------------------------------
// Complexity badge
// ---------------------------------------------------------------------------

const COMPLEXITY_STYLE: Record<string, { bg: string; label: string }> = {
  simple: { bg: "rgba(34,97,34,0.12)", label: "Simple" },
  "modérée": { bg: "rgba(196,160,80,0.18)", label: "Modérée" },
  "élevée": { bg: "rgba(160,40,40,0.14)", label: "Élevée" },
};

function ComplexityBadge({ level }: { level: string }) {
  const style = COMPLEXITY_STYLE[level] ?? COMPLEXITY_STYLE["simple"];
  return (
    <span
      className="inline-flex items-center rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest"
      style={{
        background: style.bg,
        color: "#0f1a0a",
        fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
      }}
    >
      {style.label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Vault row
// ---------------------------------------------------------------------------

const VAULT_TYPE_LABEL: Record<string, string> = {
  solo: "Solo",
  a_deux: "À deux",
  famille: "Famille",
  gardien_family: "Gardien (famille)",
  gardien_mjpm: "Gardien (MJPM)",
};

function VaultRow({ vault }: { vault: DossierVault }) {
  const dateStr = new Date(vault.created_at).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <div
      className="rounded-sm px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
      style={{ background: "rgba(196,160,80,0.05)", border: "0.5px solid rgba(196,160,80,0.2)" }}
    >
      {/* Left — vault identity */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className="text-sm font-semibold text-ra-forest"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            {vault.owner_name}
          </span>
          <span
            className="text-[10px] text-ra-amber/70 tracking-wider"
            style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
          >
            {VAULT_TYPE_LABEL[vault.vault_type] ?? vault.vault_type}
          </span>
          <ComplexityBadge level={vault.family_complexity} />
        </div>
        <span
          className="text-[10px] text-ra-forest/40 tracking-wide"
          style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
        >
          Créé le {dateStr}
        </span>
      </div>

      {/* Right — status indicators */}
      <div className="flex flex-row sm:flex-col items-center sm:items-end gap-2 sm:gap-1.5 flex-wrap sm:flex-nowrap">
        {/* Completeness flag — primary dossier signal */}
        <span
          className="inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest"
          style={{
            background: vault.document_summary.completeness_flag
              ? "rgba(34,97,34,0.12)"
              : "rgba(160,40,40,0.10)",
            color: vault.document_summary.completeness_flag ? "#1a5c1a" : "#8b1a1a",
            fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
          }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{
              background: vault.document_summary.completeness_flag ? "#1a5c1a" : "#8b1a1a",
            }}
          />
          {vault.document_summary.completeness_flag ? "Dossier complet" : "Dossier incomplet"}
        </span>

        {/* Shard C pending badge */}
        {vault.shard_c_pending && (
          <span
            className="inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest"
            style={{
              background: "rgba(196,160,80,0.18)",
              color: "#7a6020",
              fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: "#c4a050" }} />
            En attente de remise
          </span>
        )}

        {/* Document count */}
        <span
          className="text-[10px] text-ra-forest/40"
          style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
        >
          {vault.document_summary.total_documents} doc
          {vault.document_summary.total_documents !== 1 ? "s" : ""}
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main dashboard
// ---------------------------------------------------------------------------

export function NotaireDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [stripeInstance] = useState(() => createStripeInstance());

  useEffect(() => {
    let cancelled = false;
    const token = getAccessToken();
    fetch("/api/v1/notaires/dashboard/", {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<DashboardData>;
      })
      .then((json) => {
        if (!cancelled) setData(json);
      })
      .catch(() => {
        if (!cancelled) setError("Impossible de charger les données du tableau de bord.");
      });
    return () => { cancelled = true; };
  }, [refreshKey]);

  // At-a-glance counts, derived from the assigned coffres (no extra request).
  const vaults = data?.vaults ?? [];
  const pendingFragments = vaults.filter((v) => v.shard_c_pending).length;
  const incompleteCount = vaults.filter((v) => !v.document_summary.completeness_flag).length;

  return (
    <main className="flex min-h-screen flex-col bg-ra-parchment">
      {/* Header */}
      <header
        className="w-full px-6 py-4 flex items-center justify-between"
        style={{ background: "#0f1a0a", borderBottom: "0.5px solid rgba(196,160,80,0.2)" }}
      >
        <span
          className="text-base font-semibold tracking-wide"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "#e8d9b0", letterSpacing: "0.04em" }}
        >
          Rest<span style={{ color: "#c4a050" }}>Assured</span>
          <span
            className="ml-3 text-[10px] font-normal tracking-widest opacity-50"
            style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
          >
            Espace notaire
          </span>
        </span>
      </header>

      <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">

        {/* Stripe Connect onboarding — shown only until is_active_partner=true */}
        {data && !data.is_active_partner && (
          <section className="mb-10">
            <p
              className="mb-1 text-xs font-semibold uppercase tracking-widest text-ra-amber/60"
              style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
            >
              Finaliser votre compte partenaire
            </p>
            <h2
              className="mb-5 text-xl font-semibold text-ra-forest"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              Onboarding Stripe Connect
            </h2>
            <div
              className="rounded-sm overflow-hidden"
              style={{ border: "0.5px solid rgba(196,160,80,0.2)" }}
            >
              <ConnectComponentsProvider connectInstance={stripeInstance}>
                <ConnectAccountOnboarding
                  onExit={() => setRefreshKey((k) => k + 1)}
                />
              </ConnectComponentsProvider>
            </div>
          </section>
        )}

        {/* Error state */}
        {error && (
          <p
            className="text-sm text-red-700/70 mb-6"
            style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
          >
            {error}
          </p>
        )}

        {/* Loading */}
        {!data && !error && (
          <p
            className="text-xs tracking-widest text-ra-amber/40"
            style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
          >
            Chargement…
          </p>
        )}

        {data && (
          <>
            {/* At-a-glance dossier metrics — amber-accented when an item needs the notaire's attention */}
            <div className="mb-8 grid grid-cols-3 gap-3">
              <Metric label="Coffres actifs" value={vaults.length} />
              <Metric label="Fragments en attente" value={pendingFragments} accent={pendingFragments > 0} />
              <Metric label="Dossiers incomplets" value={incompleteCount} accent={incompleteCount > 0} />
            </div>

            {/* Vault list */}
            <section className="mb-10">
              <div className="flex items-baseline justify-between mb-5">
                <div>
                  <p
                    className="mb-0.5 text-xs font-semibold uppercase tracking-widest text-ra-amber/60"
                    style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
                  >
                    Coffres assignés
                  </p>
                  <h2
                    className="text-xl font-semibold text-ra-forest"
                    style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                  >
                    Dossiers en cours
                  </h2>
                </div>
                <span
                  className="text-xs text-ra-forest/40 tabular-nums"
                  style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
                >
                  {data.vaults.length} coffre{data.vaults.length !== 1 ? "s" : ""}
                </span>
              </div>

              {data.vaults.length === 0 ? (
                <p className="text-sm text-ra-forest/50 italic">
                  Aucun coffre assigné pour le moment.
                </p>
              ) : (
                <>
                  {/* Desktop — scannable table */}
                  <div className="hidden sm:block">
                    <DossierTableHeader />
                    <div className="flex flex-col gap-2">
                      {data.vaults.map((v) => (
                        <DossierTableRow key={v.id} vault={v} />
                      ))}
                    </div>
                  </div>
                  {/* Mobile — stacked cards */}
                  <div className="flex flex-col gap-3 sm:hidden">
                    {data.vaults.map((v) => (
                      <VaultRow key={v.id} vault={v} />
                    ))}
                  </div>
                </>
              )}
            </section>

            {/* Stubs — Sessions 13+ */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StubCard
                label="Déclaration de décès"
                detail="Transmission — Session 13"
              />
              <StubCard
                label="Rendez-vous Plénitude"
                detail="Planification — Session ultérieure"
              />
              <StubCard
                label="Honoraires"
                detail={
                  data.is_active_partner
                    ? "Compte Stripe Connect actif"
                    : "En attente d'activation Stripe"
                }
              />
            </div>
          </>
        )}
      </div>
    </main>
  );
}

// ---------------------------------------------------------------------------
// Desktop dossiers table
// ---------------------------------------------------------------------------

const DOSSIER_COLS = "grid-cols-[2fr_1fr_1fr_1.3fr_1.2fr]";
const MONO = "var(--font-jetbrains-mono), ui-monospace, monospace";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
}

function DossierTableHeader() {
  return (
    <div className={`grid ${DOSSIER_COLS} gap-3 px-4 pb-2`}>
      {["Titulaire", "Coffre", "Complexité", "Documents", "Fragment C"].map((h) => (
        <span
          key={h}
          className="text-[10px] font-semibold uppercase tracking-widest text-ra-amber/50"
          style={{ fontFamily: MONO }}
        >
          {h}
        </span>
      ))}
    </div>
  );
}

function DossierTableRow({ vault }: { vault: DossierVault }) {
  const complete = vault.document_summary.completeness_flag;
  const docCount = vault.document_summary.total_documents;
  return (
    <div
      className={`grid ${DOSSIER_COLS} items-center gap-3 rounded-sm px-4 py-3`}
      style={{ background: "rgba(196,160,80,0.05)", border: "0.5px solid rgba(196,160,80,0.2)" }}
    >
      {/* Titulaire */}
      <div className="min-w-0">
        <p
          className="truncate text-sm font-semibold text-ra-forest"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
        >
          {vault.owner_name}
        </p>
        <p className="text-[10px] text-ra-forest/40" style={{ fontFamily: MONO }}>
          Créé le {formatDate(vault.created_at)}
        </p>
      </div>

      {/* Coffre */}
      <span className="text-xs text-ra-forest/70" style={{ fontFamily: MONO }}>
        {VAULT_TYPE_LABEL[vault.vault_type] ?? vault.vault_type}
      </span>

      {/* Complexité */}
      <div>
        <ComplexityBadge level={vault.family_complexity} />
      </div>

      {/* Documents */}
      <div className="flex items-center gap-1.5 text-xs">
        <span
          className="h-1.5 w-1.5 flex-shrink-0 rounded-full"
          style={{ background: complete ? "#1a5c1a" : "#8b1a1a" }}
        />
        <span className="text-ra-forest/70">
          {docCount} doc{docCount !== 1 ? "s" : ""}
        </span>
        <span className="text-[10px]" style={{ color: complete ? "#1a5c1a" : "#8b1a1a", fontFamily: MONO }}>
          {complete ? "complet" : "incomplet"}
        </span>
      </div>

      {/* Fragment C */}
      <span
        className="inline-flex w-fit items-center gap-1.5 rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest"
        style={{
          background: vault.shard_c_pending ? "rgba(196,160,80,0.18)" : "rgba(34,97,34,0.12)",
          color: vault.shard_c_pending ? "#7a6020" : "#1a5c1a",
          fontFamily: MONO,
        }}
      >
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ background: vault.shard_c_pending ? "#c4a050" : "#1a5c1a" }}
        />
        {vault.shard_c_pending ? "En attente" : "Remis"}
      </span>
    </div>
  );
}

function Metric({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div
      className="rounded-sm px-4 py-3.5"
      style={{
        background: accent ? "rgba(196,160,80,0.13)" : "rgba(196,160,80,0.05)",
        border: "0.5px solid rgba(196,160,80,0.2)",
      }}
    >
      <p
        className="text-2xl font-semibold tabular-nums text-ra-forest"
        style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
      >
        {value}
      </p>
      <p
        className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest"
        style={{
          color: accent ? "#7a6020" : "rgba(196,160,80,0.6)",
          fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
        }}
      >
        {label}
      </p>
    </div>
  );
}

function StubCard({ label, detail }: { label: string; detail: string }) {
  return (
    <div
      className="rounded-sm px-4 py-4 flex flex-col gap-1"
      style={{ background: "rgba(196,160,80,0.04)", border: "0.5px solid rgba(196,160,80,0.15)" }}
    >
      <p
        className="text-[10px] font-semibold uppercase tracking-widest text-ra-amber/50"
        style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
      >
        {label}
      </p>
      <p className="text-xs text-ra-forest/50 italic">{detail}</p>
    </div>
  );
}
