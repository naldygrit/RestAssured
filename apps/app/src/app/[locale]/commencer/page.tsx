"use client";

/**
 * Public recommendation wizard — the funnel entry point for www CTAs
 * (restassured.fr "Préparer ma transmission" → app.restassured.fr/commencer).
 *
 * Flow: situation → a few discovery questions (solo / à deux only) → a reasoned
 * recommendation that pre-selects Plénitude when the answers warrant it, then
 * hands off to the authed creation form at /coffre/nouveau?type=…[&plenitude=1].
 *
 * Public route: no auth gate. Figures mirror /coffres (Solo €179, À deux €299,
 * Proche €349; Plénitude +€100 reversed to the notaire, included on Proche).
 * No payment is taken here — this only recommends and prefills.
 */

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";

type VaultId = "solo" | "a_deux" | "proche";
type YesNo = "yes" | "no";

const PLENITUDE_PRICE = 100;

const VAULTS: Record<
  VaultId,
  { name: string; price: number; plenitudeIncluded?: boolean; blurb: string; why: string; features: string[] }
> = {
  solo: {
    name: "Solo",
    price: 179,
    blurb: "Vos volontés, vos règles. Un notaire partenaire ancre la transmission dès le premier jour.",
    why: "Vous préparez pour vous-même. Le coffre Solo vous laisse la main sur vos volontés et vos bénéficiaires, sans dépendre de personne, avec un notaire qui ancre la transmission dès le départ.",
    features: [
      "Chiffrement zéro accès",
      "Testament et documents légaux sécurisés",
      "Bénéficiaires multiples, dossiers séparés",
      "Notaire référent inclus",
    ],
  },
  a_deux: {
    name: "À deux",
    price: 299,
    blurb: "Deux coffres distincts, un notaire commun. Votre partenaire n'hérite pas automatiquement.",
    why: "Vous préparez à deux. En France, votre partenaire n'hérite pas automatiquement, quelle que soit votre union. Deux coffres liés par un même notaire protègent celui qui reste.",
    features: [
      "Deux coffres distincts, un notaire commun",
      "Protection du conjoint survivant",
      "Accès croisé selon vos volontés",
      "Déclaration de succession pré-remplie",
    ],
  },
  proche: {
    name: "Proche protégé",
    price: 349,
    plenitudeIncluded: true,
    blurb: "Votre notaire évalue la situation de votre proche et recommande le cadre juridique adapté.",
    why: "Vous protégez un proche. Sa situation appelle un cadre juridique précis, que votre notaire évalue avec vous. C'est pourquoi le rendez-vous d'accompagnement est inclus.",
    features: [
      "Cadre adapté : habilitation, mandat de protection, tutelle ou curatelle",
      "Accès délégué selon votre autorité légale",
      "Rendez-vous notaire inclus (obligatoire)",
      "Historique complet des accès",
    ],
  },
};

// Discovery questions (solo / à deux only). They don't change the vault — they
// calibrate whether we recommend Plénitude. `flag` is the answer that signals a
// more delicate succession. Each carries the reason we'd cite in the result.
type DiscoveryId = "property" | "blended" | "will";
const DISCOVERY: { id: DiscoveryId; question: string; sub: string; flag: YesNo; reason: string }[] = [
  {
    id: "property",
    question: "Êtes-vous propriétaire d'un bien immobilier ?",
    sub: "Un bien immobilier est souvent l'actif le plus important d'une succession ; il mérite une attention particulière.",
    flag: "yes",
    reason: "vous êtes propriétaire d'un bien immobilier",
  },
  {
    id: "blended",
    question: "Avez-vous des enfants d'une union précédente ?",
    sub: "Les familles recomposées ont des situations successorales plus délicates à anticiper.",
    flag: "yes",
    reason: "vous préparez au sein d'une famille recomposée",
  },
  {
    id: "will",
    question: "Avez-vous déjà rédigé un testament ?",
    sub: "Sans testament, un bilan en étude met vos volontés en ordre dès maintenant.",
    flag: "no",
    reason: "vous n'avez pas encore rédigé de testament",
  },
];

const RESULT_STEP = DISCOVERY.length + 1; // situation(0) → discovery(1..3) → result(4)

const FOREST = "#0f1a0a";
const GOLD = "#c4a050";
const IVORY = "#e8d9b0";

const FADE = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.32, ease: [0.23, 1, 0.32, 1] as const },
};

// Reasons (in their own words) to recommend Plénitude, derived from the answers.
function plenitudeReasons(answers: Partial<Record<DiscoveryId, YesNo>>): string[] {
  return DISCOVERY.filter((d) => answers[d.id] === d.flag).map((d) => d.reason);
}

