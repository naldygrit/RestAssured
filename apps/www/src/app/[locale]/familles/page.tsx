import { setRequestLocale, getTranslations } from "next-intl/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pour les familles",
  description:
    "Organisez votre succession quel que soit votre situation familiale — célibataire, en couple, recomposé ou sous protection judiciaire.",
};

export default async function FamillesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("familles");

  const situations = t.raw("situations") as Array<{
    tag: string;
    headline: string;
    body: string;
    cta: string;
  }>;

  const faq = t.raw("faq") as Array<{ q: string; a: string }>;

  const pricing = t.raw("pricing") as Array<{
    name: string;
    standard: string;
    plenitude: string;
    sublabel: string;
  }>;

  return (
    <>
      <section className="bg-ra-forest text-ra-ivory">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-28">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ra-amber">
            {t("eyebrow")}
          </p>
          <h1
            className="text-4xl font-medium tracking-tight sm:text-5xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("heroTitle")}
            <br className="hidden sm:block" /> {t("heroTitleLine2")}
          </h1>
          <p
            className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed"
            style={{ color: "rgba(232,217,176,0.65)" }}
          >
            {t("heroSub")}
          </p>
          <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <a
              href="https://app.restassured.fr"
              className="rounded bg-ra-amber px-8 py-3.5 text-sm font-semibold text-ra-forest transition-opacity hover:opacity-90"
            >
              {t("cta1")}
            </a>
            <a
              href="#situations"
              className="rounded border px-8 py-3.5 text-sm font-semibold transition-colors"
              style={{ borderColor: "rgba(232,217,176,0.2)", color: "rgba(232,217,176,0.6)" }}
            >
              {t("cta2")}
            </a>
          </div>
        </div>
      </section>

      <section id="situations" className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2
            className="text-center text-3xl font-medium tracking-tight text-ra-forest sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("situationsTitle")}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-slate-600">
            {t("situationsSub")}
          </p>
          <div className="mt-14 grid gap-8 md:grid-cols-2">
            {situations.map(({ tag, headline, body, cta }) => (
              <div key={tag} className="rounded-sm border bg-ra-parchment p-8"
                style={{ borderColor: "rgba(196,160,80,0.2)" }}>
                <span
                  className="inline-block rounded px-3 py-1 text-xs font-semibold"
                  style={{ background: "rgba(14,165,233,0.1)", color: "#0369a1", border: "0.5px solid rgba(14,165,233,0.25)" }}
                >
                  {tag}
                </span>
                <h3 className="mt-4 text-lg font-medium leading-snug text-ra-forest"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
                  {headline}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{body}</p>
                <p className="mt-4 text-xs font-medium text-slate-400">
                  {t("recommended")} {cta}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-ra-parchment py-16 sm:py-20"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-medium tracking-tight text-ra-forest sm:text-3xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            {t("heartbeatTitle")}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-slate-600">
            {t("heartbeatBody")}
          </p>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-3xl font-medium tracking-tight text-ra-forest"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            {t("pricingTitle")}
          </h2>
          <p className="mt-3 text-center text-slate-500">
            {t("pricingSub")}
          </p>
          <div className="mt-10 overflow-x-auto rounded-sm border"
            style={{ borderColor: "rgba(196,160,80,0.2)" }}>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ra-parchment text-left text-xs font-semibold uppercase tracking-widest text-slate-500">
                  <th className="px-6 py-4">{t("pricingColFormule")}</th>
                  <th className="px-6 py-4">{t("pricingColStandard")}</th>
                  <th className="px-6 py-4">
                    {t("pricingColPlenitude")}{" "}
                    <span className="font-normal normal-case text-slate-400">
                      {t("pricingColPlenitudeSub")}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pricing.map(({ name, standard, plenitude, sublabel }) => (
                  <tr key={name} className="bg-white">
                    <td className="px-6 py-4 font-medium text-ra-forest">{name}</td>
                    <td className="px-6 py-4 text-ra-forest">
                      <span className="font-semibold">{standard}</span>
                      {sublabel && <span className="ml-1 text-xs text-slate-400">{sublabel}</span>}
                    </td>
                    <td className="px-6 py-4 font-semibold text-ra-forest">{plenitude}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-center text-xs text-slate-400">
            {t("pricingNote")}
          </p>
        </div>
      </section>

      <section className="bg-ra-parchment py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-medium tracking-tight text-ra-forest"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            {t("faqTitle")}
          </h2>
          <div className="mt-10 space-y-4">
            {faq.map(({ q, a }) => (
              <div key={q} className="rounded-sm border bg-white p-6"
                style={{ borderColor: "rgba(196,160,80,0.15)" }}>
                <p className="font-medium text-ra-forest">{q}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-ra-forest py-16 text-ra-ivory sm:py-20"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}>
        <div className="mx-auto max-w-2xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-medium tracking-tight sm:text-3xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            {t("ctaTitle")}
          </h2>
          <p className="mt-4" style={{ color: "rgba(232,217,176,0.65)" }}>
            {t("ctaSub")}
          </p>
          <a
            href="https://app.restassured.fr"
            className="mt-8 inline-block rounded bg-ra-amber px-8 py-3.5 text-sm font-semibold text-ra-forest transition-opacity hover:opacity-90"
          >
            {t("ctaButton")}
          </a>
        </div>
      </section>
    </>
  );
}
