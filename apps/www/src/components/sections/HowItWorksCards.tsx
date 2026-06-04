"use client";

import { motion } from "motion/react";

interface Step {
  n: string;
  title: string;
  body: string;
  tag: string;
  tagType: "sky" | "amber";
}

export function HowItWorksCards({ steps }: { steps: readonly Step[] }) {
  return (
    <div className="mt-12 grid gap-px bg-ra-amber/20 sm:grid-cols-3">
      {steps.map(({ n, title, body, tag, tagType }, i) => (
        <motion.div
          key={n}
          className="bg-ra-parchment p-8 sm:p-10"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{
            type: "spring",
            stiffness: 60,
            damping: 20,
            delay: i * 0.2,
          }}
        >
          <p className="mb-3 text-xs font-bold uppercase tracking-widest text-ra-amber">{n}</p>
          <h3
            className="mb-2 text-base font-medium leading-snug text-ra-forest sm:text-lg"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {title}
          </h3>
          <p className="text-sm leading-relaxed text-slate-600">{body}</p>
          <motion.span
            className="mt-4 inline-block rounded px-2 py-0.5 text-xs font-semibold"
            style={
              tagType === "amber"
                ? { background: "rgba(196,160,80,0.12)", color: "#78350f", border: "0.5px solid rgba(196,160,80,0.3)" }
                : { background: "rgba(14,165,233,0.1)", color: "#0369a1", border: "0.5px solid rgba(14,165,233,0.25)" }
            }
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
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
