import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description:
    "Comment RestAssured collecte, utilise et protège vos données personnelles. Conforme au RGPD.",
};

export default function PolitiqueConfidentialitePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
      <h1 className="text-3xl font-bold tracking-tight text-ra-navy">
        Politique de confidentialité
      </h1>
      <p className="mt-2 text-sm text-slate-500">Dernière mise à jour : juin 2026</p>
      <p className="mt-4 text-sm leading-relaxed text-slate-600">
        SAS RestAssured («&nbsp;nous&nbsp;», «&nbsp;notre&nbsp;») s'engage à protéger
        vos données personnelles conformément au Règlement général sur la protection
        des données (RGPD) et à la loi Informatique et Libertés modifiée.
      </p>

      <div className="mt-10 space-y-10 text-sm leading-relaxed text-slate-700">

        <section>
          <h2 className="text-base font-semibold text-ra-navy">
            1. Responsable du traitement
          </h2>
          <div className="mt-3 space-y-1">
            <p><strong>SAS RestAssured</strong> — Paris, France</p>
            <p>
              Contact DPO :{" "}
              <a href="mailto:privacy@restassured.fr" className="text-ra-sky hover:underline">
                privacy@restassured.fr
              </a>
              {" "}
              <span className="text-slate-400 text-xs">
                (adresse opérationnelle à créer avant le lancement — tâche pré-pilote)
              </span>
            </p>
          </div>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ra-navy">
            2. Données collectées et finalités
          </h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-ra-cream text-left font-semibold uppercase tracking-widest text-slate-500">
                  <th className="px-4 py-3">Catégorie</th>
                  <th className="px-4 py-3">Données</th>
                  <th className="px-4 py-3">Finalité</th>
                  <th className="px-4 py-3">Base légale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  {
                    cat: "Inscription",
                    data: "E-mail, mot de passe haché (Argon2id)",
                    purpose: "Création et accès au compte",
                    basis: "Contrat",
                  },
                  {
                    cat: "KYC",
                    data: "Pièce d'identité, selfie (traités par Stripe Identity)",
                    purpose: "Vérification d'identité réglementaire",
                    basis: "Obligation légale",
                  },
                  {
                    cat: "Contenu du coffre",
                    data: "Documents chiffrés côté client, métadonnées chiffrées",
                    purpose: "Stockage et transmission successorale",
                    basis: "Contrat",
                  },
                  {
                    cat: "Consentements",
                    data: "Horodatage, adresse IP, version du consentement",
                    purpose: "Traçabilité audit RGPD",
                    basis: "Obligation légale",
                  },
                  {
                    cat: "Logs techniques",
                    data: "Adresse IP anonymisée, journal d'accès",
                    purpose: "Sécurité, détection de fraude",
                    basis: "Intérêt légitime",
                  },
                  {
                    cat: "Paiement",
                    data: "Aucune donnée carte (traitement Stripe, PCI DSS)",
                    purpose: "Facturation",
                    basis: "Contrat",
                  },
                ].map(({ cat, data, purpose, basis }) => (
                  <tr key={cat} className="bg-white">
                    <td className="px-4 py-3 font-medium text-ra-navy">{cat}</td>
                    <td className="px-4 py-3 text-slate-600">{data}</td>
                    <td className="px-4 py-3 text-slate-600">{purpose}</td>
                    <td className="px-4 py-3 text-slate-600">{basis}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ra-navy">
            3. Chiffrement et accès aux données
          </h2>
          <p className="mt-3">
            Le contenu de votre coffre (documents, inventaire, désignations de
            bénéficiaires) est chiffré dans votre navigateur avant tout envoi à
            nos serveurs. RestAssured ne peut pas lire vos documents — nous ne
            détenons qu'une des trois parts cryptographiques nécessaires à la
            reconstruction de la clé. Les deux autres appartiennent à votre
            appareil et à votre notaire.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ra-navy">
            4. Durée de conservation
          </h2>
          <ul className="mt-3 list-inside list-disc space-y-1">
            <li>Contenu du coffre : jusqu'à la demande de suppression, puis suppression cryptographique (destruction de clé)</li>
            <li>Journaux d'audit : 5 ans après la clôture du coffre (obligation légale)</li>
            <li>Données KYC : 5 ans après la fin de la relation commerciale (LCB-FT)</li>
            <li>Logs techniques anonymisés : 12 mois glissants</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ra-navy">
            5. Vos droits
          </h2>
          <p className="mt-3">
            Conformément au RGPD (articles 15 à 22), vous disposez des droits suivants :
          </p>
          <ul className="mt-3 list-inside list-disc space-y-1">
            <li><strong>Accès</strong> — obtenir une copie de vos données</li>
            <li><strong>Rectification</strong> — corriger des données inexactes</li>
            <li>
              <strong>Effacement</strong> — supprimer vos données.{" "}
              <span className="text-slate-500">
                Note : le contenu du coffre étant stocké chiffré sur Arweave
                (réseau permanent), l'effacement est réalisé par destruction
                cryptographique de la clé (le texte chiffré devient définitivement
                illisible). Cette approche est reconnue dans la pratique RGPD européenne.
              </span>
            </li>
            <li><strong>Portabilité</strong> — recevoir vos données dans un format lisible</li>
            <li><strong>Opposition</strong> — vous opposer à un traitement fondé sur l'intérêt légitime</li>
            <li><strong>Limitation</strong> — restreindre un traitement pendant instruction d'une demande</li>
          </ul>
          <p className="mt-4">
            Pour exercer vos droits :{" "}
            <a href="mailto:privacy@restassured.fr" className="text-ra-sky hover:underline">
              privacy@restassured.fr
            </a>
            . Réponse sous 30 jours. En cas de litige, vous pouvez saisir la CNIL
            (cnil.fr).
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ra-navy">
            6. Sous-traitants et transferts hors UE
          </h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-ra-cream text-left font-semibold uppercase tracking-widest text-slate-500">
                  <th className="px-4 py-3">Sous-traitant</th>
                  <th className="px-4 py-3">Rôle</th>
                  <th className="px-4 py-3">Localisation</th>
                  <th className="px-4 py-3">Garanties</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  {
                    name: "Stripe",
                    role: "Paiement, KYC (Stripe Identity)",
                    location: "USA / EU",
                    guarantee: "Clauses contractuelles types (SCC)",
                  },
                  {
                    name: "Backblaze B2",
                    role: "Cache documents chiffrés (lecture rapide)",
                    location: "USA / EU Central",
                    guarantee: "SCC — vérification DPF en cours",
                  },
                  {
                    name: "Railway",
                    role: "Hébergement API (région EU)",
                    location: "EU",
                    guarantee: "Données en EU — DPA disponible",
                  },
                  {
                    name: "Vercel",
                    role: "Hébergement site marketing",
                    location: "USA / EU edge",
                    guarantee: "SCC — DPA disponible",
                  },
                  {
                    name: "Arweave",
                    role: "Stockage permanent documents chiffrés",
                    location: "Réseau décentralisé mondial",
                    guarantee: "Texte chiffré uniquement — aucune donnée à caractère personnel en clair",
                  },
                ].map(({ name, role, location, guarantee }) => (
                  <tr key={name} className="bg-white">
                    <td className="px-4 py-3 font-medium text-ra-navy">{name}</td>
                    <td className="px-4 py-3 text-slate-600">{role}</td>
                    <td className="px-4 py-3 text-slate-600">{location}</td>
                    <td className="px-4 py-3 text-slate-600">{guarantee}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ra-navy">
            7. Cookies et traceurs
          </h2>
          <p className="mt-3">
            Nous utilisons uniquement des cookies techniques strictement nécessaires
            (session, sécurité CSRF). Aucun cookie publicitaire ou analytique tiers
            n'est actif sans votre consentement. Une bannière de consentement sera
            déployée avant le lancement public.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-ra-navy">
            8. Modifications
          </h2>
          <p className="mt-3">
            Nous nous réservons le droit de mettre à jour cette politique à tout moment.
            Les changements substantiels vous seront notifiés par e-mail avec un délai
            de préavis de 30 jours.
          </p>
        </section>

      </div>
    </div>
  );
}
