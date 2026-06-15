import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { FadeUp } from "@/components/motion/FadeUp";
import { VaultCardsSection } from "@/components/sections/VaultCardsSection";

export const metadata: Metadata = {
  title: "RestAssured — Choisissez votre coffre-fort",
  description:
    "Solo, À deux, Protection — trois formules ancrées dans le notariat français. Chiffrement local, transmission certifiée, à vie.",
};

const COFFRES = [
  {
    tier:        "Pour vous seul(e)",
    name:        "Solo",
    pricePrefix: "à partir de",
    price:       "€149",
    extra:       "+ Plénitude €249",
    desc:        "Vos volontés, vos règles. Un notaire partenaire ancre la transmission dès le premier jour.",
    urgent:      false,
    isMjpm:      false,
  },
  {
    tier:     "Pour vous deux",
    name:     "À deux",
    tagline:  "Votre patrimoine, transmis ensemble.",
    price:    "€250",
    priceSub: "pour vous deux · à vie",
    extra:    "+ Plénitude +€100 par coffre",
    desc:     "Votre partenaire n'hérite pas automatiquement — quelle que soit la forme de votre union. Deux coffres distincts, enregistrés au FCDDV, liés par le même notaire.",
    urgent:   true,
    isMjpm:   false,
  },
  {
    tier:   "Tutelle · Curatelle · MPF",
    name:   "Protection",
    price:  "€220",
    extra:  "+ Plénitude €320",
    desc:   "Gérez les affaires d'un proche qui ne peut plus le faire seul, sereinement et en règle. Tutelle, curatelle, mandat de protection future — chaque régime est configuré selon ses règles à la création.",
    urgent: false,
    isMjpm: false,
  },
] as const;

export default async function CoffresPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      {/* Hero */}
      <section className="bg-ra-forest text-ra-ivory">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <FadeUp>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-ra-amber">
              Coffres-forts RestAssured
            </p>
          </FadeUp>
          <FadeUp delay={0.08}>
            <h1
              className="text-4xl font-medium tracking-tight text-ra-ivory sm:text-5xl"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              Trois formules.{" "}
              <span style={{ color: "#c4a050" }}>Un notaire. À vie.</span>
            </h1>
          </FadeUp>
          <FadeUp delay={0.16}>
            <p
              className="mt-5 max-w-xl text-base leading-relaxed"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.7)" }}
            >
              Chaque coffre est ancré dans le notariat français dès la création.
              Votre notaire conserve sa clé. La transmission s'exécute sans démarche supplémentaire.
            </p>
          </FadeUp>
        </div>
      </section>

      {/* Coffres */}
      <section
        className="bg-white py-16 sm:py-24"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <VaultCardsSection vaults={COFFRES} cols={3} />

          {/* Add-on section */}
          <div className="mt-10 space-y-2">
            <div
              className="flex items-start gap-4 rounded-sm border px-5 py-3"
              style={{ borderColor: "rgba(196,160,80,0.2)", background: "#f9f6f0" }}
            >
              <div className="flex-1 min-w-0">
                <span className="text-sm font-semibold text-ra-forest">Plénitude</span>
                <p className="mt-0.5 text-xs text-slate-500">
                  Votre notaire vous reçoit en étude, examine votre dossier et génère votre clé de
                  sécurité en présentiel. Vous repartez avec un binder certifié imprimé. La preuve
                  physique que votre transmission est en ordre.
                </p>
              </div>
              <div className="flex-shrink-0 text-right">
                <span className="text-sm font-bold text-ra-forest">+€100</span>
                <p className="mt-0.5 text-xs text-slate-400">versé à votre notaire</p>
              </div>
            </div>
            <div
              className="flex items-start gap-4 rounded-sm border px-5 py-3"
              style={{ borderColor: "rgba(196,160,80,0.15)", background: "#fafaf9" }}
            >
              <div className="flex-1 min-w-0">
                <span className="text-sm font-semibold text-ra-forest">Veille Testamentaire</span>
                <p className="mt-0.5 text-xs text-slate-500">
                  Votre coffre reste à jour automatiquement. Vérification mensuelle, alertes si un
                  bénéficiaire devient injoignable, synchronisation bancaire via open banking. Votre
                  notaire est prévenu si vous ne répondez plus.
                </p>
              </div>
              <div className="flex-shrink-0 text-right">
                <span className="text-sm font-bold text-ra-forest">
                  €49 <span className="text-xs font-normal text-slate-400">/an</span>
                </span>
              </div>
            </div>
            <div
              className="flex items-start gap-4 rounded-sm border px-5 py-3"
              style={{ borderColor: "rgba(196,160,80,0.1)", background: "#f9f6f0" }}
            >
              <div className="flex-1 min-w-0">
                <span className="text-sm font-semibold text-ra-forest">Concierge</span>
                <p className="mt-0.5 text-xs text-slate-500">
                  À votre décès, vos abonnements et contrats sont résiliés sans que vos proches
                  n&apos;aient à intervenir. Lettres recommandées envoyées via La Poste, accusés de
                  réception suivis jusqu&apos;à clôture complète.
                </p>
              </div>
              <div className="flex-shrink-0 text-right">
                <span className="text-sm font-bold text-ra-forest">€99</span>
                <p className="mt-0.5 text-xs text-slate-400">prépayé à la création</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* À deux legal note */}
      <section
        className="bg-ra-parchment py-12 sm:py-16"
        style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
              Note juridique · Coffre À deux
            </p>
            <p className="text-sm leading-relaxed text-slate-600">
              L'article 968 du Code civil interdit les testaments conjonctifs : chaque testament doit être un acte unilatéral séparé, signé par une seule personne.
              Le coffre À deux crée deux coffres distincts, chacun portant l'acte de volonté de l'un des partenaires.
              Les deux coffres sont liés au même notaire et à la même règle de transmission, mais ils ne forment pas un instrument commun.
              Cette structure s'applique identiquement aux couples mariés, pacsés, et en union libre.
            </p>
          </div>
        </div>
      </section>

      {/* CTA strip */}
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
            Préparer ma transmission
          </a>
        </div>
      </section>
    </>
  );
}
