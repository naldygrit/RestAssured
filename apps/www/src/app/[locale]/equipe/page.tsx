import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

export const metadata: Metadata = {
  title: "L'équipe",
  description:
    "RestAssured est fondé par Oluwatobi Oladapo, Larry Omoareghan et Oluwabunmi Balogun. SAS RestAssured enregistrée à Paris, incubée par Paris&Co.",
};

const TEAM = [
  {
    name:        "Oluwatobi Oladapo",
    role:        "Founder & CEO",
    initials:    "OO",
    credentials: [
      "ex-Head of Product · myCircle (70 000+ utilisateurs)",
      "ISC2 Certified Cybersecurity Expert",
      "Behavioral Architect",
    ],
    focus: "Vision produit, architecture Zéro-Connaissance et protocoles de sécurité.",
  },
  {
    name:        "Larry Omoareghan",
    role:        "Co-Founder & CPO",
    initials:    "LO",
    credentials: [
      "ex-Product Lead · Beternal.life (Digital Legacy & Death Tech)",
      "The Pensions Regulator — Gouvernement britannique",
      "Product veteran · Interswitch (licorne fintech africaine)",
    ],
    focus: "Stratégie produit, roadmap et cadres réglementaires.",
  },
  {
    name:        "Oluwabunmi Balogun",
    role:        "Co-Founder & CGO",
    initials:    "OB",
    credentials: [
      "Growth Lead · Zunoma (Security SaaS) & Pocketfood",
      "Pipeline B2B construit : +12 M£",
      "Techstars & 500 Global — Batch 2024",
    ],
    focus: "Go-to-Market, partenariats notariaux « Zéro-CAC » et relations investisseurs.",
  },
] as const;

export default async function EquipePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      <section className="bg-ra-forest text-ra-ivory">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-28">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ra-amber">
            L'équipe
          </p>
          <h1
            className="text-4xl font-medium tracking-tight sm:text-5xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Construire ce que le notariat français
            <br className="hidden sm:block" /> ne peut pas faire seul.
          </h1>
          <p
            className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed"
            style={{ color: "rgba(232,217,176,0.65)" }}
          >
            RestAssured est fondé par une équipe franco-africaine qui n'a pas
            hérité de relations institutionnelles — et qui construit le produit
            précisément pour cette raison. La difficulté est notre avantage concurrentiel.
          </p>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-3">
            {TEAM.map(({ name, role, initials, credentials, focus }) => (
              <div
                key={name}
                className="rounded-sm border bg-ra-parchment p-8"
                style={{ borderColor: "rgba(196,160,80,0.2)" }}
              >
                <div
                  className="mb-4 flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ background: "#0f1a0a" }}
                >
                  {initials}
                </div>
                <h2
                  className="text-base font-semibold text-ra-forest"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
                >
                  {name}
                </h2>
                <p className="text-sm font-semibold text-ra-sky">{role}</p>
                <ul className="mt-3 space-y-1">
                  {credentials.map((c) => (
                    <li key={c} className="flex items-start gap-2 text-xs text-slate-500">
                      <span className="mt-0.5 flex-shrink-0 text-ra-amber">·</span>
                      {c}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  <span className="font-medium text-ra-forest">Focus : </span>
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
          <h2
            className="text-2xl font-medium tracking-tight text-ra-forest"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Incubé par Paris&amp;Co
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-slate-600">
            Paris&amp;Co est l'agence d'innovation économique de la Ville de Paris.
            RestAssured est intégré dans la cohorte 2026 — une validation institutionnelle
            indépendante du produit et de l'équipe.
          </p>
        </div>
      </section>

      <section className="bg-white py-16 sm:py-20"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2
            className="text-center text-2xl font-medium tracking-tight text-ra-forest"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            L'entreprise
          </h2>
          <div
            className="mt-8 rounded-sm border bg-ra-parchment p-8 text-sm"
            style={{ borderColor: "rgba(196,160,80,0.2)" }}
          >
            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                { dt: "Forme juridique", dd: "SAS RestAssured" },
                { dt: "Siège social",    dd: "Paris, France" },
                { dt: "Incubateur",      dd: "Paris&Co — Cohorte 2026" },
                { dt: "Contact général", dd: "contact@restassured.fr" },
              ].map(({ dt, dd }) => (
                <div key={dt}>
                  <dt className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                    {dt}
                  </dt>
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
