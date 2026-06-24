"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { VaultSummary } from "@restassured/types";
import { useAuth } from "@/providers/AuthContext";
import { postLogout } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { VaultDashboard } from "@/components/vault/VaultDashboard";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// Contract-first: the dashboard fetches GET /api/v1/vaults/, expecting VaultSummary[].
// That endpoint is not implemented yet (returns 405 today) — so we degrade to the
// empty state. It lights up automatically once the backend serves the contract.
type LoadState = "loading" | "empty" | "ready";

export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [state, setState] = useState<LoadState>("loading");
  const [summary, setSummary] = useState<VaultSummary | null>(null);

  async function handleLogout() {
    await postLogout();
    router.replace("/connexion");
  }

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await apiFetch(`${API_BASE}/api/v1/vaults/`, {
          signal: controller.signal,
        });
        if (res.status === 401) {
          router.replace("/connexion");
          return;
        }
        if (!res.ok) {
          setState("empty");
          return;
        }
        const data = (await res.json()) as VaultSummary[] | { results?: VaultSummary[] };
        const list = Array.isArray(data) ? data : (data.results ?? []);
        if (list.length === 0) {
          setState("empty");
          return;
        }
        setSummary(list[0]);
        setState("ready");
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setState("empty");
      }
    })();
    return () => controller.abort();
  }, [router]);

  if (state === "ready" && summary) {
    return <VaultDashboard summary={summary} email={user?.email} onLogout={handleLogout} />;
  }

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
        </span>
        <div className="flex items-center gap-4">
          {user?.email && (
            <span
              className="text-[11px] hidden sm:block tracking-[0.55px]"
              style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace", color: "rgba(232,217,176,0.5)" }}
            >
              {user.email}
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="text-xs font-medium transition-opacity hover:opacity-70"
            style={{ color: "rgba(232,217,176,0.6)" }}
          >
            Déconnexion
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="mx-auto w-full max-w-2xl px-4 py-14 sm:px-6">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-ra-amber/60">
          Votre espace
        </p>
        <h1
          className="mb-8 text-2xl font-medium text-ra-forest sm:text-3xl"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
        >
          Bienvenue{user?.email ? `, ${user.email.split("@")[0]}` : ""}.
        </h1>

        {state === "loading" ? (
          <div
            className="rounded-sm p-8"
            style={{ background: "#ffffff", border: "0.5px solid rgba(196,160,80,0.15)" }}
          >
            <div className="h-4 w-40 animate-pulse rounded" style={{ background: "rgba(15,26,10,0.08)" }} />
            <div className="mt-3 h-3 w-full animate-pulse rounded" style={{ background: "rgba(15,26,10,0.06)" }} />
            <div className="mt-2 h-3 w-2/3 animate-pulse rounded" style={{ background: "rgba(15,26,10,0.06)" }} />
          </div>
        ) : (
          <div
            className="rounded-sm p-8 flex flex-col gap-6"
            style={{ background: "#ffffff", border: "0.5px solid rgba(196,160,80,0.15)" }}
          >
            <div>
              <p className="text-sm font-medium text-ra-forest mb-1">Vous n&apos;avez pas encore de coffre.</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                La création complète prend environ 15 minutes. Vous choisirez le type de coffre, désignerez votre notaire et ajouterez vos bénéficiaires.
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push("/coffre/nouveau")}
              className="self-start rounded px-6 py-3 text-sm font-semibold transition-opacity hover:opacity-80"
              style={{ background: "#0f1a0a", color: "#e8d9b0" }}
            >
              Créer mon coffre →
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
