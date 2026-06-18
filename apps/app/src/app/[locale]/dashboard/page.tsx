"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/AuthContext";
import { postLogout } from "@/lib/auth";

const STEPS = [
  { n: 1, label: "Informations personnelles", done: false },
  { n: 2, label: "Type de coffre", done: false },
  { n: 3, label: "Désignation du notaire", done: false },
  { n: 4, label: "Documents et bénéficiaires", done: false },
];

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
          Votre coffre est en cours de création.
        </h1>

        {/* Step indicator */}
        <div
          className="rounded-sm p-6"
          style={{ background: "#ffffff", border: "0.5px solid rgba(196,160,80,0.15)" }}
        >
          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">
            Étapes de configuration
          </p>
          <ol className="space-y-3">
            {STEPS.map(({ n, label, done }) => (
              <li key={n} className="flex items-center gap-3">
                <div
                  className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold"
                  style={
                    n === 1
                      ? { background: "#c4a050", color: "#0f1a0a" }
                      : done
                      ? { background: "#0ea5e9", color: "#fff" }
                      : { background: "#f1f5f9", color: "#94a3b8" }
                  }
                >
                  {done ? "✓" : n}
                </div>
                <span
                  className="text-sm"
                  style={{ color: n === 1 ? "#0f1a0a" : "#94a3b8", fontWeight: n === 1 ? 600 : 400 }}
                >
                  {label}
                </span>
                {n === 1 && (
                  <span
                    className="ml-auto rounded px-2 py-0.5 text-xs font-bold"
                    style={{ background: "rgba(196,160,80,0.12)", color: "#c4a050", border: "0.5px solid rgba(196,160,80,0.3)" }}
                  >
                    En cours
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>

        <p className="mt-6 text-xs leading-relaxed text-slate-400">
          La création complète de votre coffre prend environ 15 minutes.
          Votre notaire partenaire sera sélectionné à l'étape 3.
        </p>
      </div>
    </main>
  );
}
