import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

export const metadata: Metadata = {
  title: "RestAssured — Coffre-fort testamentaire intelligent",
  description:
    "Protégez ce que vous avez construit. Créez votre coffre-fort testamentaire en ligne, ancré dans le notariat français.",
};

/* -------------------------------------------------------------------------
   Homepage — Session 3 brand pass.
   Forest green structural sections, parchment / white alternates.
   Vault names per SPEC §5: Solo · Conjoint · Proches · Protection.
   ------------------------------------------------------------------------- */

const VAULT_TYPES = [
  {
    tier:    "Pour vous seul(e)",
    name:    "Solo",
    price:   "€149",
    extra:   "+ Plénitude €249",
    desc:    "Un titulaire, bénéficiaires désignés librement. Shamir 2-of-3, Shard C chez votre notaire.",
    urgent:  false,
  },
  {
    tier:    "Pour un couple",
    name:    "Conjoint",
    price:   "€250",
    extra:   "+ Plénitude €350",
    desc:    "Deux co-titulaires avec Sequential Release. Urgent si vous n'êtes pas marié(e).",
    urgent:  true,
  },
  {
    tier:    "Pour vos proches",
    name:    "Proches",
    price:   "€299",
    extra:   "+ Plénitude €399",
    desc:    "Plusieurs bénéficiaires avec droits différenciés. Famille recomposée ou multi-générationnel.",
    urgent:  false,
  },
  {
    tier:    "Tutelle · Curatelle · MPF",
    name:    "Protection",
    price:   "€220",
    extra:   "+ Plénitude €320",
    desc:    "Mandataire familial sous habilitation familiale, tutelle, curatelle ou MPF.",
    urgent:  false,
  },
] as const;

const HOW_IT_WORKS = [
  {
    n: "01",
    title: "Créez votre coffre",
    body:
      "15 minutes, entièrement en ligne. Le wizard vous guide : qui est concerné, quels documents, qui reçoit quoi. Votre notaire est sélectionné par proximité.",
    tag: "15 minutes",
    tagType: "sky" as const,
  },
  {
    n: "02",
    title: "Votre notaire ancre la transmission",
    body:
      "Enregistrement FCDDV, garde du Shard C dans le coffre-fort de l'étude. Sans lui, aucune reconstruction de clé possible.",
    tag: "Acte notarié",
    tagType: "amber" as const,
  },
  {
    n: "03",
    title: "La transmission s'exécute",
    body:
      "À votre décès, votre notaire confirme. Les clés se reconstituent. Chaque bénéficiaire reçoit uniquement son dossier.",
    tag: "Automatique",
    tagType: "sky" as const,
  },
] as const;

const TRUST_SIGNALS = [
  { label: "Entité",     value: "SAS RestAssured, Paris",     dim: false },
  { label: "Programme",  value: "Paris & Co incubateur 2026", dim: false },
  { label: "Sécurité",   value: "Audit en cours, Q3 2026",    dim: true  },
] as const;

const SECURITY_POINTS = [
  {
    title: "Chiffrement bout en bout",
    sub:   "Shamir 2-of-3, clés scindées",
    body:  "Vos documents sont chiffrés dans votre navigateur. RestAssured ne peut pas lire votre contenu. Sans deux des trois shards, aucun accès.",
  },
  {
    title: "FCDDV — Fichier central",
    sub:   "Enregistrement notarial officiel",
    body:  "Votre testament est enregistré au Fichier Central des Dispositions de Dernières Volontés. Consulté à chaque succession.",
  },
  {
    title: "Si RestAssured disparaissait ?",
    sub:   "Arweave 200 ans · L2 Merkle",
    body:  "Arweave garantit 200 ans de stockage. L2 ancre chaque modification. Votre notaire détient le Shard C physiquement.",
  },
] as const;

