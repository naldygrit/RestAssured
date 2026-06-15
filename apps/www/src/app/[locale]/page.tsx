import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { HeroHeadline }      from "@/components/sections/HeroHeadline";
import { HowItWorksCards }   from "@/components/sections/HowItWorksCards";
import { TimelineSection }   from "@/components/sections/TimelineSection";
import { VaultCardsSection } from "@/components/sections/VaultCardsSection";
import { HeartbeatSection }  from "@/components/sections/HeartbeatSection";
import { FaqAccordion }      from "@/components/sections/FaqAccordion";
import { FadeUp }            from "@/components/motion/FadeUp";
export const metadata: Metadata = {
  title: "RestAssured | Coffre-fort testamentaire intelligent",
  description:
    "Protégez ce que vous avez construit. Créez votre coffre-fort testamentaire en ligne, ancré dans le notariat français.",
};
const VAULT_TYPES = [
  {
    tier:        "Individuel(s)",
    name:        "solo",
    hideName:    true,
    cta: "Préparer ma transmission",
    pricePrefix: "à partir de",
    price:       "€149",
    extra:       "",
    addOns:      [
      "+ Plénitude €100 · versé à votre notaire",
      "+ Veille Testamentaire €49/an · inventaire vivant",
      "+ Concierge €199 · clôture administrative, sans rien demander à vos proches",
    ],
    desc:        "Vos volontés, vos règles. Un notaire partenaire ancre la transmission dès le premier jour.",
    urgent:      false,
    isMjpm:      false,
  },
  {
    tier:     "Pour les professionnels",
    name:     "MJPM",
    price:    "€25",
    priceSub: "/ mois · accès mandataire",
    extra:    "+ €2,50 par pupille / mois · Veille Testamentaire incluse",
    desc:     "Un coffre par majeur protégé. Tableau de bord multi-dossiers, Veille Testamentaire et transmission notariale orchestrée à la clôture.",
    urgent:   false,
    isMjpm:   true,
  },
] as const;
const HOW_IT_WORKS = [
  {
    n: "01",
    title: "Créez votre coffre-fort",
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
      {/* 1. Hero */}
      <section className="bg-ra-forest text-ra-ivory min-h-[100dvh] flex flex-col justify-center">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 w-full">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <FadeUp>
                <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-ra-amber">
                  Coffre-fort numérique · Transmission à vie
                </p>
              </FadeUp>
              <HeroHeadline />
              <FadeUp delay={0.35}>
                <p
                  className="mb-6 text-lg leading-relaxed sm:text-xl"
                  style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.75)" }}
                >
                  Votre notaire le garantit. À vie.
                </p>
                <div className="flex flex-wrap gap-3">
                  <a href="https://app.restassured.fr"
                    className="rounded bg-ra-amber px-5 py-2.5 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
                  >
                    Préparer ma transmission
                  </a>
                  <a href="/coffres"
                    className="rounded border px-5 py-2.5 text-sm font-semibold transition-[transform,colors] duration-100 hover:border-ra-ivory/40 hover:text-ra-ivory active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
                    style={{ color: "rgba(232,217,176,0.6)", borderColor: "rgba(232,217,176,0.35)" }}
                  >
                    Voir les coffres →
                  </a>
                </div>
                <p className="mt-5 text-xs" style={{ color: "rgba(232,217,176,0.5)", letterSpacing: "0.02em" }}>
                  Acte notarié · FCDDV&ensp;·&ensp;Chiffrement zéro accès&ensp;·&ensp;Paris&nbsp;&amp;&nbsp;Co&nbsp;2026&ensp;·&ensp;15&nbsp;minutes
                </p>
              </FadeUp>
            </div>
            <div className="hidden lg:flex lg:items-center lg:justify-center">
              <svg viewBox="0 0 400 400" fill="none" className="w-full" aria-hidden="true">
                <polygon className="ra-ring ra-ring-1" points="200.0,25.0 351.6,112.5 351.6,287.5 200.0,375.0 48.4,287.5 48.4,112.5"  stroke="rgba(196,160,80,1)" strokeWidth="1"   fill="none"/>
                <polygon className="ra-ring ra-ring-2" points="200.0,60.0 321.2,130.0 321.2,270.0 200.0,340.0 78.8,270.0 78.8,130.0" stroke="rgba(196,160,80,1)" strokeWidth="1"   fill="none"/>
                <polygon className="ra-ring ra-ring-3" points="200.0,95.0 290.9,147.5 290.9,252.5 200.0,305.0 109.1,252.5 109.1,147.5" stroke="rgba(196,160,80,1)" strokeWidth="1.2" fill="none"/>
                <polygon className="ra-ring ra-ring-4" points="200.0,130.0 260.6,165.0 260.6,235.0 200.0,270.0 139.4,235.0 139.4,165.0" stroke="rgba(196,160,80,1)" strokeWidth="1.5" fill="none"/>
                <circle cx="200" cy="200" r="28" stroke="rgba(196,160,80,0.8)" strokeWidth="1.5" fill="none"/>
                <circle cx="200" cy="200" r="17" fill="rgba(196,160,80,0.1)" stroke="rgba(196,160,80,0.4)" strokeWidth="1"/>
                <circle cx="200" cy="200" r="6"  fill="#c4a050"/>
                <circle className="ra-dot ra-dot-1" cx="200.0" cy="25.0" r="4"/>
                <circle className="ra-dot ra-dot-2" cx="351.6" cy="112.5" r="4"/>
                <circle className="ra-dot ra-dot-3" cx="351.6" cy="287.5" r="4"/>
                <circle className="ra-dot ra-dot-4" cx="200.0" cy="375.0" r="4"/>
                <circle className="ra-dot ra-dot-5" cx="48.4" cy="287.5" r="4"/>
                <circle className="ra-dot ra-dot-6" cx="48.4" cy="112.5" r="4"/>
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* 2. How It Works */}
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

      {/* 3. Couple split */}
      <section
        className="overflow-hidden grid grid-cols-1 lg:grid-cols-2"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}
      >
        <div
          className="flex flex-col justify-center px-8 py-16 sm:px-12 sm:py-20"
          style={{ background: "#0f1a0a" }}
        >
          <p className="mb-3 text-xs font-bold uppercase tracking-widest" style={{ color: "rgba(196,160,80,0.55)", letterSpacing: "0.08em" }}>
            Pour vous deux
          </p>
          <h2
            className="text-4xl font-semibold tracking-tight text-ra-ivory sm:text-5xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif", lineHeight: "1.1" }}
          >
            Et votre conjoint(e)&nbsp;?
          </h2>
          <p className="mt-4 max-w-sm text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.5)" }}>
            Un coffre À deux, c&apos;est deux co-titulaires qui configurent ensemble.
            Votre partenaire n&apos;hérite pas automatiquement, quelle que soit votre union.
          </p>
          <a href="https://app.restassured.fr"
            className="mt-8 rounded bg-ra-ivory px-5 py-3 text-sm font-bold text-ra-forest tracking-tight transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
            style={{ width: "fit-content" }}
          >
            Inviter mon conjoint(e)
          </a>
        </div>
        <div
          className="relative flex min-h-96 items-center justify-center lg:min-h-0 overflow-hidden"
          style={{ background: "var(--ra-parchment)" }}
        >
          <img
            src="/images/couple-notaire.jpg"
            alt="Un couple signe leur coffre-fort testamentaire chez le notaire"
            className="absolute inset-0 w-full h-full object-cover"
            style={{ objectPosition: "center 70%", opacity: 0.65 }}
          />
          <div className="relative z-10 w-52 p-5 rounded-sm mt-8" style={{ background: "var(--ra-forest)", border: "0.5px solid rgba(196,160,80,0.2)" }}>
            <div className="mb-3.5 flex items-center gap-2.5">
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-ra-forest" style={{ background: "#c4a050" }}>
                SB
              </div>
              <div>
                <p className="text-xs font-semibold text-ra-ivory">Sophie &amp; Bruno Bertin</p>
                <p className="text-xs" style={{ color: "rgba(232,217,176,0.4)" }}>coffre À deux · Actif</p>
              </div>
            </div>
            <div className="mb-2 h-px" style={{ background: "rgba(196,160,80,0.15)" }} />
            {([
              { k: "Formule",       v: "À deux",     status: false },
              { k: "Notaire",       v: "Me Chabert", status: false },
              { k: "Bénéficiaires", v: "3 désignés", status: false },
              { k: "FCDDV",         v: "Enregistré", status: true  },
            ] as const).map(({ k, v, status }, i, arr) => (
              <div
                key={k}
                className="flex items-center justify-between py-1.5 text-xs"
                style={{ borderBottom: i < arr.length - 1 ? "0.5px solid rgba(196,160,80,0.1)" : "none" }}
              >
                <span style={{ color: "rgba(232,217,176,0.35)" }}>{k}</span>
                {status
                  ? <span className="rounded px-1.5 py-0.5 text-[10px] font-bold" style={{ background: "rgba(196,160,80,0.15)", color: "#c4a050", letterSpacing: "0.3px" }}>{v}</span>
                  : <span className="font-semibold text-ra-ivory">{v}</span>
                }
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Timeline */}
      <TimelineSection />

      {/* 5. Heartbeat */}
      <HeartbeatSection />

      {/* 6. Security */}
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

      {/* 7. Pricing */}
      <section
        className="bg-white py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-500">
            Tarifs
          </p>
          <h2
            className="text-3xl font-medium tracking-tight text-ra-forest sm:text-4xl"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            Achat unique. Transmission incluse à vie.
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            À deux ou Protection ?{" "}
            <a href="/coffres" className="font-medium text-ra-forest hover:underline">Voir tous les coffres →</a>
          </p>
          <VaultCardsSection vaults={VAULT_TYPES} cols={2} />
        </div>
      </section>

      {/* 8. FAQ: parchment for warm contrast after white pricing */}
      <section
        className="bg-ra-parchment py-20 sm:py-28"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <FaqAccordion items={FAQ} />
        </div>
      </section>

      {/* 9. Conversion close */}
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
          <a href="https://app.restassured.fr"
            className="mt-6 inline-block rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
          >
            Préparer ma transmission
          </a>
        </div>
      </section>
    </>
  );
}
