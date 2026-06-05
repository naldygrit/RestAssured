"use client";

import { motion, useReducedMotion } from "motion/react";

interface Step {
  n: string;
  title: string;
  body: string;
  tag: string;
  tagType: "sky" | "amber";
}

export function HowItWorksCards({ steps }: { steps: readonly Step[] }) {
  const reducedMotion = useReducedMotion();

  return (
    <div className="mt-12 grid gap-px sm:grid-cols-3" style={{ background: "rgba(196,160,80,0.12)" }}>
      {steps.map(({ n, title, body, tag, tagType }, i) => (
        <motion.div
          key={n}
          className="relative bg-ra-parchment p-8 sm:p-10"
          initial={reducedMotion ? false : { opacity: 0, y: 30 }}
          whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{
            type: "spring",
            stiffness: 60,
            damping: 20,
            delay: i * 0.2,
          }}
        >
          {/* number-details: decorative mono marker, aria-hidden */}
          <span
            className="absolute top-6 right-6 font-mono text-xs"
            style={{ color: "rgba(196,160,80,0.28)", letterSpacing: "0.08em" }}
            aria-hidden="true"
          >
            {n}
          </span>

          {/* Step indicator: smaller, amber dot instead of bold number */}
          <div className="mb-4 flex items-center gap-2">
            <span
              className="h-1.5 w-1.5 rounded-full flex-shrink-0"
              style={{ background: "#c4a050" }}
              aria-hidden="true"
            />
            <span
              className="font-mono text-[10px] uppercase tracking-[0.12em]"
              style={{ color: "rgba(196,160,80,0.55)" }}
            >
              Étape {i + 1}
            </span>
          </div>

          <h3
            className="mb-3 text-base font-medium leading-snug text-ra-forest sm:text-lg"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {title}
          </h3>
          <p className="text-sm leading-relaxed text-slate-600">{body}</p>

          <motion.span
            className="mt-5 inline-block rounded px-2 py-0.5 text-xs font-semibold"
            style={
              tagType === "amber"
                ? { background: "rgba(196,160,80,0.1)", color: "#78350f", border: "0.5px solid rgba(196,160,80,0.28)" }
                : { background: "rgba(14,165,233,0.08)", color: "#0369a1", border: "0.5px solid rgba(14,165,233,0.2)" }
            }
            initial={reducedMotion ? false : { opacity: 0 }}
            whileInView={reducedMotion ? undefined : { opacity: 1 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ delay: i * 0.2 + 0.15 }}
          >
            {tag}
          </motion.span>
        </motion.div>
      ))}
    </div>
  );
}