const FAQ = [
  {
    q: "Mon testament numérique a-t-il une valeur légale ?",
    a: "RestAssured outille votre notaire, il ne le remplace pas. Votre testament est enregistré au FCDDV par votre notaire partenaire, ce qui lui confère sa pleine valeur juridique.",
  },
  {
    q: "Est-ce que quelqu'un peut lire mes documents ?",
    a: "Non. Vos documents sont chiffrés dans votre navigateur avant toute transmission. La reconstruction nécessite le Shard C de votre notaire. RestAssured ne peut pas lire votre contenu.",
  },
  {
    q: "Qu'est-ce que mes proches reçoivent exactement ?",
    a: "Chaque personne désignée reçoit uniquement le dossier qui lui est destiné. Votre notaire reçoit séparément le dossier complet avec le 2705-SD pré-rempli.",
  },
  {
    q: "Ai-je besoin d'un rendez-vous notaire ?",
    a: "Non. La formule Standard est entièrement en ligne. Plénitude (+€100, versé intégralement à votre notaire) ajoute un rendez-vous en étude et un binder physique certifié si vous le souhaitez.",
  },
] as const;

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      {/* ------------------------------------------------------------------ */}
      {/* HERO — forest green                                                  */}
      {/* ------------------------------------------------------------------ */}
      <section className="bg-ra-forest text-ra-ivory">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-ra-amber">
                Coffre-fort numérique · Authentifié par notaire
              </p>
              <h1
                className="mb-4 text-4xl font-medium leading-none sm:text-5xl lg:text-6xl"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif", lineHeight: "1.08" }}
              >
                <span>Protégez</span>
                <br />
                <em className="not-italic" style={{ color: "#c4a050" }}>Julien.</em>
                <br />
                <span>Une fois pour</span>
                <br />
                <span>toujours.</span>
              </h1>
              <p
                className="mb-6 text-base leading-relaxed sm:text-lg"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.75)" }}
              >
                RestAssured orchestre la transmission de votre patrimoine.
                Votre notaire effectue les actes.{" "}
                <strong style={{ color: "#e8d9b0" }}>Transmission incluse à vie.</strong>
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href="https://app.restassured.fr"
                  className="rounded bg-ra-amber px-5 py-2.5 text-sm font-bold text-ra-forest tracking-wide transition-opacity hover:opacity-90"
                >
                  Commencer mon coffre
                </a>
                <a
                  href="#comment-ca-marche"
                  className="rounded border px-5 py-2.5 text-sm font-semibold transition-colors hover:border-ra-ivory/40 hover:text-ra-ivory"
                  style={{ color: "rgba(232,217,176,0.6)", borderColor: "rgba(232,217,176,0.2)" }}
                >
                  Voir comment ça marche
                </a>
              </div>
            </div>

            {/* Geometric mark */}
            <div className="hidden lg:flex lg:justify-center">
              <svg viewBox="0 0 200 200" fill="none" className="w-64 opacity-80" aria-hidden="true">
                <polygon points="100,8 172,50 172,150 100,192 28,150 28,50"
                  stroke="rgba(196,160,80,0.12)" strokeWidth="1" fill="none"/>
                <polygon points="100,28 157,61 157,139 100,172 43,139 43,61"
                  stroke="rgba(196,160,80,0.2)" strokeWidth="1" fill="none"/>
                <polygon points="100,48 142,72 142,128 100,152 58,128 58,72"
                  stroke="rgba(196,160,80,0.4)" strokeWidth="1.2" fill="none"/>
                <polygon points="100,66 130,84 130,116 100,134 70,116 70,84"
                  stroke="rgba(196,160,80,0.65)" strokeWidth="1.5" fill="none"/>
                <circle cx="100" cy="100" r="20" stroke="rgba(196,160,80,0.8)" strokeWidth="1.5" fill="none"/>
                <circle cx="100" cy="100" r="11" fill="rgba(196,160,80,0.1)" stroke="rgba(196,160,80,0.4)" strokeWidth="1"/>
                <circle cx="100" cy="100" r="4.5" fill="#c4a050"/>
                <circle cx="100" cy="8"   r="2.5" fill="#c4a050" opacity="0.7"/>
                <circle cx="172" cy="50"  r="2.5" fill="#c4a050" opacity="0.7"/>
                <circle cx="172" cy="150" r="2.5" fill="#c4a050" opacity="0.7"/>
                <circle cx="100" cy="192" r="2.5" fill="#c4a050" opacity="0.7"/>
                <circle cx="28"  cy="150" r="2.5" fill="#c4a050" opacity="0.7"/>
                <circle cx="28"  cy="50"  r="2.5" fill="#c4a050" opacity="0.7"/>
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* TRUST BAR — 3 items                                                  */}
      {/* ------------------------------------------------------------------ */}
      <section className="bg-ra-forest" style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}>
        <div className="mx-auto max-w-6xl">
          <div className="grid grid-cols-3 divide-x" style={{ borderColor: "rgba(196,160,80,0.15)" }}>
            {TRUST_SIGNALS.map(({ label, value, dim }) => (
              <div key={label} className="px-4 py-4 sm:px-8 sm:py-5"
                style={{ borderColor: "rgba(196,160,80,0.15)" }}>
                <p className="text-xs font-semibold uppercase tracking-widest text-ra-amber mb-0.5">
                  {label}
                </p>
                <p
                  className="text-xs sm:text-sm"
                  style={{
                    fontFamily: "var(--font-cormorant), Georgia, serif",
                    color: dim ? "rgba(232,217,176,0.35)" : "rgba(232,217,176,0.8)",
                    fontStyle: dim ? "italic" : "normal",
                  }}
                >
                  {value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* HOW IT WORKS — parchment                                             */}
      {/* ------------------------------------------------------------------ */}
      <section id="comment-ca-marche" className="bg-ra-parchment py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-500">
            Comment ça marche
          </p>
          <h2
            className="text-3xl font-medium tracking-tight text-ra-forest sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Trois étapes. Une fois.
          </h2>

          <div className="mt-12 grid gap-px bg-ra-amber/20 sm:grid-cols-3">
            {HOW_IT_WORKS.map(({ n, title, body, tag, tagType }) => (
              <div key={n} className="bg-ra-parchment p-8 sm:p-10">
                <p className="mb-3 text-xs font-bold uppercase tracking-widest text-ra-amber">
                  {n}
                </p>
                <h3
                  className="mb-2 text-base font-medium leading-snug text-ra-forest sm:text-lg"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
                >
                  {title}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">{body}</p>
                <span
                  className="mt-4 inline-block rounded px-2 py-0.5 text-xs font-semibold"
                  style={
                    tagType === "amber"
                      ? { background: "rgba(196,160,80,0.12)", color: "#78350f", border: "0.5px solid rgba(196,160,80,0.3)" }
                      : { background: "rgba(14,165,233,0.1)", color: "#0369a1", border: "0.5px solid rgba(14,165,233,0.25)" }
                  }
                >
                  {tag}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* VAULT CARDS — white                                                   */}
      {/* ------------------------------------------------------------------ */}
      <section className="bg-white py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-500">
            Choisissez votre coffre
          </p>
          <h2
            className="text-3xl font-medium tracking-tight text-ra-forest sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Achat unique. Transmission incluse à vie.
          </h2>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {VAULT_TYPES.map(({ tier, name, price, extra, desc, urgent }) => (
              <div
                key={name}
                className="rounded-sm bg-ra-dark-1 p-5 flex flex-col"
                style={{
                  border: urgent ? "1.5px solid rgba(196,160,80,0.6)" : "0.5px solid rgba(196,160,80,0.2)",
                }}
              >
                <p className="mb-2 text-xs font-bold uppercase tracking-widest text-ra-amber/65">
                  {tier}
                </p>
                <p
                  className="mb-1 text-base font-semibold text-ra-ivory sm:text-lg"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
                >
                  {name}
                </p>
                <p
                  className="text-3xl font-semibold text-ra-ivory"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
                >
                  {price}
                </p>
                <p className="mt-0.5 text-xs text-ra-ivory/50">à vie · transmission incluse</p>
                <div className="my-3 h-px bg-ra-amber/20" />
                <p className="mb-3 text-xs leading-relaxed text-ra-ivory/65 flex-1">{desc}</p>
                <p className="text-xs text-ra-ivory/50">{extra}</p>
                <a
                  href="https://app.restassured.fr"
                  className="mt-4 block rounded text-center py-2 text-xs font-semibold tracking-wide transition-colors"
                  style={
                    urgent
                      ? { background: "#c4a050", color: "#0f1a0a" }
                      : { border: "0.5px solid rgba(196,160,80,0.4)", color: "#e8d9b0" }
                  }
                >
                  Commencer {name}
                </a>
              </div>
            ))}
          </div>

          <p className="mt-6 text-sm text-slate-500">
            Maintenance annuelle à partir de{" "}
            <span className="font-medium text-ra-forest">39 €/an</span>.{" "}
            Plénitude +€100 inclut un rendez-vous notaire en étude et un binder certifié physique.
          </p>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* SECURITY — forest green                                              */}
      {/* ------------------------------------------------------------------ */}
      <section className="bg-ra-forest py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-start">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-ra-amber/40">
                Sécurité et conformité
              </p>
              <h2
                className="text-3xl font-medium text-ra-ivory sm:text-4xl"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                Protection de premier rang.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-ra-ivory/55 max-w-sm">
                Deux clés sont nécessaires pour ouvrir votre coffre après votre décès.
                Ni RestAssured seul ni votre notaire seul ne peuvent accéder à vos documents.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              {SECURITY_POINTS.map(({ title, sub, body }) => (
                <div
                  key={title}
                  className="rounded-sm p-4 flex items-start gap-3"
                  style={{ background: "#131f0d", border: "0.5px solid rgba(196,160,80,0.18)" }}
                >
                  <div className="flex-1">
                    <p className="text-sm font-medium text-ra-ivory">{title}</p>
                    <p className="text-xs text-ra-ivory/55">{sub}</p>
                    <p className="mt-2 text-xs leading-relaxed text-ra-ivory/60">{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* COUPLE / JOINT SECTION — forest green                               */}
      {/* ------------------------------------------------------------------ */}
      <section className="bg-ra-forest py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-widest text-ra-amber/40">
                La transmission se prépare à deux
              </p>
              <h2
                className="text-3xl font-medium text-ra-ivory sm:text-4xl"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                Faites ça{" "}
                <em style={{ fontStyle: "italic", color: "#c4a050" }}>ensemble.</em>
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-ra-ivory/60 max-w-md">
                Le Coffre Conjoint est co-détenu dès le premier jour. Selon la loi française,
                la transmission ne s'ouvre qu'au deuxième décès — vos enfants sont protégés.
                Urgent si vous vivez en union libre avec un bien commun.
              </p>
              <a
                href="https://app.restassured.fr"
                className="mt-6 inline-block rounded bg-ra-amber px-5 py-2.5 text-sm font-bold text-ra-forest tracking-wide transition-opacity hover:opacity-90"
              >
                Commencer ensemble
              </a>
            </div>

            {/* Mock vault card */}
            <div className="hidden lg:block">
              <div
                className="rounded p-5 max-w-xs"
                style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.25)" }}
              >
                <div className="mb-4 flex items-center gap-3">
                  <div
                    className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-ra-forest"
                    style={{ background: "#c4a050" }}
                  >
                    SB
                  </div>
                  <div>
                    <p className="text-xs font-medium text-ra-ivory">Sophie et Bruno Bertin</p>
                    <p className="text-xs text-ra-ivory/50">Coffre Conjoint · Actif</p>
                  </div>
                </div>
                {[
                  { k: "Formule",       v: "Conjoint",    badge: null },
                  { k: "Notaire",       v: "Me Chabert",  badge: null },
                  { k: "Bénéficiaires", v: "3 désignés",  badge: null },
                  { k: "FCDDV",         v: "Enregistré",  badge: "amber" as const },
                  { k: "Heartbeat",     v: "Ce mois",     badge: "sky" as const },
                ].map(({ k, v, badge }) => (
                  <div
                    key={k}
                    className="flex justify-between py-1.5 text-xs"
                    style={{ borderBottom: "0.5px solid rgba(196,160,80,0.12)" }}
                  >
                    <span className="text-ra-ivory/50">{k}</span>
                    {badge === "amber" ? (
                      <span
                        className="rounded px-1.5 py-0.5 text-xs font-bold"
                        style={{ background: "rgba(196,160,80,0.15)", color: "#c4a050", border: "0.5px solid rgba(196,160,80,0.35)" }}
                      >
                        {v}
                      </span>
                    ) : badge === "sky" ? (
                      <span
                        className="rounded px-1.5 py-0.5 text-xs font-bold text-white"
                        style={{ background: "#0ea5e9" }}
                      >
                        {v}
                      </span>
                    ) : (
                      <span className="font-medium text-ra-ivory">{v}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* FAQ — white                                                           */}
      {/* ------------------------------------------------------------------ */}
      <section className="bg-white py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-500">
            Questions fréquentes
          </p>
          <div className="divide-y" style={{ borderColor: "rgba(196,160,80,0.2)" }}>
            {FAQ.map(({ q, a }) => (
              <div key={q} className="py-5">
                <p className="text-sm font-medium text-ra-forest">{q}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
