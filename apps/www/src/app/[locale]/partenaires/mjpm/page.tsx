import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { FadeUp } from "@/components/motion/FadeUp";

export const metadata: Metadata = {
  title: "RestAssured — Partenaires MJPM et mandataires familiaux",
  description:
    "RestAssured propose un Coffre Protection dédié aux mandataires judiciaires à la protection des majeurs, aux familles sous habilitation familiale et aux tuteurs légaux.",
};

const WHAT_IS_INCLUDED = [
  {
    title: "Un coffre par personne protégée",
    body: "Chaque majeur protégé dispose de son propre coffre, distinct de celui du mandataire. Les droits d'accès sont définis par type de mandat.",
  },
  {
    title: "Tableau de bord mandataire",
    body: "Vue consolidée de l'ensemble des coffres confiés. Statut de chaque dossier, alertes d'expiration de mandat, historique des accès.",
  },
  {
    title: "Transmission conforme au type de mandat",
    body: "Habilitation familiale, tutelle, curatelle, MPF, MJPM — les règles de libération et de contre-signature sont configurées pour chaque régime.",
  },
  {
    title: "Intégration notaire incluse",
    body: "Votre étude reçoit le Shard C à la création. La transmission s'exécute avec la confirmation du notaire désigné, sans démarche supplémentaire.",
  },
];

const MANDATE_TYPES = [
  "Habilitation familiale",
  "Tutelle",
  "Curatelle",
  "Mandat de protection future (MPF)",
  "Mandataire judiciaire à la protection des majeurs (MJPM)",
  "Sauvegarde de justice",
];

export default async function MjpmPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      {/* Header strip */}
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
              Un coffre conçu pour les mandataires.
            </h1>
          </FadeUp>
          <FadeUp delay={0.2}>
            <p className="mt-4 max-w-xl text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.6)" }}>
              Le Coffre Protection permet aux mandataires familiaux et aux MJPM de
              centraliser les documents des personnes protégées, de gérer les accès
              par type de mandat et de préparer la transmission en lien avec le notaire désigné.
            </p>
          </FadeUp>
        </div>
      </section>

      {/* Pricing */}
      <section className="bg-ra-parchment py-14 sm:py-20" style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-start">

            <div>
              <h2
                className="text-2xl font-medium text-ra-forest sm:text-3xl"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                Tarif par personne protégée.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-600">
                Le Coffre Protection est facturé <strong className="text-ra-forest">49 € par personne protégée et par an</strong>.
                Le mandataire gère l'ensemble des coffres depuis un tableau de bord unique.
                Aucun frais d'installation. Résiliable à tout moment.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Pour les études notariales associées, la première année est offerte
                dans le cadre du programme partenaire RestAssured.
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
              {WHAT_IS_INCLUDED.map((item, i) => (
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

      {/* Contact CTA */}
      <section className="bg-ra-forest py-14 sm:py-20" style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2
            className="text-2xl font-medium text-ra-ivory sm:text-3xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Devenir partenaire.
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.6)" }}>
            Nous travaillons avec un nombre limité de mandataires et d'études partenaires
            pour la phase pilote. Écrivez-nous pour présenter votre situation.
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
