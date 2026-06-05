"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";

const STEPS = [
  {
    label: "Décès",
    title: "Jour J",
    desc: "Votre notaire partenaire est automatiquement notifié. Vos proches n'ont rien à faire.",
  },
  {
    label: "Notaire confirme",
    title: "Le notaire confirme le décès",
    desc: "Il télécharge l'acte de décès et confirme le déclenchement. Seul acte humain requis.",
  },
  {
    label: "Clé reconstituée",
    title: "La clé est reconstituée",
    desc: "Shard B (RestAssured) et Shard C (notaire) reconstruisent la clé maîtresse. Vos documents se déchiffrent automatiquement.",
  },
  {
    label: "Proches notifiés",
    title: "Vos proches sont notifiés",
    desc: "Chaque bénéficiaire reçoit un lien sécurisé unique. Vérification d'identité, puis accès à son dossier uniquement.",
  },
  {
    label: "Accès graduel",
    title: "Accès graduel selon les droits",
    desc: "Votre notaire reçoit le 2705-SD pré-rempli. Si Concierge souscrit, les lettres de clôture sont envoyées automatiquement.",
  },
] as const;

export function TimelineSection() {
  const [active, setActive] = useState(0);
  const reducedMotion = useReducedMotion();

  return (
    <section
      className="bg-ra-forest py-20 sm:py-28"
      style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2
          className="text-2xl font-medium text-ra-ivory sm:text-3xl"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
        >
          Cliquez sur chaque moment.
        </h2>

        {/* Dots + connecting line */}
        <div className="relative mt-8">
          {/* Animated SVG line */}
          <svg
            className="absolute top-[18px] left-0 w-full"
            height="2"
            style={{ pointerEvents: "none" }}
            aria-hidden="true"
          >
            <motion.line
              x1="5%"
              y1="1"
              x2="95%"
              y2="1"
              stroke="rgba(196,160,80,0.3)"
              strokeWidth="0.5"
              initial={reducedMotion ? false : { pathLength: 0 }}
              whileInView={reducedMotion ? undefined : { pathLength: 1 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
            />
          </svg>

          <div className="relative flex justify-between">
            {STEPS.map(({ label }, i) => (
              <motion.button
                key={label}
                onClick={() => setActive(i)}
                className="flex flex-col items-center gap-1.5 px-1 sm:px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest rounded"
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ delay: i * 0.15, type: "spring", stiffness: 60, damping: 18 }}
              >
                <motion.span
                  className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold"
                  initial={reducedMotion ? false : { scale: 0 }}
                  whileInView={reducedMotion ? undefined : { scale: 1 }}
                  viewport={{ once: true, margin: "-50px" }}
                  transition={{ delay: i * 0.15 + 0.1, type: "spring", stiffness: 200, damping: 18 }}
                  style={
                    active === i
                      ? { background: i === 1 ? "#c4a050" : "#0ea5e9", color: "#fff", border: "none" }
                      : { background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)", color: "rgba(196,160,80,0.6)" }
                  }
                >
                  {i === 0 ? "J" : i + 1}
                </motion.span>
                <span
                  className="text-center text-xs leading-tight"
                  style={{ color: active === i ? "#e8d9b0" : "rgba(232,217,176,0.4)" }}
                >
                  {label}
                </span>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Detail card */}
        <motion.div
          key={active}
          className="mt-6 rounded-sm p-5 sm:p-6"
          style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.2)" }}
          initial={reducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 80, damping: 18 }}
        >
          <p
            className="mb-2 text-sm font-medium text-ra-ivory sm:text-base"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {STEPS[active].title}
          </p>
          <p className="text-xs leading-relaxed sm:text-sm" style={{ color: "rgba(232,217,176,0.65)" }}>
            {STEPS[active].desc}
          </p>
        </motion.div>
      </div>
    </section>
  );
}
