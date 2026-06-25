"use client";

/**
 * Public recommendation wizard — funnel entry from www CTAs.
 *
 * Short discovery sequence → an *emergent* vault recommendation the visitor can
 * change → hand off to /coffre/nouveau (Standard). The discovery answers drive
 * two things: the vault type, and which legal acts the creation wizard suggests
 * (property/blended passed as query flags). They do NOT drive Plénitude —
 * Plénitude is the notaire-led next step, surfaced after the documents stage.
 *
 * Public route, bilingual (FR/EN). Copy in messages/{locale}.json under
 * `commencer` / `vaults` / `common`. Figures mirror /coffres (179 / 299 / 349).
 */

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { LangToggle } from "@/components/LangToggle";

type VaultId = "solo" | "a_deux" | "proche";
type QId = "partner" | "marital" | "dependent" | "property" | "blended";

// Marital regime is asked only when "à deux": it gates the gift-between-spouses
// suggestion (married only) and sharpens the couple recommendation.
function buildSequence(a: Partial<Record<QId, string>>): QId[] {
  return ["partner", ...(a.partner === "partner" ? (["marital"] as QId[]) : []), "dependent", "property", "blended"];
}
const VAULT_IDS: VaultId[] = ["solo", "a_deux", "proche"];
const PRICES: Record<VaultId, number> = { solo: 179, a_deux: 299, proche: 349 };

const FOREST = "#0f1a0a";
const GOLD = "#c4a050";
const IVORY = "#e8d9b0";

const FADE = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.3, ease: [0.23, 1, 0.32, 1] as const },
};

// dependent → proche; else partnered → à deux; else solo.
function deriveVault(a: Partial<Record<QId, string>>): VaultId {
  if (a.dependent === "yes") return "proche";
  if (a.partner === "partner") return "a_deux";
  return "solo";
}

