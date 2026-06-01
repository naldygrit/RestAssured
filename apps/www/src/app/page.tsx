import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "RestAssured — Coffre-fort testamentaire intelligent",
  description:
    "Protégez ce que vous avez construit. Créez votre coffre-fort testamentaire en ligne, ancré dans le notariat français.",
};

/* -------------------------------------------------------------------------
   Homepage — dual-entry framing per SPEC §3.2 + §7.5.
   Copy grounded in USER-RESEARCH synthesis: lead with protection outcomes,
   not legal categories. "Protéger Julien" beats "succession planning."
   Notaire as trust anchor surfaced in the first paragraph (9/10 profiles).
   ------------------------------------------------------------------------- */

const VAULT_TYPES = [
  {
    name: "Solo",
    desc: "Une personne, son patrimoine, ses proches.",
    price: "149 €",
    plenitude: "249 €",
  },
  {
    name: "Joint",
    desc: "Deux co-titulaires — couple marié, pacsé, concubin propriétaire.",
    price: "250 €",
    plenitude: "350 €",
  },
  {
    name: "Famille",
    desc: "Titulaire principal + collaborateurs adultes (lecture seule).",
    price: "299 €",
    plenitude: "399 €",
  },
  {
    name: "Tutelle",
    desc: "Représentant légal d'un adulte protégé sous mandat judiciaire.",
    price: "149 €",
    plenitude: "249 €",
  },
] as const;

const HOW_IT_WORKS = [
  {
    n: "1",
    title: "Créez votre coffre",
    body:
      "Renseignez votre patrimoine, désignez vos bénéficiaires, téléversez vos documents. Tout est chiffré côté client — RestAssured ne peut pas lire vos fichiers.",
  },
  {
    n: "2",
    title: "Votre notaire partenaire prend le relais",
    body:
      "Un notaire partenaire est associé à votre coffre dès le départ. À votre décès, il reçoit un dossier pré-rempli (déclaration de succession 2705-SD incluse) et orchestre la transmission.",
  },
  {
    n: "3",
    title: "Les bonnes personnes reçoivent les bonnes choses",
    body:
      "Chaque bénéficiaire accède uniquement à ce que vous lui avez destiné — une lettre personnelle, des documents précis, votre assurance-vie. Pas un document de plus.",
  },
] as const;

const TRUST_SIGNALS = [
  { label: "SAS RestAssured",           sub: "KBIS 2026 · Paris" },
  { label: "Paris&Co incubateur",        sub: "Cohorte 2026" },
  { label: "Notaires partenaires",       sub: "Réseau en cours de constitution" },
  { label: "Audit de sécurité",          sub: "Avant lancement public" },
] as const;

