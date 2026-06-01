import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "L'équipe",
  description:
    "RestAssured est fondé par Toyosi Oladapo, Larry Omoareghan et Oluwabunmi Balogun. SAS enregistrée à Paris, incubée par Paris&Co.",
};

/* -------------------------------------------------------------------------
   /equipe — team page.
   Founder identity as trust amplifier for motivated diaspora users
   (USER-RESEARCH finding — not a universal conversion trigger, but real).
   Paris&Co incubateur listed as institutional validation.
   ------------------------------------------------------------------------- */

type TeamMember = {
  name: string;
  role: string;
  bio: string;
  placeholder?: boolean;
};

const TEAM: TeamMember[] = [
  {
    name: "Toyosi Oladapo",
    role: "CPO — Chief Product Officer",
    bio: "Responsable produit et expérience utilisateur. Construit RestAssured de la spécification au code, session par session. Fondateur nigérian basé à Paris.",
  },
  {
    name: "Larry Omoareghan",
    role: "CEO — Directeur général",
    bio: "Responsable stratégie, partenariats notariaux et développement commercial. Dirige la constitution du réseau d'études partenaires et les conversations institutionnelles.",
  },
  {
    name: "Oluwabunmi Balogun",
    role: "CGO — Chief Growth Officer",
    bio: "Responsable acquisition, canaux de distribution et relations avec les mutuelles et courtiers. Pilote la stratégie go-to-market pour les segments familles et B2B2C.",
  },
  {
    name: "CTO français",
    role: "CTO — Directeur technique",
    bio: "Responsable architecture technique, conformité réglementaire française et relations avec l'écosystème notarial (Genapi, iNot, ADSN). Profil à confirmer.",
    placeholder: true,
  },
];

export default function EquipePage() {
  return (
    <>
      {/* Hero */}
      <section className="bg-ra-navy text-white">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-28">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-ra-sky">
            L'équipe
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Construire ce que le notariat français
            <br className="hidden sm:block" /> ne peut pas faire seul.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">
            RestAssured est fondé par une équipe franco-africaine qui n'a pas
            hérité de relations institutionnelles — et qui construit le produit
            précisément pour cette raison. La difficulté est notre avantage concurrentiel.
          </p>
        </div>
      </section>

      {/* Team */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2">
            {TEAM.map(({ name, role, bio, placeholder }) => (
              <div
                key={name}
                className={`rounded-2xl border p-8 ${
                  placeholder
                    ? "border-dashed border-slate-200 bg-white"
                    : "border-slate-200 bg-ra-cream"
                }`}
              >
                {/* Avatar placeholder — replaced with photos in Session 3 */}
                <div className="mb-4 h-14 w-14 rounded-full bg-ra-navy/10 flex items-center justify-center text-ra-navy font-bold text-lg">
                  {name.charAt(0)}
                </div>
                <h2 className="text-lg font-semibold text-ra-navy">
                  {name}
                  {placeholder && (
                    <span className="ml-2 text-xs font-normal text-slate-400">
                      (en cours de confirmation)
                    </span>
                  )}
                </h2>
                <p className="text-sm font-medium text-ra-sky">{role}</p>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{bio}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Paris&Co */}
      <section className="bg-ra-cream py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-ra-navy">
            Incubé par Paris&Co
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-slate-600">
            Paris&Co est l'agence d'innovation économique de la Ville de Paris.
            RestAssured est intégré dans la cohorte 2026, ce qui représente une
            validation institutionnelle indépendante du produit et de l'équipe.
          </p>
        </div>
      </section>

      {/* Company info */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-ra-navy text-center">
            L'entreprise
          </h2>
          <div className="mt-8 rounded-2xl border border-slate-200 bg-ra-cream p-8 text-sm">
            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                { dt: "Forme juridique",   dd: "SAS (Société par Actions Simplifiée)" },
                { dt: "Siège social",      dd: "Paris, France" },
                { dt: "KBIS",             dd: "Obtenu 2026" },
                { dt: "SIRET",            dd: "À compléter" },
                { dt: "Incubateur",        dd: "Paris&Co — Cohorte 2026" },
                { dt: "Contact général",   dd: "contact@restassured.fr" },
              ].map(({ dt, dd }) => (
                <div key={dt}>
                  <dt className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                    {dt}
                  </dt>
                  <dd className="mt-1 font-medium text-ra-navy">{dd}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </>
  );
}