function ChoiceCard({ title, body, onClick }: { title: string; body?: string; onClick: () => void }) {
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
        <span className="text-lg opacity-0 transition-opacity group-hover:opacity-100" style={{ color: GOLD }} aria-hidden="true">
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
  const t = useTranslations("commencer");
  const tv = useTranslations("vaults");
  const tc = useTranslations("common");

  const [phase, setPhase] = useState<"questions" | "result">("questions");
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Partial<Record<QId, string>>>({});
  const [chosenVault, setChosenVault] = useState<VaultId | null>(null);

  const recommended = deriveVault(answers);
  const vault = chosenVault ?? recommended;
  const isProche = vault === "proche";
  const sequence = buildSequence(answers);
  const qId = sequence[qIndex];

  function answer(value: string) {
    const next = { ...answers, [qId]: value };
    // Leaving "à deux" drops a stale marital answer so it can't leak downstream.
    if (qId === "partner" && value !== "partner") delete next.marital;
    setAnswers(next);
    const nextSeq = buildSequence(next);
    if (qIndex < nextSeq.length - 1) {
      setQIndex(qIndex + 1);
    } else {
      setChosenVault(null);
      setPhase("result");
    }
  }

  function startCreation() {
    const q = new URLSearchParams({ type: vault });
    if (answers.property === "yes") q.set("property", "1");
    if (answers.blended === "yes") q.set("blended", "1");
    if (answers.partner === "partner" && answers.marital === "married") q.set("married", "1");
    router.push(`/coffre/nouveau?${q.toString()}`);
  }

  // Options vary by question: partner is alone/à deux, marital has three regimes,
  // the rest are yes/no.
  const options =
    qId === "partner"
      ? [
          { value: "alone", label: t("q.partner.optAlone") },
          { value: "partner", label: t("q.partner.optPartner") },
        ]
      : qId === "marital"
        ? [
            { value: "married", label: t("q.marital.optMarried") },
            { value: "pacs", label: t("q.marital.optPacs") },
            { value: "union_libre", label: t("q.marital.optUnion") },
          ]
        : [
            { value: "yes", label: t("q.yes") },
            { value: "no", label: t("q.no") },
          ];

  return (
    <main className="flex min-h-screen flex-col" style={{ background: FOREST }}>
      <header className="flex w-full items-center justify-between px-6 py-4" style={{ borderBottom: "0.5px solid rgba(196,160,80,0.2)" }}>
        <a
          href="https://restassured.fr"
          translate="no"
          suppressHydrationWarning
          className="notranslate text-base font-semibold tracking-wide"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: IVORY, letterSpacing: "0.04em" }}
        >
          Rest<span style={{ color: GOLD }}>Assured</span>
        </a>
        <LangToggle tone="dark" />
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-xl">
          {/* Progress eyebrow */}
          <p className="mb-6 text-center text-[0.62rem] uppercase tracking-[0.18em]" style={{ color: "rgba(196,160,80,0.6)" }}>
            {phase === "questions" ? t("understandingSituation") : t("recommendedEyebrow")}
          </p>

          <AnimatePresence mode="wait">
            {/* ── Discovery questions ── */}
            {phase === "questions" && (
              <motion.div key={`q-${qIndex}`} {...FADE}>
                <div className="mb-6 flex items-center justify-between">
                  <span className="text-[0.62rem] tracking-widest" style={{ color: "rgba(232,217,176,0.4)" }}>
                    {qIndex + 1} / {sequence.length}
                  </span>
                  <div className="flex gap-1.5" aria-hidden="true">
                    {sequence.map((id, i) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          if (answers[id] !== undefined || i <= qIndex) setQIndex(i);
                        }}
                        className="h-1.5 w-1.5 rounded-full transition-colors"
                        style={{
                          background:
                            answers[id] !== undefined ? GOLD : i === qIndex ? "rgba(196,160,80,0.6)" : "rgba(196,160,80,0.2)",
                        }}
                      />
                    ))}
                  </div>
                </div>

                <h1 className="text-2xl font-medium sm:text-3xl" style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: IVORY }}>
                  {t(`q.${qId}.title`)}
                </h1>
                <p className="mb-8 mt-2 text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.55)" }}>
                  {t(`q.${qId}.sub`)}
                </p>

                <div className="space-y-3">
                  {options.map((o) => (
                    <ChoiceCard key={o.value} title={o.label} onClick={() => answer(o.value)} />
                  ))}
                </div>

                <div className="mt-6 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setQIndex((i) => Math.max(0, i - 1))}
                    disabled={qIndex === 0}
                    className="text-xs transition-opacity hover:opacity-80 disabled:opacity-30"
                    style={{ color: "rgba(232,217,176,0.4)" }}
                  >
                    {tc("back")}
                  </button>
                  <span className="text-[0.62rem]" style={{ color: "rgba(232,217,176,0.3)" }}>
                    {t("notSaved")}
                  </span>
                </div>
              </motion.div>
            )}

            {/* ── Emergent recommendation (changeable) ── */}
            {phase === "result" && (
              <motion.div key="result" {...FADE}>
                <h2 className="text-center text-2xl font-medium" style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: IVORY }}>
                  {t("confirmTitle")}
                </h2>
                <p className="mb-6 mt-2 text-center text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.55)" }}>
                  {t("confirmSub")}
                </p>

                {/* Selectable vault cards — recommended one badged */}
                <div className="space-y-2.5">
                  {VAULT_IDS.map((id) => {
                    const selected = vault === id;
                    const isRec = recommended === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setChosenVault(id)}
                        aria-pressed={selected}
                        className="flex w-full items-center justify-between gap-3 rounded-lg px-5 py-4 text-left transition-[transform,border-color] duration-150 active:scale-[0.99]"
                        style={{
                          background: selected ? "rgba(196,160,80,0.12)" : "rgba(232,217,176,0.03)",
                          border: selected ? "1px solid rgba(196,160,80,0.5)" : "0.5px solid rgba(196,160,80,0.2)",
                        }}
                      >
                        <span className="flex items-center gap-2.5">
                          <span className="text-base font-medium" style={{ color: IVORY }}>
                            {tv(`${id}.name`)}
                          </span>
                          {isRec && (
                            <span
                              className="rounded-sm px-1.5 py-0.5 text-[0.55rem] font-semibold uppercase tracking-[0.12em]"
                              style={{ background: "rgba(196,160,80,0.22)", color: GOLD }}
                            >
                              {t("recommendedBadge")}
                            </span>
                          )}
                        </span>
                        <span className="text-sm font-semibold" style={{ color: selected ? GOLD : "rgba(232,217,176,0.6)" }}>
                          {t("priceLine", { price: PRICES[id] })}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Why — answer-derived for the selected vault */}
                <div className="mt-5 rounded-md px-4 py-3" style={{ background: "rgba(196,160,80,0.06)" }}>
                  <p className="mb-1 text-[0.58rem] font-semibold uppercase tracking-[0.18em]" style={{ color: "rgba(196,160,80,0.75)" }}>
                    {t("whyLabel")}
                  </p>
                  <p
                    className="text-[0.84rem] italic leading-relaxed"
                    style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.72)" }}
                  >
                    {tv(`${vault}.why`)}
                  </p>
                  {answers.property === "yes" && (
                    <p className="mt-1.5 text-[0.78rem] leading-relaxed" style={{ color: "rgba(232,217,176,0.55)" }}>
                      {t("whyProperty")}
                    </p>
                  )}
                  {answers.blended === "yes" && (
                    <p className="mt-1.5 text-[0.78rem] leading-relaxed" style={{ color: "rgba(232,217,176,0.55)" }}>
                      {t("whyBlended")}
                    </p>
                  )}
                  {vault === "a_deux" && answers.marital === "union_libre" && (
                    <p className="mt-1.5 text-[0.78rem] leading-relaxed" style={{ color: "rgba(232,217,176,0.55)" }}>
                      {t("whyUnion")}
                    </p>
                  )}
                  {vault === "a_deux" && answers.marital === "pacs" && (
                    <p className="mt-1.5 text-[0.78rem] leading-relaxed" style={{ color: "rgba(232,217,176,0.55)" }}>
                      {t("whyPacs")}
                    </p>
                  )}
                </div>

                {/* Next step — notaire completes the dossier */}
                <div className="mt-4 rounded-md px-4 py-3" style={{ background: "rgba(196,160,80,0.06)" }}>
                  <p className="mb-1 text-[0.58rem] font-semibold uppercase tracking-[0.18em]" style={{ color: "rgba(196,160,80,0.75)" }}>
                    {t("nextStepLabel")}
                  </p>
                  <p className="text-[0.82rem] leading-relaxed" style={{ color: "rgba(232,217,176,0.7)" }}>
                    {isProche ? t("nextStepProche") : t("nextStepStandard")}
                  </p>
                </div>

                {/* Total */}
                <div className="mt-5 flex items-center justify-between border-t pt-4 text-base font-semibold" style={{ borderColor: "rgba(196,160,80,0.2)", color: IVORY }}>
                  <span>{t("totalLabel")}</span>
                  <span>{t("priceLine", { price: PRICES[vault] })}</span>
                </div>

                <button
                  type="button"
                  onClick={startCreation}
                  className="mt-5 w-full rounded py-3.5 text-sm font-bold tracking-wide transition-[transform,opacity] hover:opacity-90 active:scale-[0.98]"
                  style={{ background: GOLD, color: FOREST }}
                >
                  {t("createCta", { name: tv(`${vault}.name`) })}
                </button>
                <p className="mt-3 text-center text-[0.7rem]" style={{ color: "rgba(232,217,176,0.4)" }}>
                  {t("noCommitNote")}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPhase("questions");
                    setQIndex(0);
                  }}
                  className="mt-3 w-full text-center text-xs transition-opacity hover:opacity-80"
                  style={{ color: "rgba(232,217,176,0.4)" }}
                >
                  {t("editAnswers")}
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <p className="mt-10 text-center text-xs" style={{ color: "rgba(232,217,176,0.35)" }}>
            {tc("alreadyHaveVault")}{" "}
            <Link href="/connexion" className="underline transition-opacity hover:opacity-80" style={{ color: "rgba(232,217,176,0.6)" }}>
              {tc("signIn")}
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
