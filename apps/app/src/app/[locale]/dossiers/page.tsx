"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/providers/AuthContext";
import { UserRole } from "@restassured/types";
import { NotaireDashboard } from "@/components/vault/NotaireDashboard";
import { MJPMDashboard } from "@/components/vault/MJPMDashboard";

export default function DossiersPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/connexion");
    }
  }, [loading, user, router]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-ra-parchment">
        <span
          className="text-xs tracking-widest text-ra-amber/50"
          style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
        >
          Chargement…
        </span>
      </main>
    );
  }

  if (!user) return null;

  if (user.role === UserRole.NOTAIRE) {
    return <NotaireDashboard />;
  }

  if (user.role === UserRole.MJPM_PRACTITIONER) {
    return <MJPMDashboard />;
  }

  // All other roles — 403
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-ra-parchment px-6">
      <p
        className="text-xs font-semibold uppercase tracking-widest text-ra-amber/60"
        style={{ fontFamily: "var(--font-jetbrains-mono), ui-monospace, monospace" }}
      >
        Accès refusé
      </p>
      <h1
        className="text-2xl font-semibold text-ra-forest"
        style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
      >
        Vous n'avez pas accès à cet espace.
      </h1>
      <p className="text-sm text-ra-forest/60">
        Cette section est réservée aux notaires et mandataires partenaires.
      </p>
    </main>
  );
}
