import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pour les familles",
  description:
    "Organisez votre succession quel que soit votre situation familiale — célibataire, en couple, recomposé ou sous protection judiciaire.",
};

/* -------------------------------------------------------------------------
   /familles — emotional register.
   Four high-urgency segments from SPEC §1 + USER-RESEARCH profiles:
   blended family (Thierry), unmarried couple with property (Camille),
   recently divorced with stale beneficiaries (Sophie), self-employed (Hélène).
   ------------------------------------------------------------------------- */

const SITUATIONS = [
  {
    tag: "Famille recomposée",
    headline: "Vos enfants de deux unions méritent chacun une réponse claire.",
    body: "La réserve héréditaire protège vos enfants, mais elle ne règle pas les tensions entre une nouvelle union et la précédente. RestAssured vous permet de configurer qui reçoit quoi, dans quel ordre, avec vos propres mots.",
    cta: "Coffre Solo ou Joint",
  },
  {
    tag: "Couple non marié, propriétaire",
    headline: "Votre conjoint(e) n'hérite pas automatiquement. La loi ne vous protège pas.",
    body: "Sans testament, votre concubin ou partenaire pacsé peut se retrouver co-propriétaire avec vos parents ou vos frères et sœurs. RestAssured vous aide à sécuriser juridiquement ce que vous avez construit ensemble.",
    cta: "Coffre Joint",
  },
  {
    tag: "Divorce récent, bénéficiaires périmés",
    headline: "Votre ex-conjoint(e) est peut-être encore bénéficiaire de votre assurance-vie.",
    body: "C'est l'un des points les plus fréquemment oubliés après un divorce. RestAssured vous aide à identifier et mettre à jour tous vos bénéficiaires en un seul endroit, avec votre notaire pour valider.",
    cta: "Coffre Solo",
  },
  {
    tag: "Indépendant, chef d'entreprise",
    headline: "Votre entreprise représente la moitié de votre patrimoine. Qui la reprend ?",
    body: "Sans instructions claires, vos héritiers se retrouveront face à des contrats en cours, des dettes professionnelles et des employés sans réponse. RestAssured permet d'intégrer des instructions opérationnelles à côté du testament.",
    cta: "Coffre Solo ou Famille",
  },
] as const;

const FAQ = [
  {
    q: "Un testament numérique est-il valide en France ?",
    a: "Non — et RestAssured ne prétend pas le contraire. Le testament olographe doit être entièrement écrit, daté et signé de votre main (article 970 du Code civil). RestAssured conserve une copie numérique de votre testament papier à titre de référence. L'original papier reste le seul document juridiquement opposable.",
  },
  {
    q: "Qui a légalement accès à mon coffre ?",
    a: "Vous, pendant votre vie. Vos bénéficiaires désignés, uniquement après confirmation du décès par votre notaire. Votre notaire partenaire reçoit le dossier de succession. RestAssured ne peut pas lire vos documents — ils sont chiffrés côté client.",
  },
  {
    q: "Que se passe-t-il si RestAssured ferme dans 20 ans ?",
    a: "Vos documents sont stockés chiffrés sur Arweave, un réseau de stockage permanent décentralisé conçu pour une durée de 200 ans. La clé de déchiffrement est partagée entre vous, votre notaire et RestAssured. La fermeture de RestAssured ne rend pas vos documents inaccessibles si votre notaire détient toujours sa part de clé.",
  },
  {
    q: "Quel est le rôle du notaire dans RestAssured ?",
    a: "Le notaire partenaire est associé à votre coffre dès la création. À votre décès, il reçoit un dossier de succession pré-rempli, confirme le décès dans le tableau de bord RestAssured, et orchestre la transmission. Ses honoraires pour la succession restent les siens — RestAssured ne les touche pas.",
  },
  {
    q: "Que se passe-t-il si je ne fais rien pendant des années ?",
    a: "RestAssured vous envoie un rappel mensuel de 30 secondes pour confirmer que votre coffre est à jour. Si vous ne répondez pas plusieurs fois de suite, votre notaire est alerté. RestAssured ne déclenche jamais de transmission sur la seule base d'un silence — seule la confirmation du décès par un acte officiel compte.",
  },
] as const;

const VAULT_PRICING = [
  { name: "Solo",    standard: "149 €", plenitude: "249 €" },
  { name: "Joint",   standard: "250 €", plenitude: "350 €" },
  { name: "Famille", standard: "299 €", plenitude: "399 €" },
  { name: "Tutelle", standard: "149 €", plenitude: "249 €" },
] as const;

