"use client";

import { useEffect, useState } from "react";
import { getAccessToken } from "@/providers/AuthContext";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface MeasureRow {
  id: string;
  mandate_type: string;
  mandate_type_display: string;
  status: string;
  status_display: string;
  ward_name: string;
  vault_type: string | null;
  shard_c_pending: boolean;
  created_at: string;
}

interface DashboardData {
  org_id: string;
  org_name: string;
  is_active_org: boolean;
  total_active_wards: number;
  measures: MeasureRow[];
}

// ---------------------------------------------------------------------------
// Mandate type badge
// ---------------------------------------------------------------------------

const MANDATE_STYLE: Record<string, { bg: string; color: string }> = {
  mjpm_professional:    { bg: "rgba(34,97,34,0.12)",    color: "#1a5c1a" },
  habilitation_familiale: { bg: "rgba(196,160,80,0.18)", color: "#7a6020" },
  tutelle:              { bg: "rgba(80,80,160,0.12)",   color: "#2a2a7a" },
  curatelle:            { bg: "rgba(80,80,160,0.10)",   color: "#2a2a7a" },
  mpf:                  { bg: "rgba(160,100,40,0.12)",  color: "#7a4010" },
  sauvegarde:           { bg: "rgba(160,40,40,0.10)",   color: "#8b1a1a" },
};

function MandateBadge({ type, label }: { type: string; label: string }) {
  const style = MANDATE_STYLE[type] ?? { bg: "rgba(0,0,0,0.06)", color: "#333" };
  return (
    <span
      className="inline-flex items-center rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest"
      style={{
        background: style.bg,
        color: style.color,
        fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
      }}
    >
      {label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Status badge
// ---------------------------------------------------------------------------

const STATUS_STYLE: Record<string, { bg: string; color: string; dot: string }> = {
  active:           { bg: "rgba(34,97,34,0.12)",   color: "#1a5c1a", dot: "#1a5c1a" },
  closed_death:     { bg: "rgba(160,40,40,0.10)",  color: "#8b1a1a", dot: "#8b1a1a" },
  closed_recovery:  { bg: "rgba(80,80,160,0.10)",  color: "#2a2a7a", dot: "#2a2a7a" },
  closed_other:     { bg: "rgba(100,100,100,0.10)", color: "#444",   dot: "#888"    },
};

function StatusBadge({ status, label }: { status: string; label: string }) {
  const style = STATUS_STYLE[status] ?? STATUS_STYLE["closed_other"];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest"
      style={{
        background: style.bg,
        color: style.color,
        fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: style.dot }} />
      {label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Ward row
// ---------------------------------------------------------------------------

function WardRow({ measure }: { measure: MeasureRow }) {
  const dateStr = new Date(measure.created_at).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <div
      className="rounded-sm px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
      style={{ background: "rgba(196,160,80,0.05)", border: "0.5px solid rgba(196,160,80,0.2)" }}
    >
      {/* Left — ward identity */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className="text-sm font-semibold text-ra-forest"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            {measure.ward_name}
          </span>
          <MandateBadge type={measure.mandate_type} label={measure.mandate_type_display} />
        </div>
        <span
          className="text-[10px] text-ra-forest/40 tracking-wide"
          style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
        >
          Mesure ouverte le {dateStr}
        </span>
      </div>

      {/* Right — status indicators */}
      <div className="flex flex-row sm:flex-col items-center sm:items-end gap-2 sm:gap-1.5 flex-wrap sm:flex-nowrap">
        <StatusBadge status={measure.status} label={measure.status_display} />

        {measure.shard_c_pending && (
          <span
            className="inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest"
            style={{
              background: "rgba(196,160,80,0.18)",
              color: "#7a6020",
              fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: "#c4a050" }} />
            Clé en attente
          </span>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pending-activation banner
// ---------------------------------------------------------------------------

function PendingActivationBanner() {
  return (
    <div
      className="rounded-sm px-5 py-4 mb-8"
      style={{ background: "rgba(196,160,80,0.08)", border: "0.5px solid rgba(196,160,80,0.3)" }}
    >
      <p
        className="text-xs font-semibold uppercase tracking-widest text-ra-amber/70 mb-1"
        style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
      >
        Compte en attente d'activation
      </p>
      <p className="text-sm text-ra-forest/70">
        Votre organisation a bien été enregistrée. Notre équipe va valider votre dossier sous 48 h
        ouvrées et activer votre accès mandataire.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main dashboard
// ---------------------------------------------------------------------------

export function MJPMDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const token = getAccessToken();
    fetch("/api/v1/mjpm/dashboard/", {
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
  }, []);

  const activeCount = data?.measures.filter((m) => m.status === "active").length ?? 0;
  const closedCount = (data?.measures.length ?? 0) - activeCount;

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
            Espace mandataire
          </span>
        </span>
      </header>

      <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">

        {/* Error */}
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
            {/* Pending activation banner */}
            {!data.is_active_org && <PendingActivationBanner />}

            {/* Ward list */}
            <section className="mb-10">
              <div className="flex items-baseline justify-between mb-5">
                <div>
                  <p
                    className="mb-0.5 text-xs font-semibold uppercase tracking-widest text-ra-amber/60"
                    style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
                  >
                    {data.org_name}
                  </p>
                  <h2
                    className="text-xl font-semibold text-ra-forest"
                    style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                  >
                    Mesures de protection
                  </h2>
                </div>

                {/* Count chips */}
                <div className="flex items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-[10px] font-semibold tracking-widest"
                    style={{
                      background: "rgba(34,97,34,0.10)",
                      color: "#1a5c1a",
                      fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
                    }}
                  >
                    {activeCount} actif{activeCount !== 1 ? "s" : ""}
                  </span>
                  {closedCount > 0 && (
                    <span
                      className="inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-[10px] font-semibold tracking-widest"
                      style={{
                        background: "rgba(100,100,100,0.08)",
                        color: "#666",
                        fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
                      }}
                    >
                      {closedCount} clôturé{closedCount !== 1 ? "s" : ""}
                    </span>
                  )}
                </div>
              </div>

              {data.measures.length === 0 ? (
                <p className="text-sm text-ra-forest/50 italic">
                  Aucune mesure enregistrée pour le moment.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {data.measures.map((m) => (
                    <WardRow key={m.id} measure={m} />
                  ))}
                </div>
              )}
            </section>

            {/* Stubs — Sessions 12+ */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <StubCard
                label="Déclarer le décès"
                detail="Transmission acte — Session 12"
              />
              <StubCard
                label="Déclenchement Concierge"
                detail="Clôture par pupille — Session 13"
              />
            </div>
          </>
        )}
      </div>
    </main>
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
