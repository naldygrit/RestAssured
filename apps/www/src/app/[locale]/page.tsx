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
    desc:   "Vos volontés, vos règles. Un notaire partenaire ancre la transmission dès le premier jour.",
    urgent: false,
    isMjpm: false,
  },
  {
    tier:     "Pour vous deux",
    name:     "À deux",
    tagline:  "Votre patrimoine, transmis ensemble.",
    price:    "€250",
    priceSub: "€250 pour vous deux · à vie",
    extra:    "+ Plénitude +€100 par coffre",
    desc:     "En union libre, votre partenaire n'hérite pas automatiquement. Deux coffres liés, un notaire.",
    urgent:   true,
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


const SECURITY_POINTS = [
  {
    title: "Chiffrement local.",
    sub:   "Chiffrement à trois clés · WebCrypto AES-GCM",
  },
  {
    title: "Clé notariale.",
    sub:   "FCDDV · Consulté à chaque succession",
  },
  {
    title: "Zéro accès.",
    sub:   "Arweave 200 ans · ancrage vérifiable",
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
                  Transmission incluse à vie.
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
                <p className="mt-5 text-xs" style={{ color: "rgba(232,217,176,0.32)", letterSpacing: "0.02em" }}>
                  Acte notarié · FCDDV&ensp;·&ensp;Chiffrement zéro accès&ensp;·&ensp;Paris&nbsp;&amp;&nbsp;Co&nbsp;2026&ensp;·&ensp;15&nbsp;minutes
                </p>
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
          <div className="mt-8">
            <p className="mb-4 text-xs text-slate-400">
              Maintenance annuelle à partir de <span className="font-medium">39 €/an</span>.
            </p>
            <div className="space-y-2">
              <div className="flex items-center gap-4 rounded-sm border px-5 py-3" style={{ borderColor: "rgba(196,160,80,0.2)", background: "#f9f6f0" }}>
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-semibold text-ra-forest">Plénitude</span>
                  <span className="ml-2 text-xs text-slate-500">Rendez-vous notaire · binder certifié physique</span>
                </div>
                <div className="flex-shrink-0 text-right">
                  <span className="text-sm font-bold text-ra-forest">+€100</span>
                  <span className="ml-1 text-xs text-slate-400">versé à votre notaire</span>
                </div>
              </div>
              <div className="flex items-start gap-4 rounded-sm border px-5 py-3" style={{ borderColor: "rgba(196,160,80,0.1)", background: "#fafaf9" }}>
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-medium text-ra-forest">MJPM · Mandataires judiciaires</span>
                  <p className="mt-0.5 text-xs text-slate-500">Transmission notariale à la clôture de la mesure. Là où Proxima s'arrête.</p>
                </div>
                <div className="flex-shrink-0 text-right">
                  <p className="text-sm font-bold text-ra-forest">€29 <span className="text-xs font-normal text-slate-400">/mesure/an</span></p>
                  <a href="/partenaires/mjpm" className="text-xs text-ra-amber hover:underline">En savoir plus →</a>
                </div>
              </div>
            </div>
          </div>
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
                Co-détenus dès le premier jour. La transmission ne s'ouvre qu'au deuxième décès.
              </p>
              <a
                href="https://app.restassured.fr"
                className="mt-6 inline-block rounded bg-ra-amber px-5 py-2.5 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
              >
                Commencer ensemble
              </a>
            </div>
            {/* Mock vault card — Mercury style: data floats on forest green with radial glow, no container box */}
            <div className="hidden lg:block relative">
              <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse 320px 240px at 40% 50%, rgba(196,160,80,0.07) 0%, transparent 68%)" }} aria-hidden="true" />
              <div className="relative max-w-xs p-5">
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
                Votre coffre vous survive.
              </h2>
              <p
                className="mt-2 text-lg font-medium"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "rgba(232,217,176,0.7)" }}
              >
                C'est notre engagement, pas une promesse.
              </p>
              <p className="mt-5 text-sm leading-relaxed text-ra-ivory/55 max-w-sm">
                Même nous ne pouvons pas lire votre testament.
                Deux clés. Votre notaire en détient une.
                Ni l'un ni l'autre ne peut agir seul.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              {SECURITY_POINTS.map(({ title, sub }) => (
                <div key={title} className="rounded-sm p-4 flex items-start gap-3" style={{ background: "#131f0d", border: "0.5px solid rgba(196,160,80,0.18)" }}>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-ra-ivory">{title}</p>
                    <p className="mt-0.5 text-xs text-ra-ivory/55">{sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* CONVERSION CLOSE — forest green strip above FAQ                      */}
      {/* ------------------------------------------------------------------ */}
      <section
        className="bg-ra-forest py-14 sm:py-16"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center">
          <p
            className="text-2xl font-medium text-ra-ivory sm:text-3xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Transmettez ce que vous avez construit.{" "}
            <span style={{ color: "#c4a050" }}>15 minutes. Une fois.</span>
          </p>
          <a
            href="https://app.restassured.fr"
            className="mt-6 inline-block rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
          >
            Commencer mon coffre
          </a>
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
