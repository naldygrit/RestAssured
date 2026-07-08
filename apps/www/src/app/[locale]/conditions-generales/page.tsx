import type { Metadata } from "next";
import Link from "next/link";
import { setRequestLocale } from "next-intl/server";

export const metadata: Metadata = {
  title: "RestAssured — Conditions Générales d'Utilisation",
  description:
    "Conditions générales régissant l'utilisation du service RestAssured, coffre-fort testamentaire numérique.",
};

export default async function ConditionsGeneralesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="bg-ra-parchment py-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">

        {/* Draft disclaimer */}
        <div className="mb-10 rounded-sm border px-5 py-4 text-sm"
          style={{ background: "#fff7ed", borderColor: "#fdba74", color: "#9a3412" }}>
          <strong>BROUILLON</strong> — Ce document requiert la validation d'un conseil
          juridique qualifié avant toute mise en production.
          Version de travail — ne pas publier sans signature d'un avocat.
        </div>

        <h1
          className="mb-2 text-3xl font-medium text-ra-forest"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
        >
          Conditions Générales d'Utilisation
        </h1>
        <p className="mb-10 text-sm text-slate-500">
          SAS RestAssured · Paris, France · Version 1.0 · En vigueur à compter du [DATE]
        </p>

        <div className="prose prose-slate max-w-none text-sm leading-relaxed space-y-8">

          <section>
            <h2 className="text-lg font-semibold text-ra-forest mb-3">Article 1 — Objet</h2>
            <p className="text-slate-700">
              Les présentes Conditions Générales d'Utilisation (CGU) régissent l'accès et
              l'utilisation du service RestAssured, exploité par la SAS RestAssured,
              société par actions simplifiée au capital de [MONTANT] €, immatriculée au RCS
              de Paris sous le numéro [SIREN], dont le siège social est situé [ADRESSE],
              Paris, France (ci-après « RestAssured » ou « la Société »).
            </p>
            <p className="mt-3 text-slate-700">
              Le service RestAssured est un coffre-fort numérique testamentaire permettant
              à ses utilisateurs (ci-après « l'Utilisateur ») de stocker des documents,
              de désigner des bénéficiaires et d'organiser la transmission de leur patrimoine
              en collaboration avec un notaire partenaire.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ra-forest mb-3">Article 2 — Acceptation</h2>
            <p className="text-slate-700">
              L'utilisation du service implique l'acceptation pleine et entière des
              présentes CGU. En créant un compte, l'Utilisateur reconnaît avoir lu,
              compris et accepté les présentes conditions.
            </p>
            <p className="mt-3 text-slate-700">
              RestAssured se réserve le droit de modifier les présentes CGU à tout moment.
              Les modifications prennent effet dès leur publication sur le site. L'Utilisateur
              sera informé par courriel de toute modification substantielle.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ra-forest mb-3">Article 3 — Description du service</h2>
            <p className="text-slate-700">
              RestAssured fournit une plateforme numérique permettant de :
            </p>
            <ul className="mt-2 space-y-1.5 text-slate-700 list-disc list-inside">
              <li>créer et gérer un coffre-fort numérique contenant documents et instructions de transmission ;</li>
              <li>désigner des bénéficiaires et définir les conditions de transmission ;</li>
              <li>connecter le coffre à un notaire partenaire qui conserve une part de clé cryptographique ;</li>
              <li>organiser la transmission à l'ouverture d'une succession, confirmée par le notaire partenaire.</li>
            </ul>
            <p className="mt-3 text-slate-700">
              RestAssured n'est pas un prestataire de services juridiques. Le service
              ne remplace pas l'intervention d'un notaire pour les actes à valeur juridique
              obligatoire. L'enregistrement au Fichier Central des Dispositions de Dernières
              Volontés (FCDDV) est effectué par le notaire partenaire désigné par l'Utilisateur.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ra-forest mb-3">Article 4 — Création de compte</h2>
            <p className="text-slate-700">
              L'accès au service est réservé aux personnes physiques majeures (18 ans révolus)
              résidant en France ou dans un État membre de l'Union européenne.
              L'Utilisateur doit fournir des informations exactes lors de la création de son compte
              et s'engage à les maintenir à jour.
            </p>
            <p className="mt-3 text-slate-700">
              L'Utilisateur est responsable de la confidentialité de ses identifiants de connexion.
              Toute utilisation non autorisée du compte doit être signalée à RestAssured
              à l'adresse support@restassured.fr.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ra-forest mb-3">Article 5 — Utilisation acceptable</h2>
            <p className="text-slate-700">
              L'Utilisateur s'engage à utiliser le service conformément à sa destination
              et aux lois en vigueur. Sont notamment interdits :
            </p>
            <ul className="mt-2 space-y-1.5 text-slate-700 list-disc list-inside">
              <li>l'utilisation du service à des fins frauduleuses ou illégales ;</li>
              <li>le dépôt de documents portant atteinte aux droits de tiers ;</li>
              <li>toute tentative d'accès non autorisé aux systèmes de RestAssured ;</li>
              <li>la revente ou la sous-licence du service à des tiers.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ra-forest mb-3">Article 6 — Suppression du coffre et droit à l'oubli</h2>
            <p className="text-slate-700">
              L'Utilisateur peut demander la suppression de son compte et de son coffre
              à tout moment en contactant support@restassured.fr. RestAssured procède
              à la destruction des clés cryptographiques en sa possession dans un délai de
              [X] jours ouvrés. La destruction des clés rend le contenu du coffre
              définitivement inaccessible.
            </p>
            <p className="mt-3 text-slate-700">
              En application du mécanisme de partage de secret cryptographique (Shamir
              2-sur-3), la destruction de la part de clé détenue par RestAssured rend
              le contenu du coffre impossible à déchiffrer, y compris par RestAssured.
              Ce mécanisme constitue la mise en œuvre technique du droit à l'effacement
              prévu à l'article 17 du RGPD, sous réserve de l'avis de la CNIL ou d'un
              conseil juridique qualifié sur l'équivalence entre suppression de clé et
              suppression de données à caractère personnel.
            </p>
            <p className="mt-3 text-slate-700">
              La part de clé détenue par le notaire partenaire demeure sous la responsabilité
              de ce dernier, conformément à la convention de sous-traitance RGPD conclue
              entre RestAssured et le notaire.
            </p>
            <p className="mt-3 text-slate-700">
              Le détail des traitements de données à caractère personnel, leurs bases légales
              et l&apos;exercice de vos droits sont décrits dans notre{" "}
              <Link
                href="/politique-de-confidentialite"
                className="underline"
                style={{ color: "#0f1a0a" }}
              >
                Politique de confidentialité
              </Link>{" "}
              (articles 13 et 14 du RGPD).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ra-forest mb-3">Article 7 — Tarifs et paiement</h2>
            <p className="text-slate-700">
              Les tarifs en vigueur sont affichés sur le site restassured.fr au moment
              de la souscription. L'achat d'un coffre est un paiement unique incluant la
              première année de Maintenance du coffre ; au-delà, la maintenance est
              un abonnement annuel optionnel. Les tarifs sont libellés en euros,
              toutes taxes comprises (TTC).
            </p>
            <p className="mt-3 text-slate-700">
              Aucun remboursement n'est accordé une fois le coffre créé et le notaire
              partenaire désigné, sauf disposition légale contraire applicable
              au contrat de consommation.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ra-forest mb-3">Article 8 — Limitation de responsabilité</h2>
            <p className="text-slate-700">
              RestAssured met en œuvre tous les moyens raisonnables pour assurer la
              disponibilité et la sécurité du service. RestAssured ne saurait être tenu
              responsable des dommages indirects, notamment la perte de données résultant
              d'une force majeure, d'une cyberattaque dépassant les mesures de sécurité
              mises en place, ou d'une faute de l'Utilisateur.
            </p>
            <p className="mt-3 text-slate-700">
              La responsabilité de RestAssured est limitée au montant versé par l'Utilisateur
              au titre du service au cours des douze mois précédant le fait dommageable.
            </p>
            <p className="mt-3 text-slate-700">
              RestAssured ne garantit pas que le contenu d'un coffre constituera un testament
              valable au sens légal. La valeur juridique des dispositions testamentaires
              relève de la responsabilité du notaire partenaire qui les enregistre au FCDDV.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ra-forest mb-3">Article 9 — Résiliation</h2>
            <p className="text-slate-700">
              RestAssured se réserve le droit de suspendre ou résilier un compte en cas
              de violation des présentes CGU, après mise en demeure restée infructueuse
              pendant [X] jours.
            </p>
            <p className="mt-3 text-slate-700">
              En cas de cessation d'activité de RestAssured, les Utilisateurs seront informés
              [90] jours à l'avance. Le contenu des coffres demeure accessible via le
              mécanisme d'urgence décrit à l'article 3 (Arweave permanent storage + clé
              notaire), conformément à la promesse de résilience du service.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ra-forest mb-3">Article 10 — Droit applicable et juridiction</h2>
            <p className="text-slate-700">
              Les présentes CGU sont régies par le droit français.
              Tout litige relatif à l'interprétation ou à l'exécution des présentes sera
              soumis à la compétence exclusive du Tribunal judiciaire de Paris, sauf
              disposition d'ordre public contraire applicable aux litiges de consommation.
            </p>
            <p className="mt-3 text-slate-700">
              En application de l'article L612-1 du Code de la consommation, l'Utilisateur
              a le droit de recourir à un médiateur de la consommation avant toute action
              judiciaire.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-ra-forest mb-3">Article 11 — Contact</h2>
            <p className="text-slate-700">
              Pour toute question relative aux présentes CGU : legal@restassured.fr
            </p>
          </section>

        </div>

        <p className="mt-12 text-xs text-slate-400">
          © 2026 SAS RestAssured. Tous droits réservés.
        </p>
      </div>
    </div>
  );
}