function joinFr(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} et ${items[items.length - 1]}`;
}

function Stepper({ index, labels }: { index: number; labels: string[] }) {
  return (
    <div className="mb-8 flex items-center justify-center gap-2">
      {labels.map((label, i) => {
        const active = i === index;
        const done = i < index;
        return (
          <div key={label} className="flex items-center gap-2">
            <span
              className="text-[0.62rem] uppercase tracking-[0.15em] transition-colors"
              style={{ color: active ? GOLD : done ? "rgba(232,217,176,0.7)" : "rgba(232,217,176,0.3)" }}
            >
              {label}
            </span>
            {i < labels.length - 1 && (
              <span className="h-px w-5" style={{ background: "rgba(196,160,80,0.3)" }} aria-hidden="true" />
            )}
          </div>
        );
      })}
    </div>
  );
}

function ChoiceCard({ title, body, onClick }: { title: string; body: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full rounded-lg p-5 text-left transition-[transform,border-color] duration-150 hover:-translate-y-px active:scale-[0.99]"
      style={{ background: "rgba(232,217,176,0.04)", border: "0.5px solid rgba(196,160,80,0.25)" }}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-base font-medium" style={{ color: IVORY }}>
          {title}
        </span>
        <span
          className="text-lg opacity-0 transition-opacity group-hover:opacity-100"
          style={{ color: GOLD }}
          aria-hidden="true"
        >
          →
        </span>
      </div>
      {body && (
        <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.55)" }}>
          {body}
        </p>
      )}
    </button>
  );
}

export default function CommencerPage() {
  const router = useRouter();
  const [step, setStep] = useState(0); // 0 situation · 1..3 discovery · 4 result
  const [vault, setVault] = useState<VaultId | null>(null);
  const [answers, setAnswers] = useState<Partial<Record<DiscoveryId, YesNo>>>({});
  const [plenitude, setPlenitude] = useState(false);

  const v = vault ? VAULTS[vault] : null;
  const isProche = vault === "proche";
  const hasDiscovery = vault !== null && !isProche;
  const effectivePlenitude = isProche || plenitude;
  const total = v ? v.price + (plenitude && !isProche ? PLENITUDE_PRICE : 0) : 0;

  const reasons = plenitudeReasons(answers);
  const recommended = hasDiscovery && reasons.length > 0;

  function chooseSituation(id: VaultId) {
    setVault(id);
    setAnswers({});
    setPlenitude(false);
    setStep(id === "proche" ? RESULT_STEP : 1);
  }

  function answerDiscovery(value: YesNo) {
    const idx = step - 1; // current discovery index
    const next = { ...answers, [DISCOVERY[idx].id]: value };
    setAnswers(next);
    if (idx < DISCOVERY.length - 1) {
      setStep(step + 1);
    } else {
      // Entering the result — seed Plénitude from the recommendation.
      setPlenitude(plenitudeReasons(next).length > 0);
      setStep(RESULT_STEP);
    }
  }

  function startCreation() {
    if (!vault) return;
    const q = new URLSearchParams({ type: vault });
    if (effectivePlenitude) q.set("plenitude", "1");
    router.push(`/coffre/nouveau?${q.toString()}`);
  }

  const stepperLabels = hasDiscovery
    ? ["Votre situation", "Votre profil", "Votre coffre"]
    : ["Votre situation", "Votre coffre"];
  const stepperIndex =
    step === 0 ? 0 : step === RESULT_STEP ? (hasDiscovery ? 2 : 1) : 1;

  return (
    <main className="flex min-h-screen flex-col" style={{ background: FOREST }}>
      <header className="w-full px-6 py-4" style={{ borderBottom: "0.5px solid rgba(196,160,80,0.2)" }}>
        <a
          href="https://restassured.fr"
          translate="no"
          suppressHydrationWarning
          className="notranslate text-base font-semibold tracking-wide"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: IVORY, letterSpacing: "0.04em" }}
        >
          Rest<span style={{ color: GOLD }}>Assured</span>
        </a>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-xl">
          <Stepper index={stepperIndex} labels={stepperLabels} />

          <AnimatePresence mode="wait">
            {/* Step 0 — situation */}
            {step === 0 && (
              <motion.div key="situation" {...FADE}>
                <h1
                  className="text-center text-2xl font-medium sm:text-3xl"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: IVORY }}
                >
                  Préparons votre transmission
                </h1>
                <p className="mb-8 mt-2 text-center text-sm" style={{ color: "rgba(232,217,176,0.55)" }}>
                  Quelques questions, et nous vous recommandons le coffre adapté à votre situation.
                </p>
                <p className="mb-4 text-sm font-medium" style={{ color: GOLD }}>
                  Pour qui préparez-vous cette transmission ?
                </p>
                <div className="space-y-3">
                  <ChoiceCard
                    title="Pour moi"
                    body="Mes volontés, mes bénéficiaires. Un parcours en ligne, ancré chez un notaire."
                    onClick={() => chooseSituation("solo")}
                  />
                  <ChoiceCard
                    title="Pour nous deux"
                    body="En couple : deux coffres distincts, liés par un même notaire."
                    onClick={() => chooseSituation("a_deux")}
                  />
                  <ChoiceCard
                    title="Pour un proche que je protège"
                    body="Tutelle, curatelle, habilitation ou mandat de protection future."
                    onClick={() => chooseSituation("proche")}
                  />
                </div>
              </motion.div>
            )}

            {/* Steps 1..N — discovery (solo / à deux) */}
            {step >= 1 && step < RESULT_STEP && hasDiscovery && (
              <motion.div key={`discovery-${step}`} {...FADE}>
                <div className="mb-6 flex items-center justify-between">
                  <span className="text-[0.62rem] tracking-widest" style={{ color: "rgba(232,217,176,0.4)" }}>
                    {step} / {DISCOVERY.length}
                  </span>
                  <div className="flex gap-1.5" aria-hidden="true">
                    {DISCOVERY.map((d, i) => (
                      <span
                        key={d.id}
                        className="h-1.5 w-1.5 rounded-full transition-colors"
                        style={{
                          background:
                            answers[d.id] !== undefined
                              ? GOLD
                              : i === step - 1
                                ? "rgba(196,160,80,0.6)"
                                : "rgba(196,160,80,0.2)",
                        }}
                      />
                    ))}
                  </div>
                </div>
                <h2
                  className="text-2xl font-medium"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: IVORY }}
                >
                  {DISCOVERY[step - 1].question}
                </h2>
                <p className="mb-8 mt-2 text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.55)" }}>
                  {DISCOVERY[step - 1].sub}
                </p>
                <div className="space-y-3">
                  <ChoiceCard title="Oui" body="" onClick={() => answerDiscovery("yes")} />
                  <ChoiceCard title="Non" body="" onClick={() => answerDiscovery("no")} />
                </div>
                <button
                  type="button"
                  onClick={() => setStep(step - 1)}
                  className="mt-6 w-full text-center text-xs transition-opacity hover:opacity-80"
                  style={{ color: "rgba(232,217,176,0.4)" }}
                >
                  ← Revenir
                </button>
              </motion.div>
            )}

            {/* Result */}
            {step === RESULT_STEP && v && vault && (
              <motion.div key="result" {...FADE}>
                <p className="mb-2 text-center text-[0.62rem] font-semibold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
                  Votre coffre recommandé
                </p>
                <div
                  className="rounded-xl p-6"
                  style={{ background: "rgba(232,217,176,0.04)", border: "0.5px solid rgba(196,160,80,0.3)" }}
                >
                  <h2
                    className="text-2xl font-medium"
                    style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: IVORY }}
                  >
                    Coffre {v.name}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.6)" }}>
                    {v.blurb}
                  </p>

                  {/* Why this vault — ties the recommendation back to the situation they chose */}
                  <div className="mt-4 rounded-md px-4 py-3" style={{ background: "rgba(196,160,80,0.06)" }}>
                    <p
                      className="mb-1 text-[0.58rem] font-semibold uppercase tracking-[0.18em]"
                      style={{ color: "rgba(196,160,80,0.75)" }}
                    >
                      Pourquoi ce coffre
                    </p>
                    <p
                      className="text-[0.84rem] italic leading-relaxed"
                      style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.72)" }}
                    >
                      {v.why}
                    </p>
                  </div>

                  <ul className="mt-5 space-y-2">
                    {v.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-[0.82rem]" style={{ color: "rgba(232,217,176,0.75)" }}>
                        <span style={{ color: GOLD }} aria-hidden="true">
                          ✦
                        </span>
                        {f}
                      </li>
                    ))}
                  </ul>

                  {/* Plénitude — included on Proche; a reasoned, toggleable recommendation otherwise */}
                  {isProche ? (
                    <div className="mt-6 rounded-md px-4 py-3" style={{ background: "rgba(196,160,80,0.08)" }}>
                      <p className="text-[0.82rem]" style={{ color: "rgba(232,217,176,0.78)" }}>
                        <span style={{ color: GOLD }}>Accompagnement Plénitude inclus.</span> Votre notaire vous reçoit
                        en étude : c'est obligatoire pour la protection d'un proche.
                      </p>
                    </div>
                  ) : (
                    <PlenitudeToggle
                      on={plenitude}
                      recommended={recommended}
                      reasonSentence={
                        recommended
                          ? `Parce que ${joinFr(reasons)}, nous vous recommandons un bilan en étude qui met votre transmission à l'abri.`
                          : "Un bilan patrimonial en étude et la preuve physique que votre transmission est en ordre. La totalité du supplément est reversée à votre notaire."
                      }
                      onToggle={() => setPlenitude((p) => !p)}
                    />
                  )}

                  {/* Price breakdown */}
                  <div className="mt-6 space-y-1.5 border-t pt-4" style={{ borderColor: "rgba(196,160,80,0.2)" }}>
                    <div className="flex items-center justify-between text-sm" style={{ color: "rgba(232,217,176,0.6)" }}>
                      <span>Coffre {v.name}</span>
                      <span>{v.price} €</span>
                    </div>
                    {!isProche && plenitude && (
                      <div className="flex items-center justify-between text-sm" style={{ color: "rgba(232,217,176,0.6)" }}>
                        <span>Accompagnement Plénitude</span>
                        <span>+{PLENITUDE_PRICE} €</span>
                      </div>
                    )}
                    {isProche && (
                      <div className="flex items-center justify-between text-sm" style={{ color: "rgba(232,217,176,0.6)" }}>
                        <span>Accompagnement Plénitude</span>
                        <span style={{ color: GOLD }}>inclus</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-1.5 text-base font-semibold" style={{ color: IVORY }}>
                      <span>Total</span>
                      <span>{total} € · à vie</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={startCreation}
                  className="mt-5 w-full rounded py-3.5 text-sm font-bold tracking-wide transition-[transform,opacity] hover:opacity-90 active:scale-[0.98]"
                  style={{ background: GOLD, color: FOREST }}
                >
                  Créer mon coffre {v.name} →
                </button>
                <p className="mt-3 text-center text-[0.7rem]" style={{ color: "rgba(232,217,176,0.4)" }}>
                  Cette étape ne vous engage à rien. Vous configurez votre coffre, puis réglez l&apos;achat unique à sa création.
                </p>
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  className="mt-3 w-full text-center text-xs transition-opacity hover:opacity-80"
                  style={{ color: "rgba(232,217,176,0.4)" }}
                >
                  ← Modifier mes réponses
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <p className="mt-10 text-center text-xs" style={{ color: "rgba(232,217,176,0.35)" }}>
            Vous avez déjà un coffre ?{" "}
            <Link href="/connexion" className="underline transition-opacity hover:opacity-80" style={{ color: "rgba(232,217,176,0.6)" }}>
              Se connecter
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

function PlenitudeToggle({
  on,
  recommended,
  reasonSentence,
  onToggle,
}: {
  on: boolean;
  recommended: boolean;
  reasonSentence: string;
  onToggle: () => void;
}) {
  return (
    <div
      className="mt-6 rounded-md p-4 transition-colors"
      style={{
        background: on ? "rgba(196,160,80,0.12)" : "rgba(232,217,176,0.04)",
        border: on ? "0.5px solid rgba(196,160,80,0.4)" : "0.5px solid rgba(196,160,80,0.2)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-sm font-semibold" style={{ color: IVORY }}>
              Accompagnement Plénitude
            </span>
            <span className="text-sm font-bold" style={{ color: GOLD }}>
              +{PLENITUDE_PRICE} €
            </span>
            {recommended && (
              <span
                className="rounded-sm px-1.5 py-0.5 text-[0.55rem] font-semibold uppercase tracking-[0.12em]"
                style={{ background: "rgba(196,160,80,0.22)", color: GOLD }}
              >
                Recommandé
              </span>
            )}
          </div>
          <p className="mt-1.5 text-[0.8rem] leading-relaxed" style={{ color: "rgba(232,217,176,0.62)" }}>
            {reasonSentence}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Inclure l'accompagnement Plénitude"
          onClick={onToggle}
          className="relative mt-0.5 h-6 w-11 flex-shrink-0 rounded-full transition-[background-color] duration-200 active:scale-95"
          style={{ background: on ? GOLD : "rgba(196,160,80,0.3)" }}
        >
          <span
            className="absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200"
            style={{ transform: on ? "translateX(22px)" : "translateX(4px)" }}
          />
        </button>
      </div>
    </div>
  );
}
