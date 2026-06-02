"use client";

import { motion } from "motion/react";

const LINES = [
  { text: "Protégez",               style: { color: "#e8d9b0" },  duration: 0.55 },
  { text: "Julien.",                 style: { color: "#c4a050", fontStyle: "italic" as const }, duration: 0.7 },
  { text: "Une fois pour toujours.", style: { color: "#e8d9b0" },  duration: 0.55 },
];

export function HeroHeadline() {
  return (
    <h1
      className="mb-4 text-4xl font-medium leading-none sm:text-5xl lg:text-6xl"
      style={{ fontFamily: "var(--font-playfair), Georgia, serif", lineHeight: "1.08" }}
    >
      {LINES.map(({ text, style, duration }, i) => (
        <motion.span
          key={text}
          className="block"
          style={style}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            type: "spring",
            stiffness: 60,
            damping: 20,
            delay: i * 0.1,
            duration,
          }}
        >
          {text}
        </motion.span>
      ))}
    </h1>
  );
}
