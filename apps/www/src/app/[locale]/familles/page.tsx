import { setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pour les familles",
  description:
    "Organisez votre succession quel que soit votre situation familiale — célibataire, en couple, recomposé ou sous protection judiciaire.",
};

const SITUATIONS = [
  {
    tag: "Famille recomposée",
    headline: "Vous avez des enfants de deux unions. Ou votre conjoint(e) en a.",
    body: "C'est la situation la plus complexe en droit successoral français — et la plus souvent laissée sans réponse claire. RestAssured vous permet de configurer qui reçoit quoi, dans quel ordre, avec vos propres mots, avant que les tensions ne surviennent.",
    cta: "coffre Solo ou À deux",
  },
  {
    tag: "Couple non marié, propriétaire",
    headline: "Vous venez d'acheter ensemble — ou vous êtes déjà propriétaires.",
    body: "Sans testament, votre concubin ou partenaire pacsé peut se retrouver co-propriétaire avec vos parents ou vos frères et sœurs. RestAssured sécurise ce que vous avez construit ensemble, juridiquement, dès aujourd'hui.",
    cta: "coffre À deux",
  },
  {
    tag: "Divorce récent, bénéficiaires périmés",
    headline: "Votre situation a changé. Votre testament, lui, n'a peut-être pas suivi.",
    body: "Après un divorce, votre ex-conjoint(e) reste souvent bénéficiaire de vos assurances-vie — un point parmi les plus fréquemment oubliés. RestAssured vous aide à identifier et mettre à jour tous vos bénéficiaires en un seul endroit, avec votre notaire pour valider.",
    cta: "coffre Solo",
  },
  {
    tag: "Indépendant, chef d'entreprise",
    headline: "Votre activité, c'est aussi votre patrimoine. Qui prend le relais ?",
    body: "Sans instructions claires, vos héritiers se retrouveront face à des contrats en cours, des dettes professionnelles et des employés sans réponse. RestAssured permet d'intégrer des instructions opérationnelles à côté du testament — pour que votre travail continue de valoir quelque chose.",
    cta: "coffre Solo",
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
    a: "Vos documents sont stockés sur Arweave, un réseau décentralisé conçu pour 200 ans de conservation — indépendant de RestAssured. Votre notaire conserve physiquement sa clé dans son coffre d'étude, protégé par le droit notarial français. Si RestAssured fermait, votre notaire et votre clé personnelle suffisent à reconstruire votre coffre. Nous publions les outils de reconstruction en open source sur GitHub. Nous nous engageons à constituer un fonds de dotation avant d'atteindre €1M de revenus annuels.",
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
  { name: "Solo",       standard: "149 €", plenitude: "249 €", sublabel: "" },
  { name: "À deux",     standard: "250 €", plenitude: "350 €", sublabel: "pour vous deux" },
  { name: "Protection", standard: "220 €", plenitude: "320 €", sublabel: "" },
] as const;

export default async function FamillesPage({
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
            Pour les familles
          </p>
          <h1
            className="text-4xl font-medium tracking-tight sm:text-5xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Quelle que soit votre situation,
            <br className="hidden sm:block" /> votre famille mérite une réponse claire.
          </h1>
          <p
            className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed"
            style={{ color: "rgba(232,217,176,0.65)" }}
          >
            Solo, en couple, recomposé, indépendant — RestAssured s'adapte à votre
            situation réelle, pas à un cas théorique. Votre notaire partenaire est
            inclus dès le premier jour.
          </p>
          <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <a
              href="https://app.restassured.fr"
              className="rounded bg-ra-amber px-8 py-3.5 text-sm font-semibold text-ra-forest transition-opacity hover:opacity-90"
            >
              Préparer ma transmission
            </a>
            <a
              href="#situations"
              className="rounded border px-8 py-3.5 text-sm font-semibold transition-colors"
              style={{ borderColor: "rgba(232,217,176,0.2)", color: "rgba(232,217,176,0.6)" }}
            >
              Trouver ma situation
            </a>
          </div>
        </div>
      </section>

      <section id="situations" className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2
            className="text-center text-3xl font-medium tracking-tight text-ra-forest sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Votre situation, votre coffre-fort
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-slate-600">
            Ces quatre situations représentent la majorité des dossiers en attente
            chez les notaires français.
          </p>
          <div className="mt-14 grid gap-8 md:grid-cols-2">
            {SITUATIONS.map(({ tag, headline, body, cta }) => (
              <div key={tag} className="rounded-sm border bg-ra-parchment p-8"
                style={{ borderColor: "rgba(196,160,80,0.2)" }}>
                <span
                  className="inline-block rounded px-3 py-1 text-xs font-semibold"
                  style={{ background: "rgba(14,165,233,0.1)", color: "#0369a1", border: "0.5px solid rgba(14,165,233,0.25)" }}
                >
                  {tag}
                </span>
                <h3 className="mt-4 text-lg font-medium leading-snug text-ra-forest"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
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

      <section className="bg-ra-parchment py-16 sm:py-20"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-medium tracking-tight text-ra-forest sm:text-3xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            30 secondes par mois. Pas une détection de décès.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-slate-600">
            Le Heartbeat mensuel confirme que votre coffre est à jour — pas que
            vous êtes en vie. Vos bénéficiaires sont-ils encore les bons ? Votre
            inventaire est-il exact ? Un rappel annuel suffit pour les seniors via Plénitude.
          </p>
        </div>
      </section>

      <section className="bg-white py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-3xl font-medium tracking-tight text-ra-forest"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            Tarifs
          </h2>
          <p className="mt-3 text-center text-slate-500">
            Achat unique · La transmission est incluse · Veille Testamentaire à partir de 49 €/an
          </p>
          <div className="mt-10 overflow-x-auto rounded-sm border"
            style={{ borderColor: "rgba(196,160,80,0.2)" }}>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ra-parchment text-left text-xs font-semibold uppercase tracking-widest text-slate-500">
                  <th className="px-6 py-4">Formule</th>
                  <th className="px-6 py-4">Standard</th>
                  <th className="px-6 py-4">
                    Plénitude{" "}
                    <span className="font-normal normal-case text-slate-400">
                      (avec notaire en présentiel)
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {VAULT_PRICING.map(({ name, standard, plenitude, sublabel }) => (
                  <tr key={name} className="bg-white">
                    <td className="px-6 py-4 font-medium text-ra-forest">{name}</td>
                    <td className="px-6 py-4 text-ra-forest">
                      <span className="font-semibold">{standard}</span>
                      {sublabel && <span className="ml-1 text-xs text-slate-400">{sublabel}</span>}
                    </td>
                    <td className="px-6 py-4 font-semibold text-ra-forest">{plenitude}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-center text-xs text-slate-400">
            Plénitude inclut un rendez-vous notaire en présentiel ou visio et un binder certifié physique.
          </p>
        </div>
      </section>

      <section className="bg-ra-parchment py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-medium tracking-tight text-ra-forest"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            Questions fréquentes
          </h2>
          <div className="mt-10 space-y-4">
            {FAQ.map(({ q, a }) => (
              <div key={q} className="rounded-sm border bg-white p-6"
                style={{ borderColor: "rgba(196,160,80,0.15)" }}>
                <p className="font-medium text-ra-forest">{q}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-ra-forest py-16 text-ra-ivory sm:py-20"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}>
        <div className="mx-auto max-w-2xl px-4 text-center sm:px-6">
          <h2 className="text-2xl font-medium tracking-tight sm:text-3xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
            Prêt(e) à protéger ce que vous avez construit ?
          </h2>
          <p className="mt-4" style={{ color: "rgba(232,217,176,0.65)" }}>
            Votre coffre est actif en 15 minutes. Votre notaire partenaire
            est associé dès la création.
          </p>
          <a
            href="https://app.restassured.fr"
            className="mt-8 inline-block rounded bg-ra-amber px-8 py-3.5 text-sm font-semibold text-ra-forest transition-opacity hover:opacity-90"
          >
            Préparer ma transmission
          </a>
        </div>
      </section>
    </>
  );
}
