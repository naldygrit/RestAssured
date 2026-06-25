import type { Metadata } from "next";
import { APP_URL } from "@/lib/appUrl";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { RoiCalculator } from "@/components/notaires/RoiCalculator";
import { NotaireDashboardMock } from "@/components/notaires/NotaireDashboardMock";

export const metadata: Metadata = {
  title: "For partner notaires",
  description: "RestAssured reduces document collection from 4-6 hours to under 30 minutes per file.",
};

type CicladeRow = { institution: string; type: string; reference: string; solde: string; statut: string };
type CicladeHeaders = { institution: string; type: string; reference: string; balance: string; status: string };
type Motion = { label: string; body: string };

export default async function NotairesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("notaires");

  const calcPoints = t.raw("calcPoints") as string[];
  const caseFileItems = t.raw("caseFileItems") as string[];
  const cicladeRows = t.raw("cicladeRows") as CicladeRow[];
  const cicladeHeaders = t.raw("cicladeHeaders") as CicladeHeaders;
  const motions = t.raw("motions") as Motion[];

  return (
    <>
      <section className="bg-ra-forest text-ra-ivory">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-28">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ra-amber">
            {t("eyebrow")}
          </p>
          <h1 className="text-4xl font-medium tracking-tight sm:text-5xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            {t("heading")}
            <br className="hidden sm:block" />
            <span style={{ color: "#c4a050" }}>{t("headingAccent")}</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed"
            style={{ color: "rgba(232,217,176,0.65)" }}>
            {t("sub")}
          </p>
          <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <a href="#devenir-partenaire"
              className="rounded bg-ra-amber px-8 py-3.5 text-sm font-semibold text-ra-forest transition-opacity hover:opacity-90">
              {t("cta1")}
            </a>
            <a href="#calculateur" className="rounded border px-8 py-3.5 text-sm font-semibold transition-colors"
              style={{ borderColor: "rgba(232,217,176,0.2)", color: "rgba(232,217,176,0.6)" }}>
              {t("cta2")}
            </a>
          </div>
        </div>
      </section>

      <section id="calculateur" className="bg-ra-parchment py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {/* The product first: the structured dossier the notaire works from */}
          <div>
            <p className="mb-4 text-sm font-semibold text-ra-forest">{t("dashboardLabel")}</p>
            <NotaireDashboardMock />
          </div>

          {/* Then quantify the value it creates */}
          <div className="mt-16 grid gap-12 lg:grid-cols-2 lg:items-start">
            <div>
              <h2 className="text-3xl font-medium tracking-tight text-ra-forest"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
                {t("calcTitle")}
              </h2>
              <p className="mt-4 text-lg text-slate-600">{t("calcBody")}</p>
              <div className="mt-8 space-y-4 text-sm text-slate-600">
                {calcPoints.map((item) => (
                  <p key={item} className="flex items-start gap-3">
                    <span className="mt-0.5 flex-shrink-0 font-bold text-ra-gold-ink">✓</span>
                    {item}
                  </p>
                ))}
              </div>
            </div>
            <RoiCalculator />
          </div>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-medium tracking-tight text-ra-forest sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            {t("motionsTitle")}
          </h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {motions.map((motion, i) => (
              <div key={i} className="rounded-sm border bg-ra-parchment p-8"
                style={{ borderColor: "rgba(196,160,80,0.2)" }}>
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ra-gold-ink">
                  {motion.label}
                </p>
                <p className="text-sm leading-relaxed text-slate-600">{motion.body}</p>
                {i === 1 && (
                  <a href={`${APP_URL}/dossiers`}
                    className="mt-6 inline-block rounded bg-ra-forest px-5 py-2.5 text-xs font-semibold text-ra-ivory transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2">
                    {t("inviteClientCta")}
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-medium tracking-tight text-ra-forest sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            {t("caseFileTitle")}
          </h2>
          <p className="mt-4 max-w-2xl text-lg text-slate-600">{t("caseFileSub")}</p>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2">
            {caseFileItems.map((item) => (
              <li key={item} className="flex items-start gap-3 rounded-sm border bg-ra-parchment p-4 text-sm text-slate-700"
                style={{ borderColor: "rgba(196,160,80,0.2)" }}>
                <span className="mt-0.5 flex-shrink-0 font-bold text-ra-gold-ink">✓</span>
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
            <h2 className="text-3xl font-medium tracking-tight text-ra-forest"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
              {t("cicladeSectionTitle")}
            </h2>
            <span className="rounded px-3 py-1 text-xs font-semibold"
              style={{ background: "rgba(196,160,80,0.12)", color: "#78350f", border: "0.5px solid rgba(196,160,80,0.3)" }}>
              {t("cicladeDemoLabel")}
            </span>
          </div>
          <p className="mt-3 text-slate-600">{t("cicladeExample")}</p>
          <div className="mt-8 overflow-x-auto rounded-sm border bg-white"
            style={{ borderColor: "rgba(196,160,80,0.2)" }}>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ra-parchment text-left text-xs font-semibold uppercase tracking-widest text-slate-500">
                  <th className="px-6 py-4">{cicladeHeaders.institution}</th>
                  <th className="px-6 py-4">{cicladeHeaders.type}</th>
                  <th className="px-6 py-4">{cicladeHeaders.reference}</th>
                  <th className="px-6 py-4">{cicladeHeaders.balance}</th>
                  <th className="px-6 py-4">{cicladeHeaders.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cicladeRows.map(({ institution, type, reference, solde, statut }) => (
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
                  <td className="px-6 py-3 text-sm font-bold text-ra-forest">{t("cicladeTotalAmount")}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-400">{t("cicladeDemoNote")}</p>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-medium tracking-tight text-ra-forest sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            {t("honoraireTitle")}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-slate-600">
            {t("honoraireSub")}
          </p>
          <div className="mt-10 rounded-sm border bg-ra-parchment p-8"
            style={{ borderColor: "rgba(196,160,80,0.2)" }}>
            <p className="text-sm leading-relaxed text-slate-700">{t("honoraireBody")}</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-sm border bg-white p-6" style={{ borderColor: "rgba(196,160,80,0.15)" }}>
                <p className="text-2xl font-bold text-ra-sky-ink">{t("raAmount")}</p>
                <p className="mt-1 text-sm font-semibold text-ra-forest">{t("raLabel")}</p>
                <p className="mt-2 text-xs text-slate-500">{t("raDesc")}</p>
              </div>
              <div className="rounded-sm border bg-white p-6" style={{ borderColor: "rgba(196,160,80,0.15)" }}>
                <p className="text-2xl font-bold text-ra-gold-ink">{t("notaireAmount")}</p>
                <p className="mt-1 text-sm font-semibold text-ra-forest">{t("notaireLabel")}</p>
                <p className="mt-2 text-xs text-slate-500">{t("notaireDesc")}</p>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-400">{t("honoraireLegal")}</p>
          </div>
        </div>
      </section>

      <section id="devenir-partenaire" className="bg-ra-forest py-20 text-ra-ivory sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}>
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-medium tracking-tight sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            {t("partnerTitle")}
          </h2>
          <p className="mt-4 text-center" style={{ color: "rgba(232,217,176,0.65)" }}>
            {t("partnerSub")}
          </p>
          <form action="mailto:partenaires@restassured.fr" method="get" encType="text/plain"
            className="mt-10 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-ra-amber/40">
                  {t("formName")}
                </label>
                <input type="text" name="nom"
                  className="w-full rounded-sm px-4 py-3 text-sm text-ra-ivory placeholder-ra-ivory/25 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ra-amber"
                  style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)" }}
                  placeholder={t("formNamePlaceholder")}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-ra-amber/40">
                  {t("formEtude")}
                </label>
                <input type="text" name="etude"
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
                <input type="email" name="email"
                  className="w-full rounded-sm px-4 py-3 text-sm text-ra-ivory placeholder-ra-ivory/25 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ra-amber"
                  style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)" }}
                  placeholder={t("formEmailPlaceholder")}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-ra-amber/40">
                  {t("formVille")}
                </label>
                <input type="text" name="ville"
                  className="w-full rounded-sm px-4 py-3 text-sm text-ra-ivory placeholder-ra-ivory/25 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ra-amber"
                  style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)" }}
                  placeholder={t("formVillePlaceholder")}
                />
              </div>
            </div>
            <button type="submit"
              className="w-full rounded bg-ra-sky py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2">
              {t("formSubmit")}
            </button>
            <p className="text-center text-xs" style={{ color: "rgba(232,217,176,0.35)" }}>
              {t("formNote")}
            </p>
          </form>
          <div className="mt-10 border-t pt-8 text-center"
            style={{ borderColor: "rgba(196,160,80,0.15)" }}>
            <p className="text-xs font-semibold uppercase tracking-widest"
              style={{ color: "rgba(232,217,176,0.45)" }}>
              {t("mjpmLinkLabel")}
            </p>
            <Link href="/partenaires/mjpm"
              className="mt-2 inline-block text-sm text-ra-amber hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ra-amber">
              {t("mjpmLinkBody")}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
