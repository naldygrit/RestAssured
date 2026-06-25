"use client";

/**
 * Public recommendation wizard — the funnel entry point for www CTAs
 * (restassured.fr "Préparer ma transmission" → app.restassured.fr/commencer).
 *
 * One question → recommended vault → hand off to the existing authed creation
 * form at /coffre/nouveau?type=… (Standard). Plénitude is the notaire-led next
 * step (bilan patrimonial + notaire-only acts), surfaced after the client has
 * organised their documents — not sold in this recommendation flow.
 *
 * Public route: no auth gate. Bilingual (FR/EN) via next-intl; copy lives in
 * messages/{locale}.json under the `commencer` / `vaults` / `common` namespaces.
 */

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { LangToggle } from "@/components/LangToggle";

type VaultId = "solo" | "a_deux" | "proche";

const PRICES: Record<VaultId, number> = { solo: 179, a_deux: 299, proche: 349 };

const FOREST = "#0f1a0a";
const GOLD = "#c4a050";
const IVORY = "#e8d9b0";

const FADE = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.32, ease: [0.23, 1, 0.32, 1] as const },
};

function Stepper({ step, labels }: { step: number; labels: string[] }) {
  return (
    <div className="mb-8 flex items-center justify-center gap-2">
      {labels.map((label, i) => {
        const active = i === step;
        const done = i < step;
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

function ChoiceCard({
  title,
  body,
  onClick,
}: {
  title: string;
  body: string;
  onClick: () => void;
}) {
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
      <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.55)" }}>
        {body}
      </p>
    </button>
  );
}

export default function CommencerPage() {
  const router = useRouter();
  const t = useTranslations("commencer");
  const tv = useTranslations("vaults");
  const tc = useTranslations("common");
  const [step, setStep] = useState(0); // 0 situation · 1 result
  const [vault, setVault] = useState<VaultId | null>(null);

  const v = vault
    ? {
        name: tv(`${vault}.name`),
        price: PRICES[vault],
        blurb: tv(`${vault}.blurb`),
        why: tv(`${vault}.why`),
        features: tv.raw(`${vault}.features`) as string[],
      }
    : null;
  const isProche = vault === "proche";

  function chooseSituation(id: VaultId) {
    setVault(id);
    setStep(1);
  }

  function startCreation() {
    if (!vault) return;
    router.push(`/coffre/nouveau?type=${vault}`);
  }

  return (
    <main className="flex min-h-screen flex-col" style={{ background: FOREST }}>
      <header
        className="flex w-full items-center justify-between px-6 py-4"
        style={{ borderBottom: "0.5px solid rgba(196,160,80,0.2)" }}
      >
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
          <Stepper step={step} labels={[t("stepSituation"), t("stepVault")]} />

          <AnimatePresence mode="wait">
            {/* Step 0 — situation */}
            {step === 0 && (
              <motion.div key="situation" {...FADE}>
                <h1
                  className="text-center text-2xl font-medium sm:text-3xl"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: IVORY }}
                >
                  {t("title")}
                </h1>
                <p className="mb-8 mt-2 text-center text-sm" style={{ color: "rgba(232,217,176,0.55)" }}>
                  {t("subtitle")}
                </p>
                <p className="mb-4 text-sm font-medium" style={{ color: GOLD }}>
                  {t("situationQuestion")}
                </p>
                <div className="space-y-3">
                  <ChoiceCard
                    title={t("situationSolo")}
                    body={t("situationSoloBody")}
                    onClick={() => chooseSituation("solo")}
                  />
                  <ChoiceCard
                    title={t("situationDeux")}
                    body={t("situationDeuxBody")}
                    onClick={() => chooseSituation("a_deux")}
                  />
                  <ChoiceCard
                    title={t("situationProche")}
                    body={t("situationProcheBody")}
                    onClick={() => chooseSituation("proche")}
                  />
                </div>
              </motion.div>
            )}

            {/* Step 1 — recommendation */}
            {step === 1 && v && vault && (
              <motion.div key="result" {...FADE}>
                <p className="mb-2 text-center text-[0.62rem] font-semibold uppercase tracking-[0.18em]" style={{ color: GOLD }}>
                  {t("recommendedEyebrow")}
                </p>
                <div
                  className="rounded-xl p-6"
                  style={{ background: "rgba(232,217,176,0.04)", border: "0.5px solid rgba(196,160,80,0.3)" }}
                >
                  <h2
                    className="text-2xl font-medium"
                    style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: IVORY }}
                  >
                    {t("vaultHeading", { name: v.name })}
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
                      {t("whyLabel")}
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

                  {/* Vault price — the acts and Plénitude are settled later, with the notaire */}
                  <div className="mt-6 flex items-center justify-between border-t pt-4 text-base font-semibold" style={{ borderColor: "rgba(196,160,80,0.2)", color: IVORY }}>
                    <span>{t("vaultHeading", { name: v.name })}</span>
                    <span>{t("priceLine", { price: v.price })}</span>
                  </div>

                  {/* Next step — the notaire completes the dossier */}
                  <div className="mt-4 rounded-md px-4 py-3" style={{ background: "rgba(196,160,80,0.06)" }}>
                    <p className="mb-1 text-[0.58rem] font-semibold uppercase tracking-[0.18em]" style={{ color: "rgba(196,160,80,0.75)" }}>
                      {t("nextStepLabel")}
                    </p>
                    <p className="text-[0.82rem] leading-relaxed" style={{ color: "rgba(232,217,176,0.7)" }}>
                      {isProche ? t("nextStepProche") : t("nextStepStandard")}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={startCreation}
                  className="mt-5 w-full rounded py-3.5 text-sm font-bold tracking-wide transition-[transform,opacity] hover:opacity-90 active:scale-[0.98]"
                  style={{ background: GOLD, color: FOREST }}
                >
                  {t("createCta", { name: v.name })}
                </button>
                <p className="mt-3 text-center text-[0.7rem]" style={{ color: "rgba(232,217,176,0.4)" }}>
                  {t("noCommitNote")}
                </p>
                <button
                  type="button"
                  onClick={() => setStep(0)}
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
