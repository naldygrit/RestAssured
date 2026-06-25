"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useAuth } from "@/providers/AuthContext";
import { postLogin } from "@/lib/auth";
import { LangToggle } from "@/components/LangToggle";

// Dev/demo only — stripped from production builds via dead-code elimination.
const SHOW_DEMO = process.env.NODE_ENV !== "production";
const DEMO_EMAIL = "demo@restassured.fr";
const DEMO_PASSWORD = "restassured123";

export default function ConnexionPage() {
  const { login } = useAuth();
  const router = useRouter();
  const t = useTranslations("connexion");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function signIn(emailArg: string, passwordArg: string) {
    setError(null);
    setSubmitting(true);
    try {
      const token = await postLogin(emailArg, passwordArg);
      login(token);
      router.replace("/dashboard");
    } catch {
      setError(t("error"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await signIn(email, password);
  }

  return (
    <main className="flex min-h-screen flex-col">
      {/* Forest green header strip */}
      <div
        className="flex w-full items-center justify-between px-6 py-4"
        style={{ background: "#0f1a0a", borderBottom: "0.5px solid rgba(196,160,80,0.2)" }}
      >
        <span
          translate="no"
          suppressHydrationWarning
          className="notranslate text-base font-semibold tracking-wide"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "#e8d9b0", letterSpacing: "0.04em" }}
        >
          Rest<span style={{ color: "#c4a050" }}>Assured</span>
        </span>
        <LangToggle tone="dark" />
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16">
        <div
          className="w-full max-w-sm rounded-sm p-8"
          style={{ background: "#0f1a0a", border: "0.5px solid rgba(196,160,80,0.2)" }}
        >
          <h1
            className="mb-2 text-2xl font-medium text-ra-ivory"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("title")}
          </h1>
          <p className="mb-8 text-sm" style={{ color: "rgba(232,217,176,0.55)" }}>
            {t("subtitle")}
          </p>

          {error && (
            <div
              className="mb-6 rounded-sm px-4 py-3 text-sm"
              style={{ background: "rgba(239,68,68,0.12)", border: "0.5px solid rgba(239,68,68,0.35)", color: "#f87171" }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-widest"
                style={{ color: "rgba(196,160,80,0.4)" }}
              >
                {t("emailLabel")}
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-sm px-4 py-3 text-sm"
                style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)", color: "#e8d9b0" }}
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-widest"
                style={{ color: "rgba(196,160,80,0.4)" }}
              >
                {t("passwordLabel")}
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-sm px-4 py-3 text-sm"
                style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)", color: "#e8d9b0" }}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded py-3 text-sm font-bold tracking-wide transition-opacity disabled:opacity-60"
              style={{ background: "#c4a050", color: "#0f1a0a" }}
            >
              {submitting ? t("submitting") : t("submit")}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="flex-1" style={{ height: "0.5px", background: "rgba(196,160,80,0.2)" }} />
            <span className="text-xs" style={{ color: "rgba(232,217,176,0.3)" }}>{t("or")}</span>
            <div className="flex-1" style={{ height: "0.5px", background: "rgba(196,160,80,0.2)" }} />
          </div>

          {/* FranceConnect — deferred (flag: FRANCE_CONNECT, DINUM Datapass approval pending) */}
          <button
            disabled
            title={t("franceConnectTitle")}
            className="flex w-full items-center justify-center gap-2.5 rounded py-2.5 text-sm font-medium"
            style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.25)", color: "rgba(232,217,176,0.4)", cursor: "not-allowed" }}
          >
            <svg width="20" height="20" viewBox="0 0 60 40" fill="none" aria-hidden="true">
              <rect width="20" height="40" fill="#002395" />
              <rect x="20" width="20" height="40" fill="#EDEDED" />
              <rect x="40" width="20" height="40" fill="#ED2939" />
            </svg>
            {t("franceConnect", { brand: "FranceConnect" })}
          </button>

          {SHOW_DEMO && (
            <button
              type="button"
              onClick={() => signIn(DEMO_EMAIL, DEMO_PASSWORD)}
              disabled={submitting}
              className="mt-3 w-full rounded py-2.5 text-xs font-medium tracking-wide transition-opacity hover:opacity-80 disabled:opacity-60"
              style={{ background: "transparent", border: "0.5px solid rgba(196,160,80,0.3)", color: "rgba(232,217,176,0.7)" }}
            >
              {submitting ? t("submitting") : t("demo")}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
