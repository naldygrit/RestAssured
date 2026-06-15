import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { FadeUp } from "@/components/motion/FadeUp";

export const metadata: Metadata = {
  title: "RestAssured | Mandataires et protection des majeurs",
  description:
    "RestAssured crée un coffre au nom de la personne protégée, avec des droits d'accès calés exactement sur votre mandat. Tableau de bord multi-dossiers, notaire partenaire inclus.",
};

const FEATURES = [
  {
    title: "Le majeur protégé reste titulaire de son coffre",
    body: "Votre mandat vous confère un accès délégué, pas la propriété du coffre. Les droits sont configurés à la création selon le régime (habilitation, tutelle, curatelle, MPF) et ne peuvent excéder votre autorité légale.",
  },
  {
    title: "Le mandat, fondement juridique de l'accès",
    body: "Le document constitutif (décision de tutelle, convention MPF, jugement d'habilitation familiale) est téléversé dans le coffre à la création. Votre notaire partenaire en confirme la validité avant que tout accès délégué ne soit activé.",
  },
  {
    title: "Tutelle : libération de clé sur autorisation judiciaire",
    body: "Lorsque la personne est dans l'incapacité totale d'agir, le tuteur peut solliciter une libération temporaire de clé sur présentation de la décision judiciaire et après autorisation du notaire. Chaque accès est consigné dans le journal d'audit. Aucune dérogation ne sort du cadre judiciaire.",
  },
  {
    title: "Tableau de bord multi-dossiers. Transmission orchestrée.",
    body: "Un seul tableau de bord pour l'ensemble de vos mesures : statut de chaque dossier, alertes d'expiration de mandat, historique des accès par coffre. À la clôture de la mesure ou au décès, le notaire désigné reçoit automatiquement le dossier de succession.",
  },
] as const;

const MANDATE_TYPES = [
  "Habilitation familiale",
  "Tutelle",
  "Curatelle",
  "Mandat de protection future (MPF)",
  "Mandataire judiciaire à la protection des majeurs (MJPM)",
  "Sauvegarde de justice",
] as const;

export default async function MjpmPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      {/* Hero strip */}
      <section className="bg-ra-forest py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <FadeUp>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ra-amber">
              Partenaires · Protection des majeurs
            </p>
          </FadeUp>
          <FadeUp delay={0.1}>
            <h1
              className="text-3xl font-medium text-ra-ivory sm:text-4xl"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              Le coffre du majeur. L&apos;accès du mandataire.
            </h1>
          </FadeUp>
          <FadeUp delay={0.2}>
            <p className="mt-4 max-w-xl text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.6)" }}>
              RestAssured crée un coffre au nom de la personne protégée, avec des droits d&apos;accès
              calés exactement sur votre mandat. Ni plus, ni moins. Votre notaire partenaire valide
              le mandat à la création et conserve sa clé dans l&apos;étude.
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
                Un tarif simple. Actif pendant toute la mesure.
              </h2>
              <div className="mt-5 space-y-3">
                <div className="rounded-sm p-4" style={{ background: "#ffffff", border: "0.5px solid rgba(196,160,80,0.2)" }}>
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Accès mandataire</p>
                    <p className="text-lg font-semibold text-ra-forest whitespace-nowrap">€25 <span className="text-sm font-normal text-slate-500">/ mois</span></p>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Tableau de bord, alertes, accès multi-dossiers. Un abonnement par cabinet ou mandataire indépendant.
                  </p>
                </div>
                <div className="rounded-sm p-4" style={{ background: "#f9f6f0", border: "0.5px solid rgba(196,160,80,0.2)" }}>
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Par pupille</p>
                    <p className="text-lg font-semibold text-ra-forest whitespace-nowrap">€2,50 <span className="text-sm font-normal text-slate-500">/ mois</span></p>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Actif pendant toute la durée de la mesure. Inclut Veille Testamentaire et Concierge. Résiliation automatique des abonnements au décès. Cesse automatiquement à la clôture ou au retrait du dossier. Sans frais d&apos;installation, sans engagement minimum.
                  </p>
                </div>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-slate-400">
                Exemple : 20 pupilles → €25 + 20 × €2,50 = <strong className="text-slate-500">€75 / mois</strong>.<br />
                Pour les associations gérant 500+ mesures, convention tarifaire sur devis.
              </p>

              <div className="mt-6">
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">
                  Mandats pris en charge
                </p>
                <ul className="space-y-2">
                  {MANDATE_TYPES.map((m) => (
                    <li key={m} className="flex items-center gap-2 text-sm text-slate-700">
                      <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full" style={{ background: "#c4a050" }} aria-hidden="true" />
                      {m}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              {FEATURES.map((item, i) => (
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
            Rejoindre le réseau pilote.
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.6)" }}>
            Nous constituons un premier réseau de mandataires professionnels et d&apos;études notariales
            partenaires. Les places de la phase pilote sont limitées. Présentez votre situation
            par email.
          </p>
          <a
            href="mailto:partenaires@restassured.fr?subject=Partenariat%20MJPM%20%E2%80%94%20Coffre%20Protection"
            className="mt-6 inline-flex items-center gap-2 rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97]"
          >
            Nous contacter →
          </a>
          <p className="mt-3 text-xs" style={{ color: "rgba(232,217,176,0.3)" }}>
            partenaires@restassured.fr
          </p>
        </div>
      </section>
    </>
  );
}
