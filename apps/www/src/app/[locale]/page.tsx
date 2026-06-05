import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { HeroHeadline }      from "@/components/sections/HeroHeadline";
import { HowItWorksCards }   from "@/components/sections/HowItWorksCards";
import { TimelineSection }   from "@/components/sections/TimelineSection";
import { TrustStrip }        from "@/components/sections/TrustStrip";
import { VaultCardsSection } from "@/components/sections/VaultCardsSection";
import { HeartbeatSection }  from "@/components/sections/HeartbeatSection";
import { FaqAccordion }      from "@/components/sections/FaqAccordion";
import { FadeUp }            from "@/components/motion/FadeUp";

export const metadata: Metadata = {
  title: "RestAssured — Coffre-fort testamentaire intelligent",
  description:
    "Protégez ce que vous avez construit. Créez votre coffre-fort testamentaire en ligne, ancré dans le notariat français.",
};

/* -------------------------------------------------------------------------
   Homepage — Session 3 brand pass · Session 4 motion layer.
   Server component: layout + static data only.
   All animated elements are thin 'use client' wrappers.
   Vault names per SPEC §5: Solo · À deux · Protection · MJPM.
   MJPM is B2B (Sur devis) — rendered as outlined card, routes to /partenaires/mjpm.
   ------------------------------------------------------------------------- */

const VAULT_TYPES = [
  {
    tier:   "Pour vous seul(e)",
    name:   "Solo",
    price:  "€149",
    extra:  "+ Plénitude €249",
    desc:   "Vous désignez librement qui reçoit quoi. Votre notaire détient une clé. Sans lui, personne n'ouvre votre coffre.",
    urgent: false,
    isMjpm: false,
  },
  {
    tier:     "Pour vous deux",
    name:     "À deux",
    price:    "€250",
    priceSub: "€250 pour vous deux · à vie",
    extra:    "+ Plénitude +€100 par coffre",
    desc:     "En union libre, votre partenaire n'hérite pas automatiquement. Deux coffres liés, un notaire.",
    urgent:   false,
    isMjpm:   false,
  },
  {
    tier:   "Tutelle · Curatelle · MPF",
    name:   "Protection",
    price:  "€220",
    extra:  "+ Plénitude €320",
    desc:   "Gérez les affaires d'un proche qui ne peut plus le faire seul, sereinement et en règle.",
    urgent: false,
    isMjpm: false,
  },
  {
    tier:   "Pour les professionnels",
    name:   "MJPM",
    price:  "Sur devis",
    extra:  "Tarif par pupille",
    desc:   "Gestion de patrimoine pour mandataires judiciaires. Tableau de bord multi-pupilles. Tarif par pupille.",
    urgent: false,
    isMjpm: true,
  },
] as const;

const HOW_IT_WORKS = [
  {
    n: "01",
    title: "Créez votre coffre",
    body: "15 minutes, entièrement en ligne. Nous vous guidons pas à pas : qui est concerné, quels documents, qui reçoit quoi. Votre notaire est sélectionné par proximité.",
    tag: "15 minutes",
    tagType: "sky" as const,
  },
  {
    n: "02",
    title: "Votre notaire ancre la transmission",
    body: "Votre notaire enregistre vos volontés au Fichier Central des Dispositions de Dernières Volontés (FCDDV) et conserve sa part de la clé dans l'étude. Sans lui, personne ne peut ouvrir votre coffre.",
    tag: "Acte notarié",
    tagType: "amber" as const,
  },
  {
    n: "03",
    title: "Vos proches reçoivent leur part",
    body: "À votre décès, votre notaire confirme. Chaque bénéficiaire reçoit uniquement le dossier qui lui est destiné.",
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
    title: "Chiffré sur votre appareil",
    sub:   "Chiffrement à trois clés — la vôtre, la nôtre, celle de votre notaire",
    body:  "Vos documents sont chiffrés dans votre navigateur. RestAssured ne peut pas lire votre contenu. Sans deux des trois clés, aucun accès.",
  },
  {
    title: "FCDDV — Fichier central",
    sub:   "Enregistrement notarial officiel",
    body:  "Votre testament est enregistré au Fichier Central des Dispositions de Dernières Volontés. Consulté à chaque succession.",
  },
  {
    title: "Si RestAssured disparaissait ?",
    sub:   "Arweave 200 ans · ancrage permanent et vérifiable",
    body:  "Arweave garantit 200 ans de stockage. Chaque modification est ancrée de façon permanente et vérifiable. Votre notaire détient sa clé dans l'étude.",
  },
] as const;

