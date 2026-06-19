import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FadeUp } from "@/components/motion/FadeUp";
import { VaultCardsSection } from "@/components/sections/VaultCardsSection";

export const metadata: Metadata = {
  title: "RestAssured — Vaults",
  description: "Solo, À deux, Proche. Three vaults anchored in the French notarial system.",
};

type Vault = { tier: string; name: string; tagline?: string; pricePrefix?: string; price: string; priceSub?: string; extra: string; desc: string; urgent: boolean; isMjpm: boolean };

export default async function CoffresPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("coffres");

  const vaults = (t.raw("vaults") as Vault[]).map((v) => ({ ...v, urgent: v.urgent ?? false }));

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
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <VaultCardsSection vaults={vaults} cols={3} />

          <div className="mt-10 space-y-2">
            <div className="flex items-start gap-4 rounded-sm border px-5 py-3"
              style={{ borderColor: "rgba(196,160,80,0.2)", background: "#f9f6f0" }}>
              <div className="flex-1 min-w-0">
                <span className="text-sm font-semibold text-ra-forest">Plénitude</span>
                <p className="mt-0.5 text-xs text-slate-500">{t("plenitudeDesc")}</p>
              </div>
              <div className="flex-shrink-0 text-right">
                <span className="text-sm font-bold text-ra-forest">+€100</span>
                <p className="mt-0.5 text-xs text-slate-400">{t("plenitudeNote")}</p>
              </div>
            </div>
            <div className="flex items-start gap-4 rounded-sm border px-5 py-3"
              style={{ borderColor: "rgba(196,160,80,0.15)", background: "#fafaf9" }}>
              <div className="flex-1 min-w-0">
                <span className="text-sm font-semibold text-ra-forest">Maintenance du coffre</span>
                <p className="mt-0.5 text-xs text-slate-500">{t("vigilDesc")}</p>
              </div>
              <div className="flex-shrink-0 text-right">
                <span className="text-sm font-bold text-ra-forest">
                  {t("vigilPrice")} <span className="text-xs font-normal text-slate-400">{t("vigilUnit")}</span>
                </span>
              </div>
            </div>
            <div className="flex items-start gap-4 rounded-sm border px-5 py-3"
              style={{ borderColor: "rgba(196,160,80,0.1)", background: "#f9f6f0" }}>
              <div className="flex-1 min-w-0">
                <span className="text-sm font-semibold text-ra-forest">Concierge</span>
                <p className="mt-0.5 text-xs text-slate-500">{t("conciergeDesc")}</p>
              </div>
              <div className="flex-shrink-0 text-right">
                <span className="text-sm font-bold text-ra-forest">{t("conciergePrice")}</span>
                <p className="mt-0.5 text-xs text-slate-400">{t("conciergeNote")}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-ra-parchment py-12 sm:py-16" style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
              {t("legalLabel")}
            </p>
            <p className="text-sm leading-relaxed text-slate-600">{t("legalBody")}</p>
          </div>
        </div>
      </section>

      <section className="bg-ra-forest py-14 sm:py-16" style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}>
        <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center">
          <p className="text-2xl font-medium text-ra-ivory sm:text-3xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            {t("ctaText")}{" "}
            <span style={{ color: "#c4a050" }}>{t("ctaAccent")}</span>
          </p>
          <a href="https://app.restassured.fr"
            className="mt-6 inline-block rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97]">
            {t("ctaButton")}
          </a>
        </div>
      </section>
    </>
  );
}