export default function FamillesPage() {
  return (
    <>
      {/* Hero */}
      <section className="bg-ra-navy text-white">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-28">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-ra-sky">
            Pour les familles
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Quelle que soit votre situation,
            <br className="hidden sm:block" /> votre famille mérite une réponse claire.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">
            Solo, en couple, recomposé, indépendant — RestAssured s'adapte à votre
            situation réelle, pas à un cas théorique. Votre notaire partenaire est
            inclus dès le premier jour.
          </p>
          <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <a
              href="https://app.restassured.fr"
              className="rounded-full bg-ra-sky px-8 py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              Créer mon coffre
            </a>
            <a
              href="#situations"
              className="rounded-full border border-slate-600 px-8 py-3.5 text-sm font-semibold text-slate-300 transition-colors hover:border-slate-400 hover:text-white"
            >
              Trouver ma situation
            </a>
          </div>
        </div>
      </section>

      {/* Situations */}
      <section id="situations" className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-3xl font-bold tracking-tight text-ra-navy sm:text-4xl">
            Votre situation, votre coffre
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-slate-600">
            Ces quatre situations représentent la majorité des dossiers en attente
            chez les notaires français.
          </p>

          <div className="mt-14 grid gap-8 md:grid-cols-2">
            {SITUATIONS.map(({ tag, headline, body, cta }) => (
              <div
                key={tag}
                className="rounded-2xl border border-slate-200 bg-ra-cream p-8"
              >
                <span className="inline-block rounded-full bg-ra-sky/10 px-3 py-1 text-xs font-semibold text-ra-sky">
                  {tag}
                </span>
                <h3 className="mt-4 text-lg font-semibold leading-snug text-ra-navy">
                  {headline}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">{body}</p>
                <p className="mt-4 text-xs font-medium text-slate-400">
                  Recommandé : {cta}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Heartbeat */}
      <section className="bg-ra-cream py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight text-ra-navy sm:text-3xl">
            30 secondes par mois. Pas une détection de décès.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-slate-600">
            Le Heartbeat mensuel confirme que votre coffre est à jour — pas que
            vous êtes en vie. C'est une vérification de fraîcheur : vos
            bénéficiaires sont-ils encore les bons ? Votre inventaire est-il
            exact ? Un rappel annuel suffit pour les seniors via Plénitude.
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-3xl font-bold tracking-tight text-ra-navy">
            Tarifs
          </h2>
          <p className="mt-3 text-center text-slate-500">
            Achat unique · La transmission est incluse · Maintenance à partir de 39 €/an
          </p>

          <div className="mt-10 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ra-cream text-left text-xs font-semibold uppercase tracking-widest text-slate-500">
                  <th className="px-6 py-4">Coffre</th>
                  <th className="px-6 py-4">Standard</th>
                  <th className="px-6 py-4">
                    Plénitude
                    <span className="ml-1 font-normal normal-case text-slate-400">
                      (avec notaire en présentiel)
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {VAULT_PRICING.map(({ name, standard, plenitude }) => (
                  <tr key={name} className="bg-white">
                    <td className="px-6 py-4 font-medium text-ra-navy">{name}</td>
                    <td className="px-6 py-4 font-semibold text-ra-navy">{standard}</td>
                    <td className="px-6 py-4 font-semibold text-ra-navy">{plenitude}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-center text-xs text-slate-400">
            Plénitude inclut un rendez-vous notaire en présentiel ou visio, un classeur certifié
            physique, et la génération de la clé cryptographique dans l'étude.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-ra-cream py-20 sm:py-28">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight text-ra-navy">
            Questions fréquentes
          </h2>
          <div className="mt-10 space-y-6">
            {FAQ.map(({ q, a }) => (
              <div key={q} className="rounded-xl bg-white p-6 shadow-sm">
                <p className="font-semibold text-ra-navy">{q}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="bg-ra-navy py-16 text-white sm:py-20">
        <div className="mx-auto max-w-2xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Prêt(e) à protéger ce que vous avez construit ?
          </h2>
          <p className="mt-4 text-slate-300">
            Votre coffre est actif en moins de 10 minutes. Votre notaire partenaire
            est associé dès la création.
          </p>
          <a
            href="https://app.restassured.fr"
            className="mt-8 inline-block rounded-full bg-ra-sky px-8 py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            Créer mon coffre
          </a>
        </div>
      </section>
    </>
  );
}
