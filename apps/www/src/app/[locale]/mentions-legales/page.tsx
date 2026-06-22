import type { Metadata } from "next";
import Link from "next/link";
import { setRequestLocale } from "next-intl/server";

export const metadata: Metadata = {
  title: "Mentions légales",
  description: "Mentions légales de SAS RestAssured conformément à la loi française.",
};

export default async function MentionsLegalesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
      <h1 className="text-3xl font-medium tracking-tight text-ra-forest"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
        Mentions légales
      </h1>
      <p className="mt-2 text-sm text-slate-500">Dernière mise à jour : juin 2026</p>

      <div className="mt-10 space-y-10 text-sm leading-relaxed text-slate-700">

        <section>
          <h2 className="text-base font-semibold text-ra-forest">1. Éditeur du site</h2>
          <div className="mt-3 space-y-1">
            <p><strong>Raison sociale :</strong> SAS RestAssured</p>
            <p><strong>Siège social :</strong> Paris, France</p>
            <p><strong>SIRET :</strong> [à compléter avant lancement]</p>
            <p><strong>RCS :</strong> Paris [à compléter]</p>
            <p><strong>Capital social :</strong> [à compléter]</p>
            <p><strong>Directeur de la publication :</strong> Larry Omoareghan</p>
            <p>
              <strong>Contact :</strong>{" "}
              <a href="mailto:contact@restassured.fr" className="text-ra-sky-ink hover:underline">
                contact@restassured.fr
              </a>
            </p>
          </div>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ra-forest">2. Hébergement</h2>
          <div className="mt-3 space-y-3">
            <div>
              <p className="font-medium">Site marketing (restassured.fr)</p>
              <p>Vercel Inc. — 340 Pine Street, Suite 701, San Francisco, CA 94104, USA</p>
              <p className="text-slate-500 text-xs mt-1">
                Infrastructure edge déployée en région Europe. Données en transit
                protégées par TLS 1.3.
              </p>
            </div>
            <div>
              <p className="font-medium">API et services backend (api.restassured.fr)</p>
              <p>Railway Corp. — San Francisco, CA, USA (région EU)</p>
              <p className="text-slate-500 text-xs mt-1">
                Données hébergées en région Europe. Migration vers hébergement
                qualifié SecNumCloud (Outscale / NumSpot) après levée de fonds.
              </p>
            </div>
          </div>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ra-forest">3. Propriété intellectuelle</h2>
          <p className="mt-3">
            L'ensemble du contenu de ce site (textes, visuels, architecture, code)
            est la propriété exclusive de SAS RestAssured, sauf mentions contraires.
            Toute reproduction, représentation, modification ou exploitation, partielle
            ou totale, sans autorisation écrite préalable est interdite et constitue
            une contrefaçon sanctionnée par les articles L.335-2 et suivants du Code
            de la propriété intellectuelle.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ra-forest">4. Limitation de responsabilité</h2>
          <p className="mt-3">
            Les informations publiées sur ce site ont un caractère informatif général.
            RestAssured ne fournit pas de conseil juridique, successoral ou patrimonial.
            Toute décision relevant du droit des successions doit être prise en concertation
            avec un notaire.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ra-forest">5. Cookies</h2>
          <p className="mt-3">
            Ce site utilise des cookies techniques strictement nécessaires au fonctionnement
            du service. Aucun cookie publicitaire ou de pistage tiers n'est déposé sans
            consentement explicite. Voir notre{" "}
            <Link href="/politique-de-confidentialite" className="text-ra-sky-ink hover:underline">
              Politique de confidentialité
            </Link>{" "}
            pour le détail.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ra-forest">6. Droit applicable et juridiction compétente</h2>
          <p className="mt-3">
            Les présentes mentions légales sont régies par le droit français.
            Tout litige relatif à l'utilisation de ce site relève de la compétence
            exclusive des tribunaux de Paris.
          </p>
        </section>

      </div>
    </div>
  );
}
