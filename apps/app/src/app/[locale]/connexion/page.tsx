import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

export const metadata: Metadata = {
  title: "Connexion",
  description: "Connectez-vous à votre coffre RestAssured.",
};

export default async function ConnexionPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <main className="flex min-h-screen flex-col">
      {/* Forest green header strip */}
      <div
        className="w-full px-6 py-4"
        style={{ background: "#0f1a0a", borderBottom: "0.5px solid rgba(196,160,80,0.2)" }}
      >
        <span
          className="text-base font-semibold tracking-wide"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "#e8d9b0", letterSpacing: "0.04em" }}
        >
          Rest<span style={{ color: "#c4a050" }}>Assured</span>
        </span>
      </div>

      {/* Centred form area */}
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16">
        <div
          className="w-full max-w-sm rounded-sm p-8"
          style={{ background: "#0f1a0a", border: "0.5px solid rgba(196,160,80,0.2)" }}
        >
          <h1
            className="mb-2 text-2xl font-medium text-ra-ivory"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Connectez-vous à votre coffre
          </h1>
          <p className="mb-8 text-sm" style={{ color: "rgba(232,217,176,0.55)" }}>
            Interface de connexion — implémentation en Session 6.
          </p>

          <div className="mb-4">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-widest" style={{ color: "rgba(196,160,80,0.4)" }}>
              Adresse e-mail
            </label>
            <input type="email" disabled placeholder="vous@example.fr" className="w-full rounded-sm px-4 py-3 text-sm"
              style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)", color: "#e8d9b0", opacity: 0.6 }} />
          </div>

          <div className="mb-6">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-widest" style={{ color: "rgba(196,160,80,0.4)" }}>
              Mot de passe
            </label>
            <input type="password" disabled placeholder="••••••••" className="w-full rounded-sm px-4 py-3 text-sm"
              style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)", color: "#e8d9b0", opacity: 0.6 }} />
          </div>

          <button
            disabled
            title="Disponible Session 6"
            className="w-full rounded py-3 text-sm font-bold tracking-wide"
            style={{ background: "#c4a050", color: "#0f1a0a", opacity: 0.7, cursor: "not-allowed" }}
          >
            Se connecter
          </button>

          <div className="my-5 flex items-center gap-3">
            <div className="flex-1" style={{ height: "0.5px", background: "rgba(196,160,80,0.2)" }} />
            <span className="text-xs" style={{ color: "rgba(232,217,176,0.3)" }}>ou</span>
            <div className="flex-1" style={{ height: "0.5px", background: "rgba(196,160,80,0.2)" }} />
          </div>

          {/* FranceConnect — deferred to Session 6 (DINUM Datapass approval pending, flag: FRANCE_CONNECT) */}
          <button
            disabled
            title="Disponible Session 6"
            className="flex w-full items-center justify-center gap-2.5 rounded py-2.5 text-sm font-medium"
            style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.25)", color: "rgba(232,217,176,0.4)", cursor: "not-allowed" }}
          >
            <svg width="20" height="20" viewBox="0 0 60 40" fill="none" aria-hidden="true">
              <rect width="20" height="40" fill="#002395" />
              <rect x="20" width="20" height="40" fill="#EDEDED" />
              <rect x="40" width="20" height="40" fill="#ED2939" />
            </svg>
            Se connecter avec FranceConnect
          </button>

          <p className="mt-5 text-center text-xs" style={{ color: "rgba(232,217,176,0.25)" }}>
            Authentification disponible en Session 6.
          </p>
        </div>
      </div>
    </main>
  );
}
