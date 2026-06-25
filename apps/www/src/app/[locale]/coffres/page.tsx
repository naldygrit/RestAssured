import type { Metadata } from "next";
import { APP_URL } from "@/lib/appUrl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FadeUp } from "@/components/motion/FadeUp";
import { VaultCardsSection } from "@/components/sections/VaultCardsSection";
import { AddOnCards } from "@/components/sections/AddOnCards";

export const metadata: Metadata = {
  title: "RestAssured — Vaults",
  description: "Solo, À deux, Proche protégé. Three vaults anchored in the French notarial system.",
};

type Vault = { tier: string; name: string; tagline?: string; pricePrefix?: string; price: string; priceSub?: string; plenitudePrice?: string; features?: readonly string[]; extra: string; desc: string; urgent: boolean; isMjpm: boolean };

export default async function CoffresPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("coffres");

  const vaults = (t.raw("vaults") as Vault[]).map((v) => ({ ...v, urgent: v.urgent ?? false }));
  const protectionAddons = t.raw("protectionAddons") as {
    key: "maintenance" | "concierge";
    name: string;
    price: string;
    priceUnit: string;
    timing: string;
    tagline: string;
    features: readonly string[];
  }[];

  return (
    <>
      <section className="bg-ra-forest text-ra-ivory">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <FadeUp>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ra-amber">
              {t("eyebrow")}
            </p>
          </FadeUp>
          <FadeUp delay={0.08}>
            <h1 className="text-4xl font-medium tracking-tight text-ra-ivory sm:text-5xl"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
              {t("heading")}{" "}
              <span style={{ color: "#c4a050" }}>{t("headingAccent")}</span>
            </h1>
          </FadeUp>
          <FadeUp delay={0.16}>
            <p className="mt-5 max-w-xl text-base leading-relaxed"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.7)" }}>
              {t("sub")}
            </p>
          </FadeUp>
        </div>
      </section>

      <section className="bg-white py-16 sm:py-24" style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <VaultCardsSection vaults={vaults} cols={3} />

          {/* Inclus dans tous les coffres — the two free, notaire-free templates (Standard) */}
          <div className="mx-auto mt-10 max-w-3xl text-center sm:mt-14">
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ra-amber">
              {t("includedLabel")}
            </p>
            <ul className="flex flex-col items-center gap-2 sm:flex-row sm:justify-center sm:gap-8">
              {(t.raw("includedItems") as string[]).map((item) => (
                <li key={item} className="flex items-center gap-2 text-sm text-ra-forest">
                  <span style={{ color: "#c4a050" }} aria-hidden="true">✦</span>
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-slate-500">{t("includedNote")}</p>
          </div>
        </div>
      </section>

      {/* Le rôle du notaire — sealing model frames why the notaire holds a key, then Plénitude (meeting them in person) */}
      <section className="bg-ra-parchment py-12 sm:py-16" style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          {/* Sealing model — section intro: establishes the notaire's role */}
          <div className="mb-8 max-w-2xl">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-ra-amber">
              Le rôle du notaire
            </p>
            <h2
              className="text-2xl font-medium tracking-tight text-ra-forest sm:text-3xl"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              {t("keysLabel")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">{t("keysNote")}</p>
          </div>
          {/* Plénitude dark card — meeting that notaire in person */}
          <div
            className="overflow-hidden rounded-2xl"
            style={{ background: "#0f1a0a", border: "0.5px solid rgba(196,160,80,0.25)" }}
          >
            <div className="grid gap-8 p-7 sm:p-9 md:grid-cols-2 md:gap-10">
              {/* Left: framing */}
              <div className="min-w-0">
                <p
                  className="mb-3 text-xs font-semibold uppercase tracking-widest"
                  style={{ color: "rgba(196,160,80,0.75)" }}
                >
                  {t("plenitudeLabel")}
                </p>
                <p
                  className="text-2xl font-medium leading-snug text-ra-ivory"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
                >
                  Plénitude
                </p>
                <p className="mt-3 text-sm font-medium leading-relaxed" style={{ color: "rgba(232,217,176,0.85)" }}>
                  {t("plenitudeBridge")}
                </p>
                <div className="mt-6 flex items-baseline gap-2">
                  <span className="text-2xl font-bold" style={{ color: "#c4a050" }}>+€100</span>
                  <span className="text-xs" style={{ color: "rgba(232,217,176,0.5)" }}>{t("plenitudeNote")}</span>
                </div>
                <p className="mt-3 max-w-xs text-xs leading-relaxed" style={{ color: "rgba(232,217,176,0.55)" }}>
                  {t("plenitudeReversed")}
                </p>
                <p className="mt-2 max-w-xs text-xs leading-relaxed" style={{ color: "rgba(232,217,176,0.45)" }}>
                  {t("plenitudeActsNote")}
                </p>
              </div>
              {/* Right: what's included */}
              <ul className="space-y-3 md:border-l md:pl-10" style={{ borderColor: "rgba(196,160,80,0.18)" }}>
                {(t.raw("plenitudeChecklist") as string[]).map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span className="mt-0.5 flex-shrink-0" style={{ color: "#c4a050" }} aria-hidden="true">✦</span>
                    <span className="text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.9)" }}>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Add-ons */}
      <section className="bg-white py-14 sm:py-20" style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <AddOnCards
            addons={protectionAddons}
            title={t("addonsTitle")}
            reassure={t("addonsReassure")}
            heartbeatLabel={t("heartbeatLabel")}
          />
        </div>
      </section>

      {/* Article 968 — quiet legal footnote, subordinate to the Plénitude band above (no eyebrow) */}
      <section className="bg-white pb-12 sm:pb-16" style={{ borderTop: "0.5px solid rgba(196,160,80,0.1)" }}>
        <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:px-8">
          <p className="max-w-3xl text-xs leading-relaxed text-slate-500">
            <span className="font-semibold text-slate-700">{t("legalLabel")}.</span>{" "}
            {t("legalBody")}
          </p>
        </div>
      </section>

      <section className="bg-ra-forest py-14 sm:py-16" style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}>
        <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center">
          <p className="text-2xl font-medium text-ra-ivory sm:text-3xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            {t("ctaText")}{" "}
            <span style={{ color: "#c4a050" }}>{t("ctaAccent")}</span>
          </p>
          <a href={`${APP_URL}/commencer`}
            className="mt-6 inline-block rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97]">
            {t("ctaButton")}
          </a>
        </div>
      </section>
    </>
  );
}
