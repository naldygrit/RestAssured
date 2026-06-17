import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { FadeUp } from "@/components/motion/FadeUp";
import { VaultCardsSection } from "@/components/sections/VaultCardsSection";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return locale === "en"
    ? { title: "RestAssured | Vaults", description: "Solo, Joint, Protection — three plans anchored in the French notariat. Local encryption, certified transfer, for life." }
    : { title: "RestAssured — Choisissez votre coffre-fort", description: "Solo, À deux, Protection — trois formules ancrées dans le notariat français. Chiffrement local, transmission certifiée, à vie." };
}

export default async function CoffresPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("coffres");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const vaults = t.raw("vaults") as any[];

  return (
    <>
      {/* Hero */}
      <section className="bg-ra-forest text-ra-ivory">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <FadeUp>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ra-amber">
              {t("eyebrow")}
            </p>
          </FadeUp>
          <FadeUp delay={0.08}>
            <h1
              className="text-4xl font-medium tracking-tight text-ra-ivory sm:text-5xl"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              {t("heroTitle")}{" "}
              <span style={{ color: "#c4a050" }}>{t("heroHighlight")}</span>
            </h1>
          </FadeUp>
          <FadeUp delay={0.16}>
            <p
              className="mt-5 max-w-xl text-base leading-relaxed"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.7)" }}
            >
              {t("heroSub")}
            </p>
          </FadeUp>
        </div>
      </section>

      {/* Coffres */}
      <section
        className="bg-white py-16 sm:py-24"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <VaultCardsSection vaults={vaults} cols={3} />

          {/* Add-on section */}
          <div className="mt-10 space-y-2">
            <div
              className="flex items-start gap-4 rounded-sm border px-5 py-3"
              style={{ borderColor: "rgba(196,160,80,0.2)", background: "#f9f6f0" }}
            >
              <div className="flex-1 min-w-0">
                <span className="text-sm font-semibold text-ra-forest">{t("addOns.plenitudeTitle")}</span>
                <p className="mt-0.5 text-xs text-slate-500">
                  {t("addOns.plenitudeDesc")}
                </p>
              </div>
              <div className="flex-shrink-0 text-right">
                <span className="text-sm font-bold text-ra-forest">{t("addOns.plenitudePrice")}</span>
                <p className="mt-0.5 text-xs text-slate-400">{t("addOns.plenitudePriceSub")}</p>
              </div>
            </div>
            <div
              className="flex items-start gap-4 rounded-sm border px-5 py-3"
              style={{ borderColor: "rgba(196,160,80,0.15)", background: "#fafaf9" }}
            >
              <div className="flex-1 min-w-0">
                <span className="text-sm font-semibold text-ra-forest">{t("addOns.veilleTitle")}</span>
                <p className="mt-0.5 text-xs text-slate-500">
                  {t("addOns.veilleDesc")}
                </p>
              </div>
              <div className="flex-shrink-0 text-right">
                <span className="text-sm font-bold text-ra-forest">
                  {t("addOns.veillePrice")} <span className="text-xs font-normal text-slate-400">{t("addOns.veilleUnit")}</span>
                </span>
              </div>
            </div>
            <div
              className="flex items-start gap-4 rounded-sm border px-5 py-3"
              style={{ borderColor: "rgba(196,160,80,0.1)", background: "#f9f6f0" }}
            >
              <div className="flex-1 min-w-0">
                <span className="text-sm font-semibold text-ra-forest">{t("addOns.conciergeTitle")}</span>
                <p className="mt-0.5 text-xs text-slate-500">
                  {t("addOns.conciergeDesc")}
                </p>
              </div>
              <div className="flex-shrink-0 text-right">
                <span className="text-sm font-bold text-ra-forest">{t("addOns.conciergePrice")}</span>
                <p className="mt-0.5 text-xs text-slate-400">{t("addOns.conciergePriceSub")}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* À deux legal note */}
      <section
        className="bg-ra-parchment py-12 sm:py-16"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
              {t("legalNote.eyebrow")}
            </p>
            <p className="text-sm leading-relaxed text-slate-600">
              {t("legalNote.body")}
            </p>
          </div>
        </div>
      </section>

      {/* CTA strip */}
      <section
        className="bg-ra-forest py-14 sm:py-16"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center">
          <p
            className="text-2xl font-medium text-ra-ivory sm:text-3xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("ctaHeading")}{" "}
            <span style={{ color: "#c4a050" }}>{t("ctaHighlight")}</span>
          </p>
          <a
            href="https://app.restassured.fr"
            className="mt-6 inline-block rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
          >
            {t("ctaButton")}
          </a>
        </div>
      </section>
    </>
  );
}