const FAQ = [
  {
    q: "Mon testament numérique a-t-il une valeur légale ?",
    a: "RestAssured outille votre notaire, il ne le remplace pas. Votre testament est enregistré au FCDDV par votre notaire partenaire, ce qui lui confère sa pleine valeur juridique.",
  },
  {
    q: "Est-ce que quelqu'un peut lire mes documents ?",
    a: "Non. Vos documents sont chiffrés dans votre navigateur avant toute transmission. La reconstruction nécessite la clé conservée par votre notaire dans l'étude. RestAssured ne peut pas lire votre contenu.",
  },
  {
    q: "Qu'est-ce que mes proches reçoivent exactement ?",
    a: "Chaque personne désignée reçoit uniquement le dossier qui lui est destiné. Votre notaire reçoit séparément le dossier complet avec le 2705-SD pré-rempli.",
  },
  {
    q: "Ai-je besoin d'un rendez-vous notaire ?",
    a: "Non. La formule Standard est entièrement en ligne. Plénitude (+€100, versé intégralement à votre notaire) ajoute un rendez-vous en étude et un binder physique certifié.",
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
              <FadeUp>
                <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-ra-amber">
                  Coffre-fort numérique · Ancré chez votre notaire
                </p>
              </FadeUp>

              {/* Animated headline — client component */}
              <HeroHeadline />

              <FadeUp delay={0.35}>
                <p
                  className="mb-6 text-base leading-relaxed sm:text-lg"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.75)" }}
                >
                  Vos proches reçoivent ce que vous leur avez destiné.
                  Votre notaire effectue les actes.{" "}
                  <strong style={{ color: "#e8d9b0" }}>Une fois.</strong>
                </p>
                <div className="flex flex-wrap gap-3">
                  <a
                    href="https://app.restassured.fr"
                    className="rounded bg-ra-amber px-5 py-2.5 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
                  >
                    Commencer mon coffre
                  </a>
                  <a
                    href="#comment-ca-marche"
                    className="rounded border px-5 py-2.5 text-sm font-semibold transition-[transform,colors] duration-100 hover:border-ra-ivory/40 hover:text-ra-ivory active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
                    style={{ color: "rgba(232,217,176,0.6)", borderColor: "rgba(232,217,176,0.2)" }}
                  >
                    Voir comment ça marche
                  </a>
                </div>
              </FadeUp>
            </div>

            {/* Geometric mark */}
            <div className="hidden lg:flex lg:justify-center">
              <svg viewBox="0 0 200 200" fill="none" className="w-64 opacity-80" aria-hidden="true">
                <polygon points="100,8 172,50 172,150 100,192 28,150 28,50"   stroke="rgba(196,160,80,0.12)" strokeWidth="1" fill="none"/>
                <polygon points="100,28 157,61 157,139 100,172 43,139 43,61"  stroke="rgba(196,160,80,0.2)"  strokeWidth="1" fill="none"/>
                <polygon points="100,48 142,72 142,128 100,152 58,128 58,72"  stroke="rgba(196,160,80,0.4)"  strokeWidth="1.2" fill="none"/>
                <polygon points="100,66 130,84 130,116 100,134 70,116 70,84"  stroke="rgba(196,160,80,0.65)" strokeWidth="1.5" fill="none"/>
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
      {/* TRUST STRIP — CSS marquee, no JS                                    */}
      {/* ------------------------------------------------------------------ */}
      <TrustStrip />

      {/* ------------------------------------------------------------------ */}
      {/* TRUST BAR — 3 items                                                  */}
      {/* ------------------------------------------------------------------ */}
      <section className="bg-ra-forest" style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}>
        <div className="mx-auto max-w-6xl">
          <div className="grid grid-cols-3 divide-x" style={{ borderColor: "rgba(196,160,80,0.15)" }}>
            {TRUST_SIGNALS.map(({ label, value, dim }) => (
              <div key={label} className="px-4 py-4 sm:px-8 sm:py-5" style={{ borderColor: "rgba(196,160,80,0.15)" }}>
                <p className="text-xs font-semibold uppercase tracking-widest text-ra-amber mb-0.5">{label}</p>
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
      {/* HOW IT WORKS — parchment, animated cards                             */}
      {/* ------------------------------------------------------------------ */}
      <section
        id="comment-ca-marche"
        className="bg-ra-parchment py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2
            className="text-3xl font-medium tracking-tight text-ra-forest sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Trois étapes. Une fois.
          </h2>
          <HowItWorksCards steps={HOW_IT_WORKS} />
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* TIMELINE — interactive post-mortem sequence (client component)       */}
      {/* ------------------------------------------------------------------ */}
      <TimelineSection />

      {/* ------------------------------------------------------------------ */}
      {/* VAULT CARDS — white, animated on scroll + hover                      */}
      {/* ------------------------------------------------------------------ */}
      <section
        className="bg-white py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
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
          <VaultCardsSection vaults={VAULT_TYPES} />
          <p className="mt-6 text-sm text-slate-500">
            Maintenance annuelle à partir de{" "}
            <span className="font-medium text-ra-forest">39 €/an</span>.{" "}
            Plénitude +€100 inclut un rendez-vous notaire en étude et un binder certifié physique.
          </p>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* COUPLE SECTION — forest green                                        */}
      {/* ------------------------------------------------------------------ */}
      <section
        className="bg-ra-forest py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-widest text-ra-amber/40">
                La transmission se prépare à plusieurs
              </p>
              <h2
                className="text-3xl font-medium text-ra-ivory sm:text-4xl"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                Faites ça{" "}
                <em style={{ fontStyle: "italic", color: "#c4a050" }}>ensemble.</em>
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-ra-ivory/60 max-w-md">
                Les deux coffres sont co-détenus dès le premier jour. Selon la loi française,
                la transmission ne s'ouvre qu'au deuxième décès — vos enfants sont protégés.
                Urgent si vous vivez en union libre avec un bien commun.
              </p>
              <a
                href="https://app.restassured.fr"
                className="mt-6 inline-block rounded bg-ra-amber px-5 py-2.5 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
              >
                Commencer ensemble
              </a>
            </div>
            {/* Mock vault card */}
            <div className="hidden lg:block">
              <div className="rounded p-5 max-w-xs" style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.25)" }}>
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-ra-forest" style={{ background: "#c4a050" }}>
                    SB
                  </div>
                  <div>
                    <p className="text-xs font-medium text-ra-ivory">Sophie et Bruno Bertin</p>
                    <p className="text-xs text-ra-ivory/50">Coffre À deux · Actif</p>
                  </div>
                </div>
                {[
                  { k: "Formule",       v: "À deux",     badge: null },
                  { k: "Notaire",       v: "Me Chabert", badge: null },
                  { k: "Bénéficiaires", v: "3 désignés", badge: null },
                  { k: "FCDDV",         v: "Enregistré", badge: "amber" as const },
                  { k: "Heartbeat",     v: "Ce mois",    badge: "sky" as const },
                ].map(({ k, v, badge }) => (
                  <div key={k} className="flex justify-between py-1.5 text-xs" style={{ borderBottom: "0.5px solid rgba(196,160,80,0.12)" }}>
                    <span className="text-ra-ivory/50">{k}</span>
                    {badge === "amber" ? (
                      <span className="rounded px-1.5 py-0.5 text-xs font-bold" style={{ background: "rgba(196,160,80,0.15)", color: "#c4a050", border: "0.5px solid rgba(196,160,80,0.35)" }}>{v}</span>
                    ) : badge === "sky" ? (
                      <span className="rounded px-1.5 py-0.5 text-xs font-bold text-white" style={{ background: "#0ea5e9" }}>{v}</span>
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
      {/* HEARTBEAT — interactive demo (client component)                      */}
      {/* ------------------------------------------------------------------ */}
      <HeartbeatSection />

      {/* ------------------------------------------------------------------ */}
      {/* SECURITY — forest green                                              */}
      {/* ------------------------------------------------------------------ */}
      <section
        className="bg-ra-forest py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-start">
            <div>
              <h2
                className="text-3xl font-medium text-ra-ivory sm:text-4xl"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                Même nous ne pouvons pas lire votre testament.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-ra-ivory/55 max-w-sm">
                Deux clés distinctes sont nécessaires pour ouvrir votre coffre.
                Votre notaire en détient une. RestAssured détient l'autre.
                Ni l'un ni l'autre ne peut agir seul.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              {SECURITY_POINTS.map(({ title, sub, body }) => (
                <div key={title} className="rounded-sm p-4 flex items-start gap-3" style={{ background: "#131f0d", border: "0.5px solid rgba(196,160,80,0.18)" }}>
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
      {/* FAQ — white, animated accordion (client component)                   */}
      {/* ------------------------------------------------------------------ */}
      <section
        className="bg-white py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <FaqAccordion items={FAQ} />
        </div>
      </section>
    </>
  );
}
