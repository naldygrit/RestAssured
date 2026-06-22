import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

export const metadata: Metadata = {
  title: "The team",
  description: "RestAssured is founded by Oluwatobi Oladapo, Larry Omoareghan and Oluwabunmi Balogun.",
};

type TeamMember = { name: string; role: string; initials: string; credentials: string[]; focus: string };
type CompanyInfo = { dt: string; dd: string };

export default async function EquipePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("equipe");

  const team = t.raw("team") as TeamMember[];
  const companyInfo = t.raw("companyInfo") as CompanyInfo[];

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
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed"
            style={{ color: "rgba(232,217,176,0.65)" }}>
            {t("sub")}
          </p>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-3">
            {team.map(({ name, role, initials, credentials, focus }) => (
              <div key={name} className="rounded-sm border bg-ra-parchment p-8"
                style={{ borderColor: "rgba(196,160,80,0.2)" }}>
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ background: "#0f1a0a" }}>
                  {initials}
                </div>
                <h2 className="text-base font-semibold text-ra-forest"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
                  {name}
                </h2>
                <p className="text-sm font-semibold text-ra-sky-ink">{role}</p>
                <ul className="mt-3 space-y-1">
                  {credentials.map((c) => (
                    <li key={c} className="flex items-start gap-2 text-xs text-slate-500">
                      <span className="mt-0.5 flex-shrink-0 text-ra-amber">·</span>
                      {c}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  <span className="font-medium text-ra-forest">{t("focusLabel")} </span>
                  {focus}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-ra-parchment py-16 sm:py-20"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-medium tracking-tight text-ra-forest"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            {t("incubatorTitle")}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-slate-600">{t("incubatorBody")}</p>
        </div>
      </section>

      <section className="bg-white py-16 sm:py-20" style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-medium tracking-tight text-ra-forest"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            {t("companyTitle")}
          </h2>
          <div className="mt-8 rounded-sm border bg-ra-parchment p-8 text-sm"
            style={{ borderColor: "rgba(196,160,80,0.2)" }}>
            <dl className="grid gap-4 sm:grid-cols-2">
              {companyInfo.map(({ dt, dd }) => (
                <div key={dt}>
                  <dt className="text-xs font-semibold uppercase tracking-widest text-slate-400">{dt}</dt>
                  <dd className="mt-1 font-medium text-ra-forest">{dd}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </>
  );
}
