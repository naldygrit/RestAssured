import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { RoiCalculator } from "@/components/notaires/RoiCalculator";

export const metadata: Metadata = {
  title: "Pour les notaires partenaires",
  description:
    "RestAssured réduit la collecte de documents de 4-6 heures à moins de 30 minutes par dossier. Devenez notaire partenaire.",
};

const CASE_FILE_ITEMS = [
  "Déclaration de succession pré-remplie (formulaire 2705-SD, cerfa n°11277)",
  "Inventaire des actifs avec IBAN et références de contrat",
  "Registre des bénéficiaires avec identités hachées et règles de libération",
  "Copie numérique du testament avec avertissement légal (l'original papier fait foi)",
  "Référence FCDDV si enregistrement demandé par le client",
  "Export compatible Genapi / iNot (format structuré JSON/XML)",
] as const;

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

  return (
    <>
      <section className="bg-ra-forest text-ra-ivory">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-28">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ra-amber">
            Pour les notaires partenaires
          </p>
          <h1
            className="text-4xl font-medium tracking-tight sm:text-5xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            4 à 6 heures de collecte.
            <br className="hidden sm:block" />
            <span style={{ color: "#c4a050" }}>Moins de 30 minutes avec RestAssured.</span>
          </h1>
          <p
            className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed"
            style={{ color: "rgba(232,217,176,0.65)" }}
          >
            À l'ouverture d'une succession, votre client RestAssured vous remet
            un dossier pré-rempli : déclaration 2705-SD, inventaire des actifs,
            références Ciclade, export Genapi. Vous relisez, vous signez.
          </p>
          <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <a
              href="#devenir-partenaire"
              className="rounded bg-ra-amber px-8 py-3.5 text-sm font-semibold text-ra-forest transition-opacity hover:opacity-90"
            >
              Devenir partenaire
            </a>
            <a
              href="#calculateur"
              className="rounded border px-8 py-3.5 text-sm font-semibold transition-colors"
              style={{ borderColor: "rgba(232,217,176,0.2)", color: "rgba(232,217,176,0.6)" }}
            >
              Calculer mon gain de temps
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
                Combien de temps gagnez-vous par mois ?
              </h2>
              <p className="mt-4 text-lg text-slate-600">
                La collecte de documents représente aujourd'hui 4 à 6 heures de
                travail par dossier de succession. RestAssured réduit ce temps à
                moins de 30 minutes — le dossier arrive pré-rempli dans votre
                tableau de bord.
              </p>
              <div className="mt-8 space-y-4 text-sm text-slate-600">
                {[
                  "Dossier de succession pré-rempli à l'ouverture",
                  "Déclaration 2705-SD générée avec les données du client",
                  "Export Genapi / iNot inclus dès le dossier initial",
                  "Vos honoraires Plénitude perçus directement via votre compte Stripe",
                ].map((item) => (
                  <p key={item} className="flex items-start gap-3">
                    <span className="mt-0.5 flex-shrink-0 font-bold text-ra-amber">✓</span>
                    {item}
                  </p>
                ))}
              </div>
            </div>
            <RoiCalculator />
          </div>

          {/* Pricing — shown after calculator so the ROI is already computed */}
          <div
            className="mt-10 flex items-center gap-4 rounded-sm border px-5 py-3"
            style={{ borderColor: "rgba(196,160,80,0.2)", background: "#ffffff" }}
          >
            <div className="flex-1 min-w-0">
              <span className="text-sm font-semibold text-ra-forest">Tableau de bord partenaire</span>
              <p className="mt-0.5 text-xs text-slate-500">
                Gratuit jusqu'à 5 coffres actifs · €10/coffre/an au-delà
              </p>
            </div>
            <div className="flex-shrink-0 text-right">
              <span className="text-xs font-semibold text-ra-forest">Inclus dans le partenariat</span>
            </div>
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
            Le dossier de succession que vous recevez
          </h2>
          <p className="mt-4 max-w-2xl text-lg text-slate-600">
            À la confirmation du décès dans votre tableau de bord, le dossier
            suivant est immédiatement disponible en téléchargement et en export.
          </p>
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
              Comptes dormants identifiés via Ciclade
            </h2>
            <span
              className="rounded px-3 py-1 text-xs font-semibold"
              style={{ background: "rgba(196,160,80,0.12)", color: "#78350f", border: "0.5px solid rgba(196,160,80,0.3)" }}
            >
              Démonstration — données fictives
            </span>
          </div>
          <p className="mt-3 text-slate-600">
            Exemple de résultat pour un dossier fictif : Durand Jean, décédé le 15 mars 2026.
          </p>
          <div className="mt-8 overflow-x-auto rounded-sm border bg-white"
            style={{ borderColor: "rgba(196,160,80,0.2)" }}>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ra-parchment text-left text-xs font-semibold uppercase tracking-widest text-slate-500">
                  <th className="px-6 py-4">Établissement</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Référence</th>
                  <th className="px-6 py-4">Solde estimé</th>
                  <th className="px-6 py-4">Statut</th>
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
                    Total récupérable
                  </td>
                  <td className="px-6 py-3 text-sm font-bold text-ra-forest">4 150 €</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Démonstration avec données fictives. L'intégration live avec la Caisse des Dépôts
            (Ciclade) est prévue en v2 après signature du partenariat CDC.
          </p>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2
            className="text-center text-3xl font-medium tracking-tight text-ra-forest sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Votre honoraire Plénitude — transparent et direct
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-slate-600">
            RestAssured ne prélève rien sur vos honoraires. Zéro.
          </p>
          <div className="mt-10 rounded-sm border bg-ra-parchment p-8"
            style={{ borderColor: "rgba(196,160,80,0.2)" }}>
            <p className="text-sm leading-relaxed text-slate-700">
              Le tarif Plénitude du Coffre Solo est de <strong>249 €</strong> pour le client.
              Il comprend deux composantes distinctes :
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-sm border bg-white p-6"
                style={{ borderColor: "rgba(196,160,80,0.15)" }}>
                <p className="text-2xl font-bold text-ra-sky">149 €</p>
                <p className="mt-1 text-sm font-semibold text-ra-forest">Prestation RestAssured</p>
                <p className="mt-2 text-xs text-slate-500">
                  Coordination du rendez-vous, binder certifié physique,
                  infrastructure plateforme. RestAssured conserve cette partie.
                </p>
              </div>
              <div className="rounded-sm border bg-white p-6"
                style={{ borderColor: "rgba(196,160,80,0.15)" }}>
                <p className="text-2xl font-bold text-ra-amber">100 €</p>
                <p className="mt-1 text-sm font-semibold text-ra-forest">Votre honoraire de conseil</p>
                <p className="mt-2 text-xs text-slate-500">
                  Votre conseil patrimonial lors du rendez-vous Plénitude,
                  facturé sous votre propre convention d'honoraires. Versé à 100 %
                  sur votre compte Stripe Connect. RestAssured ne touche rien.
                </p>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-400">
              Structure validée au regard des règles déontologiques notariales
              (Décret 2023-1297, apporteur d'affaires). Confirmation juridique
              en cours avant déploiement commercial.
            </p>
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
            Rejoindre le réseau partenaire
          </h2>
          <p className="mt-4 text-center" style={{ color: "rgba(232,217,176,0.65)" }}>
            Nous constituons notre réseau pilote de 5 à 10 études.
            L'intégration est gratuite. Le partenariat comprend le tableau de bord
            notaire, les dossiers de succession pré-remplis, et vos honoraires Plénitude.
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
                  Prénom et nom
                </label>
                <input
                  type="text" name="nom"
                  className="w-full rounded-sm px-4 py-3 text-sm text-ra-ivory placeholder-ra-ivory/25 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ra-amber"
                  style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)" }}
                  placeholder="Maître Marie Dupont"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-ra-amber/40">
                  Nom de l'étude
                </label>
                <input
                  type="text" name="etude"
                  className="w-full rounded-sm px-4 py-3 text-sm text-ra-ivory placeholder-ra-ivory/25 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ra-amber"
                  style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)" }}
                  placeholder="SCP Dupont &amp; Associés"
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-ra-amber/40">
                  E-mail professionnel
                </label>
                <input
                  type="email" name="email"
                  className="w-full rounded-sm px-4 py-3 text-sm text-ra-ivory placeholder-ra-ivory/25 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ra-amber"
                  style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)" }}
                  placeholder="contact@etude-dupont.fr"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-ra-amber/40">
                  Ville
                </label>
                <input
                  type="text" name="ville"
                  className="w-full rounded-sm px-4 py-3 text-sm text-ra-ivory placeholder-ra-ivory/25 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ra-amber"
                  style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)" }}
                  placeholder="Paris, Lyon, Bordeaux…"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded bg-ra-sky py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2"
            >
              Envoyer ma candidature
            </button>
            <p className="text-center text-xs" style={{ color: "rgba(232,217,176,0.35)" }}>
              Ce formulaire ouvre votre client e-mail. Intégration API en Session 6.
            </p>
          </form>
        </div>
      </section>
    </>
  );
}
