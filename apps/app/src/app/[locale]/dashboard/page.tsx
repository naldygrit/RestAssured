"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/AuthContext";
import { postLogout } from "@/lib/auth";

export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();

  async function handleLogout() {
    await postLogout();
    router.replace("/connexion");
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

        <div
          className="rounded-sm p-8 flex flex-col gap-6"
          style={{ background: "#ffffff", border: "0.5px solid rgba(196,160,80,0.15)" }}
        >
          <div>
            <p className="text-sm font-medium text-ra-forest mb-1">Vous n'avez pas encore de coffre.</p>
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
      </div>
    </main>
  );
}
