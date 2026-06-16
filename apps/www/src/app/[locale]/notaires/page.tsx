import type { Metadata } from "next";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { RoiCalculator } from "@/components/notaires/RoiCalculator";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return locale === "en"
    ? { title: "For notaire partners", description: "RestAssured cuts document collection from 4-6 hours to under 30 minutes per succession file. Become a partner notaire." }
    : { title: "Pour les notaires partenaires", description: "RestAssured réduit la collecte de documents de 4-6 heures à moins de 30 minutes par dossier. Devenez notaire partenaire." };
}

const CICLADE_DEMO = [
  {
    institution: "Société Générale",
    type: "Livret A",
    reference: "LVA-**-**42",
    solde: "2 200 €",
    statut: "Transféré à la CDC depuis le 15 sept. 2024",
  },
  {
    institution: "BNP Paribas",
    type: "Assurance-vie",
    reference: "AV-2018-**17",
    solde: "1 950 €",
    statut: "Non réclamé — héritiers non identifiés",
  },
] as const;

export default async function NotairesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("notaires");

  const ROI_BENEFITS = t.raw("roiBenefits") as string[];
  const CASE_FILE_ITEMS = t.raw("caseFileItems") as string[];

  return (
    <>
      <section className="bg-ra-forest text-ra-ivory">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-28">
          <p className="mb-3 flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-widest text-ra-amber">
            <span className="inline-block h-px w-4 bg-ra-amber" aria-hidden="true" />
            {t("eyebrow")}
          </p>
          <h1
            className="text-4xl font-medium tracking-tight sm:text-5xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("heroTitle")}
            <br className="hidden sm:block" />
            <span style={{ color: "#c4a050" }}>{t("heroHighlight")}</span>
          </h1>
          <p
            className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed"
            style={{ color: "rgba(232,217,176,0.65)" }}
          >
            {t("heroSub")}
          </p>
          <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <a
              href="#devenir-partenaire"
              className="rounded bg-ra-amber px-8 py-3.5 text-sm font-semibold text-ra-forest transition-opacity hover:opacity-90"
            >
              {t("ctaPartner")}
            </a>
            <a
              href="#calculateur"
              className="rounded border px-8 py-3.5 text-sm font-semibold transition-colors"
              style={{ borderColor: "rgba(232,217,176,0.2)", color: "rgba(232,217,176,0.6)" }}
            >
              {t("ctaCalculate")}
            </a>
          </div>
        </div>
      </section>

      <section id="calculateur" className="bg-ra-parchment py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-start">
            <div>
              <h2
                className="text-3xl font-medium tracking-tight text-ra-forest"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                {t("roiTitle")}
              </h2>
              <p className="mt-4 text-lg text-slate-600">{t("roiBody")}</p>
              <div className="mt-8 space-y-4 text-sm text-slate-600">
                {ROI_BENEFITS.map((item) => (
                  <p key={item} className="flex items-start gap-3">
                    <span className="mt-0.5 flex-shrink-0 font-bold text-ra-amber">✓</span>
                    {item}
                  </p>
                ))}
              </div>
            </div>
            <RoiCalculator />
          </div>

          <div
            className="mt-10 rounded-sm border px-5 py-3"
            style={{ borderColor: "rgba(196,160,80,0.2)", background: "#ffffff" }}
          >
            <span className="text-sm font-semibold text-ra-forest">{t("dashboardLabel")}</span>
            <span className="ml-2 text-xs text-slate-500">{t("dashboardSub")}</span>
          </div>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2
            className="text-3xl font-medium tracking-tight text-ra-forest sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("caseFileTitle")}
          </h2>
          <p className="mt-4 max-w-2xl text-lg text-slate-600">{t("caseFileSub")}</p>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2">
            {CASE_FILE_ITEMS.map((item) => (
              <li
                key={item}
                className="flex items-start gap-3 rounded-sm border bg-ra-parchment p-4 text-sm text-slate-700"
                style={{ borderColor: "rgba(196,160,80,0.2)" }}
              >
                <span className="mt-0.5 flex-shrink-0 font-bold text-ra-amber">✓</span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-ra-parchment py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-baseline gap-4">
            <h2
              className="text-3xl font-medium tracking-tight text-ra-forest"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              {t("cicladeTitle")}
            </h2>
            <span
              className="rounded px-3 py-1 text-xs font-semibold"
              style={{ background: "rgba(196,160,80,0.12)", color: "#78350f", border: "0.5px solid rgba(196,160,80,0.3)" }}
            >
              {t("cicladeBadge")}
            </span>
          </div>
          <p className="mt-3 text-slate-600">{t("cicladeDesc")}</p>
          <div className="mt-8 overflow-x-auto rounded-sm border bg-white"
            style={{ borderColor: "rgba(196,160,80,0.2)" }}>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ra-parchment text-left text-xs font-semibold uppercase tracking-widest text-slate-500">
                  <th className="px-6 py-4">{t("cicladeColInstitution")}</th>
                  <th className="px-6 py-4">{t("cicladeColType")}</th>
                  <th className="px-6 py-4">{t("cicladeColRef")}</th>
                  <th className="px-6 py-4">{t("cicladeColSolde")}</th>
                  <th className="px-6 py-4">{t("cicladeColStatus")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {CICLADE_DEMO.map(({ institution, type, reference, solde, statut }) => (
                  <tr key={reference} className="bg-white">
                    <td className="px-6 py-4 font-medium text-ra-forest">{institution}</td>
                    <td className="px-6 py-4 text-slate-600">{type}</td>
                    <td className="px-6 py-4 font-mono text-slate-500">{reference}</td>
                    <td className="px-6 py-4 font-semibold text-ra-forest">{solde}</td>
                    <td className="px-6 py-4 text-slate-500">{statut}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-ra-parchment">
                  <td colSpan={3} className="px-6 py-3 text-sm font-semibold text-ra-forest">
                    {t("cicladeTotal")}
                  </td>
                  <td className="px-6 py-3 text-sm font-bold text-ra-forest">4 150 €</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-400">{t("cicladeNote")}</p>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2
            className="text-center text-3xl font-medium tracking-tight text-ra-forest sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("honoraireTitle")}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-slate-600">
            {t("honoraireSub")}
          </p>
          <div className="mt-10 rounded-sm border bg-ra-parchment p-8"
            style={{ borderColor: "rgba(196,160,80,0.2)" }}>
            <p className="text-sm leading-relaxed text-slate-700">{t("honoraireBody")}</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-sm border bg-white p-6"
                style={{ borderColor: "rgba(196,160,80,0.15)" }}>
                <p className="text-2xl font-bold text-ra-sky">149 €</p>
                <p className="mt-1 text-sm font-semibold text-ra-forest">{t("honoraireRA")}</p>
                <p className="mt-2 text-xs text-slate-500">{t("honoraireRADesc")}</p>
              </div>
              <div className="rounded-sm border bg-white p-6"
                style={{ borderColor: "rgba(196,160,80,0.15)" }}>
                <p className="text-2xl font-bold text-ra-amber">100 €</p>
                <p className="mt-1 text-sm font-semibold text-ra-forest">{t("honoraireNotaire")}</p>
                <p className="mt-2 text-xs text-slate-500">{t("honoraireNotaireDesc")}</p>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-400">{t("honoraireDisclaimer")}</p>
          </div>
        </div>
      </section>

      <section id="devenir-partenaire" className="bg-ra-forest py-20 text-ra-ivory sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}>
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <h2
            className="text-center text-3xl font-medium tracking-tight sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {t("joinTitle")}
          </h2>
          <p className="mt-4 text-center" style={{ color: "rgba(232,217,176,0.65)" }}>
            {t("joinSub")}
          </p>
          <form
            action="mailto:partenaires@restassured.fr"
            method="get"
            encType="text/plain"
            className="mt-10 space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-ra-amber/40">
                  {t("formName")}
                </label>
                <input
                  type="text" name="nom"
                  className="w-full rounded-sm px-4 py-3 text-sm text-ra-ivory placeholder-ra-ivory/25 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ra-amber"
                  style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)" }}
                  placeholder={t("formNamePlaceholder")}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-ra-amber/40">
                  {t("formEtude")}
                </label>
                <input
                  type="text" name="etude"
                  className="w-full rounded-sm px-4 py-3 text-sm text-ra-ivory placeholder-ra-ivory/25 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ra-amber"
                  style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)" }}
                  placeholder={t("formEtudePlaceholder")}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-ra-amber/40">
                  {t("formEmail")}
                </label>
                <input
                  type="email" name="email"
                  className="w-full rounded-sm px-4 py-3 text-sm text-ra-ivory placeholder-ra-ivory/25 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ra-amber"
                  style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)" }}
                  placeholder={t("formEmailPlaceholder")}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-ra-amber/40">
                  {t("formVille")}
                </label>
                <input
                  type="text" name="ville"
                  className="w-full rounded-sm px-4 py-3 text-sm text-ra-ivory placeholder-ra-ivory/25 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ra-amber"
                  style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)" }}
                  placeholder={t("formVillePlaceholder")}
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded bg-ra-amber py-3.5 text-sm font-semibold text-ra-forest transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2"
            >
              {t("formSubmit")}
            </button>
            <p className="text-center text-xs" style={{ color: "rgba(232,217,176,0.35)" }}>
              {t("formNote")}
            </p>
          </form>
        </div>
      </section>
    </>
  );
}