export default function HomePage() {
  return (
    <>
      {/* ------------------------------------------------------------------ */}
      {/* HERO                                                                 */}
      {/* ------------------------------------------------------------------ */}
      <section className="bg-ra-navy text-white">
        <div className="mx-auto max-w-4xl px-4 py-24 text-center sm:px-6 sm:py-32 lg:px-8">
          <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-ra-sky">
            Coffre-fort testamentaire · Ancré dans le notariat français
          </p>
          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Protégez ce que vous avez construit.
            <br className="hidden sm:block" />
            <span className="text-ra-sky"> Pour ceux que vous aimez.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-300 sm:text-xl">
            RestAssured organise votre succession en ligne et la confie à un
            notaire partenaire. Vos intentions arrivent aux bonnes personnes,
            au bon moment — sans surprise pour votre famille.
          </p>

          {/* CTAs */}
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <a
              href="https://app.restassured.fr"
              className="rounded-full bg-ra-sky px-8 py-3.5 text-sm font-semibold text-white shadow-lg transition-opacity hover:opacity-90"
            >
              Ouvrir l'application
            </a>
            <a
              href="#comment-ca-marche"
              className="rounded-full border border-slate-600 px-8 py-3.5 text-sm font-semibold text-slate-300 transition-colors hover:border-slate-400 hover:text-white"
            >
              Voir comment ça marche
            </a>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            Disponible sur iOS, Android et bureau · Installation en 2 minutes
          </p>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* TRUST BAR                                                            */}
      {/* ------------------------------------------------------------------ */}
      <section className="border-b border-slate-100 bg-ra-cream">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
            {TRUST_SIGNALS.map(({ label, sub }) => (
              <div key={label} className="text-center">
                <p className="text-sm font-semibold text-ra-navy">{label}</p>
                <p className="text-xs text-slate-500">{sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* HOW IT WORKS                                                         */}
      {/* ------------------------------------------------------------------ */}
      <section id="comment-ca-marche" className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-ra-navy sm:text-4xl">
              Comment ça marche
            </h2>
            <p className="mt-4 text-lg text-slate-600">
              Trois étapes. Une seule fois. Votre famille n'a plus à se débrouiller seule.
            </p>
          </div>

          <div className="mt-16 grid gap-10 md:grid-cols-3">
            {HOW_IT_WORKS.map(({ n, title, body }) => (
              <div key={n} className="relative">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-ra-sky text-sm font-bold text-white">
                  {n}
                </div>
                <h3 className="text-lg font-semibold text-ra-navy">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* VAULT TYPES                                                          */}
      {/* ------------------------------------------------------------------ */}
      <section className="bg-ra-cream py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-ra-navy sm:text-4xl">
              Un coffre pour chaque situation
            </h2>
            <p className="mt-4 text-lg text-slate-600">
              Solo, en couple, en famille ou sous protection judiciaire —
              chaque configuration est disponible dès le premier jour.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {VAULT_TYPES.map(({ name, desc, price, plenitude }) => (
              <div
                key={name}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <h3 className="text-base font-semibold text-ra-navy">
                  Coffre {name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
                <div className="mt-6 border-t border-slate-100 pt-4">
                  <p className="text-2xl font-bold text-ra-navy">{price}</p>
                  <p className="text-xs text-slate-500">Standard — achat unique</p>
                  <p className="mt-1 text-sm text-slate-600">
                    {plenitude}{" "}
                    <span className="text-xs text-slate-400">avec notaire Plénitude</span>
                  </p>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-8 text-center text-sm text-slate-500">
            Maintenance annuelle à partir de{" "}
            <span className="font-medium text-ra-navy">39 €/an</span>.{" "}
            La transmission est incluse dans l'achat du coffre.
          </p>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* SECURITY / TECHNICAL TRUST                                           */}
      {/* ------------------------------------------------------------------ */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-ra-navy sm:text-4xl">
              Pourquoi RestAssured ne peut pas lire vos documents
            </h2>
            <p className="mt-4 text-lg text-slate-600">
              Deux clés sont nécessaires pour ouvrir votre coffre après votre
              décès. L'une est détenue par votre notaire dans son étude.
              L'autre par RestAssured, verrouillée par un protocole qui ne
              la libère qu'à la confirmation du décès par votre notaire.
            </p>
          </div>
          <div className="mt-12 grid gap-8 sm:grid-cols-3">
            {[
              {
                title: "Chiffrement côté client",
                body:
                  "Vos documents sont chiffrés dans votre navigateur avant tout envoi. RestAssured ne reçoit que du texte chiffré illisible.",
              },
              {
                title: "Partage de secret 2-sur-3",
                body:
                  "Votre clé maîtresse est divisée en trois parts. Deux parts sont nécessaires à la reconstruction — et vous n'êtes plus là pour donner la vôtre.",
              },
              {
                title: "Ancrage blockchain",
                body:
                  "Chaque modification de votre coffre est horodatée et ancrée sur une blockchain publique. Toute falsification est détectable.",
              },
            ].map(({ title, body }) => (
              <div key={title} className="rounded-2xl bg-ra-cream p-6">
                <h3 className="text-base font-semibold text-ra-navy">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{body}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 text-center text-sm text-slate-400">
            Un audit de sécurité par un prestataire français indépendant est prévu avant
            tout lancement public.
          </p>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* HOUSEHOLD CTA — addresses 9/10 USER-RESEARCH "not alone" finding   */}
      {/* ------------------------------------------------------------------ */}
      <section className="bg-ra-navy py-20 text-white sm:py-28">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Et votre conjoint(e) ?
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-slate-300">
            Dans 9 cas sur 10, organiser sa succession est une décision de couple.
            Le Coffre Joint de RestAssured est co-détenu dès le premier jour —
            les deux partenaires ont accès, et la transmission ne s'ouvre qu'au
            deuxième décès, conformément au droit successoral français.
          </p>
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <a
              href="https://app.restassured.fr"
              className="rounded-full bg-ra-sky px-8 py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              Commencer ensemble
            </a>
            <a
              href="/familles"
              className="rounded-full border border-slate-600 px-8 py-3.5 text-sm font-semibold text-slate-300 transition-colors hover:border-slate-400 hover:text-white"
            >
              Voir toutes les situations
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
