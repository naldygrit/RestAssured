import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { FadeUp } from "@/components/motion/FadeUp";

export const metadata: Metadata = {
  title: "RestAssured | Mandataires et protection des majeurs",
  description:
    "RestAssured crée un coffre au nom de la personne protégée, avec des droits d'accès calés exactement sur votre mandat. Tableau de bord multi-dossiers, notaire partenaire inclus.",
};

export default async function MjpmPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("mjpmPage");

  const features = t.raw("features") as Array<{ title: string; body: string }>;
  const mandates = t.raw("mandates") as string[];

  return (
    <>
      {/* Hero strip */}
      <section className="bg-ra-forest py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ra-amber">
              {t("eyebrow")}
            </p>
          </FadeUp>
          <FadeUp delay={0.1}>
            <h1
              className="text-3xl font-medium text-ra-ivory sm:text-4xl"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              {t("heroTitle")}
            </h1>
          </FadeUp>
          <FadeUp delay={0.2}>
            <p className="mt-4 max-w-xl text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.6)" }}>
              {t("heroSub")}
            </p>
          </FadeUp>
        </div>
      </section>

      {/* Pricing + features */}
      <section className="bg-ra-parchment py-14 sm:py-20" style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-start">

            <div>
              <h2
                className="text-2xl font-medium text-ra-forest sm:text-3xl"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                {t("pricingTitle")}
              </h2>
              <div className="mt-5 space-y-3">
                <div className="rounded-sm p-4" style={{ background: "#ffffff", border: "0.5px solid rgba(196,160,80,0.2)" }}>
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">{t("accessLabel")}</p>
                    <p className="text-lg font-semibold text-ra-forest whitespace-nowrap">{t("accessPrice")} <span className="text-sm font-normal text-slate-500">{t("accessUnit")}</span></p>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {t("accessDesc")}
                  </p>
                </div>
                <div className="rounded-sm p-4" style={{ background: "#f9f6f0", border: "0.5px solid rgba(196,160,80,0.2)" }}>
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">{t("wardLabel")}</p>
                    <p className="text-lg font-semibold text-ra-forest whitespace-nowrap">{t("wardPrice")} <span className="text-sm font-normal text-slate-500">{t("wardUnit")}</span></p>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {t("wardDesc")}
                  </p>
                </div>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-slate-400">
                {t("pricingExample")}<br />
                {t("pricingExampleNote")}
              </p>

              <div className="mt-6">
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">
                  {t("mandateLabel")}
                </p>
                <ul className="space-y-2">
                  {mandates.map((m) => (
                    <li key={m} className="flex items-center gap-2 text-sm text-slate-700">
                      <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full" style={{ background: "#c4a050" }} aria-hidden="true" />
                      {m}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              {features.map((item, i) => (
                <div
                  key={item.title}
                  className="rounded-sm p-4"
                  style={{ background: i % 2 === 0 ? "#ffffff" : "#f9f6f0", border: "0.5px solid rgba(196,160,80,0.15)" }}
                >
                  <p className="mb-1 text-sm font-semibold text-ra-forest">{item.title}</p>
                  <p className="text-sm leading-relaxed text-slate-500">{item.body}</p>
                </div>
              ))}
            </div>

          </div>
        </div>
      </section>

      {/* CTA strip */}
      <section className="bg-ra-forest py-14 sm:py-20" style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2
            className="text-2xl font-medium text-ra-ivory sm:text-3xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("ctaTitle")}
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.6)" }}>
            {t("ctaSub")}
          </p>
          <a
            href="mailto:partenaires@restassured.fr?subject=Partenariat%20MJPM%20%E2%80%94%20Coffre%20Protection"
            className="mt-6 inline-flex items-center gap-2 rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97]"
          >
            {t("ctaButton")}
          </a>
          <p className="mt-3 text-xs" style={{ color: "rgba(232,217,176,0.3)" }}>
            {t("ctaEmail")}
          </p>
        </div>
      </section>
    </>
  );
}
