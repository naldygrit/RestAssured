"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  ConnectAccountOnboarding,
  ConnectComponentsProvider,
} from "@stripe/react-connect-js";
import { loadConnectAndInitialize } from "@stripe/connect-js";
import { getAccessToken } from "@/providers/AuthContext";
import { apiFetch } from "@/lib/api";
import { LangToggle } from "@/components/LangToggle";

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
  shard_c_status: "absent" | "pending" | "delivered";
  shard_c_fingerprint: string | null;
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

const COMPLEXITY_STYLE: Record<string, { bg: string; labelKey: string }> = {
  simple: { bg: "rgba(34,97,34,0.12)", labelKey: "complexitySimple" },
  "modérée": { bg: "rgba(196,160,80,0.18)", labelKey: "complexityModerate" },
  "élevée": { bg: "rgba(160,40,40,0.14)", labelKey: "complexityHigh" },
};

// Fragment C custody — three states. "absent" (no escrow / post-reset) must read
// as neutral, never as the green "delivered" state (review finding #3).
const SHARD_C_STYLE: Record<string, { bg: string; color: string; dot: string; labelKey: string }> = {
  absent: { bg: "rgba(15,26,10,0.05)", color: "#5b6552", dot: "#9aa694", labelKey: "shardCAbsent" },
  pending: { bg: "rgba(196,160,80,0.18)", color: "#7a6020", dot: "#c4a050", labelKey: "pending" },
  delivered: { bg: "rgba(34,97,34,0.12)", color: "#1a5c1a", dot: "#1a5c1a", labelKey: "handedOver" },
};

