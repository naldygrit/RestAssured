"use client";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
const STEPS = [
  {
    label: "Coffre créé",
    title: "Vous créez votre coffre-fort",
    desc:  "15 minutes, entièrement en ligne. Votre notaire partenaire est sélectionné par proximité. Vos volontés sont structurées, vos bénéficiaires désignés.",
  },
  {
    label: "Notaire ancre",
    title: "Votre notaire ancre la transmission",
    desc:  "Votre notaire enregistre vos volontés au FCDDV et conserve sa part de la clé dans l'étude. Sans lui, personne ne peut ouvrir votre coffre.",
  },
  {
    label: "Coffre vivant",
    title: "Votre coffre-fort reste à jour",
    desc:  "Veille Testamentaire maintient l'inventaire vivant. Vérification mensuelle en 30 secondes. Vos proches héritent de la réalité d'aujourd'hui, pas d'une photo d'il y a deux ans.",
  },
  {
    label: "Le moment venu",
    title: "Le moment venu, votre notaire est notifié",
    desc:  "Automatiquement, sans démarche de vos proches. Votre notaire télécharge l'acte de décès et confirme le déclenchement. Seul acte humain requis.",
  },
  {
    label: "Clé reconstituée",
    title: "La clé est reconstituée",
    desc:  "RestAssured et votre notaire partenaire reconstituent ensemble l'accès au coffre. Vos documents se déchiffrent automatiquement.",
  },
  {
    label: "Proches reçoivent",
    title: "Vos proches reçoivent leur part",
    desc:  "Chaque bénéficiaire reçoit un lien sécurisé unique. Vérification d'identité, puis accès à son dossier uniquement. Votre notaire reçoit le 2705-SD pré-rempli. Si Concierge souscrit, les lettres de clôture sont envoyées automatiquement.",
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
          De la création à la transmission.
        </h2>
        <p className="mt-1 text-sm" style={{ color: "rgba(232,217,176,0.4)" }}>
          Cliquez sur chaque étape.
        </p>
        <div className="relative mt-8">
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
                className="flex flex-col items-center gap-1.5 px-1 sm:px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest rounded"
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ delay: i * 0.12, type: "spring", stiffness: 60, damping: 18 }}
              >
                <motion.span
                  className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold"
                  initial={reducedMotion ? false : { scale: 0 }}
                  whileInView={reducedMotion ? undefined : { scale: 1 }}
                  viewport={{ once: true, margin: "-50px" }}
                  transition={{ delay: i * 0.12 + 0.1, type: "spring", stiffness: 200, damping: 18 }}
                  style={
                    active === i
                      ? { background: i === 3 ? "#0ea5e9" : "#c4a050", color: "#fff", border: "none" }
                      : { background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.3)", color: "rgba(196,160,80,0.6)" }
                  }
                >
                  {String(i + 1).padStart(2, "0")}
                </motion.span>
                <span
                  className="text-center text-[10px] leading-tight max-w-[52px]"
                  style={{ color: active === i ? "#e8d9b0" : "rgba(232,217,176,0.35)" }}
                >
                  {label}
                </span>
              </motion.button>
            ))}
          </div>
        </div>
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