function ComplexityBadge({ level }: { level: string }) {
  const t = useTranslations("notaire");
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
      {t(style.labelKey)}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Confirm Shard C custody — closes the notaire loop (flips delivered_at)
// ---------------------------------------------------------------------------

function ConfirmCustodyButton({
  vaultId,
  fingerprint,
  onConfirmed,
}: {
  vaultId: string;
  fingerprint: string | null;
  onConfirmed: () => void;
}) {
  const t = useTranslations("notaire");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // The notaire must actively compare the Shard C fingerprint against the QR/file
  // received out-of-band before confirming — otherwise "confirm receipt" is a
  // rubber-stamp. Gate the confirm on this explicit check.
  const [verified, setVerified] = useState(false);

  async function handleConfirm() {
    setBusy(true);
    setFailed(false);
    try {
      // apiFetch handles Bearer injection + silent-refresh-on-401 retry; a raw
      // fetch would report "failed" on an expired token for this trust-critical
      // custody confirmation instead of transparently refreshing.
      const res = await apiFetch(
        `/api/v1/notaires/vaults/${vaultId}/shards/C/confirm-custody/`,
        { method: "POST" },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      onConfirmed();
    } catch {
      // Surface the failure — confirming key receipt is trust-critical; the
      // notaire must know if it did not go through.
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col gap-1.5">
      {fingerprint && (
        <span className="inline-flex flex-col gap-1 rounded-sm px-2 py-1.5" style={{ background: "rgba(196,160,80,0.06)", border: "0.5px solid rgba(196,160,80,0.2)" }}>
          <span className="text-[9px] uppercase tracking-widest" style={{ color: "rgba(15,26,10,0.5)", fontFamily: MONO }}>
            {t("fingerprintLabel")}
          </span>
          <span className="break-all text-[10px] leading-snug" style={{ color: "#0f1a0a", fontFamily: MONO }}>
            {fingerprint}
          </span>
          <span className="text-[9px] leading-snug" style={{ color: "rgba(15,26,10,0.55)" }}>
            {t("fingerprintCompare")}
          </span>
          <label className="mt-0.5 inline-flex cursor-pointer items-center gap-1.5 text-[10px]" style={{ color: "#0f1a0a" }}>
            <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} className="h-3 w-3 flex-shrink-0" />
            {t("fingerprintVerified")}
          </label>
        </span>
      )}
      <button
        type="button"
        onClick={handleConfirm}
        disabled={busy || (fingerprint !== null && !verified)}
        className="inline-flex w-fit items-center rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest disabled:opacity-40"
        style={{
          background: "rgba(34,97,34,0.12)",
          color: "#1a5c1a",
          border: "0.5px solid rgba(34,97,34,0.3)",
          fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
        }}
      >
        {busy ? t("confirmingCustody") : t("confirmCustody")}
      </button>
      {failed && (
        <span className="text-[10px]" style={{ color: "#8b1a1a" }}>{t("confirmCustodyError")}</span>
      )}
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

function VaultRow({ vault, onConfirmed }: { vault: DossierVault; onConfirmed: () => void }) {
  const t = useTranslations("notaire");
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
          {t("createdOn", { date: dateStr })}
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
          {vault.document_summary.completeness_flag ? t("dossierComplete") : t("dossierIncomplete")}
        </span>

        {/* Shard C pending badge — only the pending state needs the notaire's action */}
        {vault.shard_c_status === "pending" && (
          <span
            className="inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest"
            style={{
              background: "rgba(196,160,80,0.18)",
              color: "#7a6020",
              fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace",
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: "#c4a050" }} />
            {t("awaitingHandover")}
          </span>
        )}

        {/* Confirm Shard C custody — notaire loop completion */}
        {vault.shard_c_status === "pending" && (
          <ConfirmCustodyButton vaultId={vault.id} fingerprint={vault.shard_c_fingerprint} onConfirmed={onConfirmed} />
        )}

        {/* Document count */}
        <span
          className="text-[10px] text-ra-forest/40"
          style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
        >
          {t("docCount", { count: vault.document_summary.total_documents })}
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main dashboard
// ---------------------------------------------------------------------------

export function NotaireDashboard() {
  const t = useTranslations("notaire");
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState(false);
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
        if (!cancelled) setError(true);
      });
    return () => { cancelled = true; };
  }, [refreshKey]);

  // At-a-glance counts, derived from the assigned coffres (no extra request).
  const vaults = data?.vaults ?? [];
  const pendingFragments = vaults.filter((v) => v.shard_c_status === "pending").length;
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
            {t("notaireSpace")}
          </span>
        </span>
        <LangToggle tone="dark" />
      </header>

      <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">

        {/* Stripe Connect onboarding — shown only until is_active_partner=true */}
        {data && !data.is_active_partner && (
          <section className="mb-10">
            <p
              className="mb-1 text-xs font-semibold uppercase tracking-widest text-ra-amber/60"
              style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
            >
              {t("finalizePartnerAccount")}
            </p>
            <h2
              className="mb-5 text-xl font-semibold text-ra-forest"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              {t("stripeConnectOnboarding")}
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
            {t("loadError")}
          </p>
        )}

        {/* Loading */}
        {!data && !error && (
          <p
            className="text-xs tracking-widest text-ra-amber/40"
            style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
          >
            {t("loading")}
          </p>
        )}

        {data && (
          <>
            {/* At-a-glance dossier metrics — amber-accented when an item needs the notaire's attention */}
            <div className="mb-8 grid grid-cols-3 gap-3">
              <Metric label={t("metricActiveVaults")} value={vaults.length} />
              <Metric label={t("metricPendingFragments")} value={pendingFragments} accent={pendingFragments > 0} />
              <Metric label={t("metricIncompleteDossiers")} value={incompleteCount} accent={incompleteCount > 0} />
            </div>

            {/* Vault list */}
            <section className="mb-10">
              <div className="flex items-baseline justify-between mb-5">
                <div>
                  <p
                    className="mb-0.5 text-xs font-semibold uppercase tracking-widest text-ra-amber/60"
                    style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
                  >
                    {t("assignedVaults")}
                  </p>
                  <h2
                    className="text-xl font-semibold text-ra-forest"
                    style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                  >
                    {t("dossiersInProgress")}
                  </h2>
                </div>
                <span
                  className="text-xs text-ra-forest/40 tabular-nums"
                  style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
                >
                  {t("vaultCount", { count: data.vaults.length })}
                </span>
              </div>

              {data.vaults.length === 0 ? (
                <p className="text-sm text-ra-forest/50 italic">
                  {t("noVaultsAssigned")}
                </p>
              ) : (
                <>
                  {/* Desktop — scannable table */}
                  <div className="hidden sm:block">
                    <DossierTableHeader />
                    <div className="flex flex-col gap-2">
                      {data.vaults.map((v) => (
                        <DossierTableRow
                          key={v.id}
                          vault={v}
                          onConfirmed={() => setRefreshKey((k) => k + 1)}
                        />
                      ))}
                    </div>
                  </div>
                  {/* Mobile — stacked cards */}
                  <div className="flex flex-col gap-3 sm:hidden">
                    {data.vaults.map((v) => (
                      <VaultRow
                        key={v.id}
                        vault={v}
                        onConfirmed={() => setRefreshKey((k) => k + 1)}
                      />
                    ))}
                  </div>
                </>
              )}
            </section>

            {/* Stubs — Sessions 13+ */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StubCard
                label={t("stubDeathDeclarationLabel")}
                detail={t("stubDeathDeclarationDetail")}
              />
              <StubCard
                label={t("stubPlenitudeLabel")}
                detail={t("stubPlenitudeDetail")}
              />
              <StubCard
                label={t("stubFeesLabel")}
                detail={
                  data.is_active_partner
                    ? t("stubFeesActive")
                    : t("stubFeesPending")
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
  const t = useTranslations("notaire");
  return (
    <div className={`grid ${DOSSIER_COLS} gap-3 px-4 pb-2`}>
      {(t.raw("columns") as string[]).map((h) => (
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

function DossierTableRow({ vault, onConfirmed }: { vault: DossierVault; onConfirmed: () => void }) {
  const t = useTranslations("notaire");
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
          {t("createdOn", { date: formatDate(vault.created_at) })}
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
          {t("docCount", { count: docCount })}
        </span>
        <span className="text-[10px]" style={{ color: complete ? "#1a5c1a" : "#8b1a1a", fontFamily: MONO }}>
          {complete ? t("complete") : t("incomplete")}
        </span>
      </div>

      {/* Fragment C — three states; absent is neutral, never false-green */}
      <div className="flex flex-col items-start gap-1.5">
        {(() => {
          const sc = SHARD_C_STYLE[vault.shard_c_status] ?? SHARD_C_STYLE.absent;
          return (
            <span
              className="inline-flex w-fit items-center gap-1.5 rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest"
              style={{ background: sc.bg, color: sc.color, fontFamily: MONO }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: sc.dot }} />
              {t(sc.labelKey)}
            </span>
          );
        })()}
        {vault.shard_c_status === "pending" && (
          <ConfirmCustodyButton vaultId={vault.id} fingerprint={vault.shard_c_fingerprint} onConfirmed={onConfirmed} />
        )}
      </div>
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
