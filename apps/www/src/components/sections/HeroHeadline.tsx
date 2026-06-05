"use client";

import { motion, useReducedMotion } from "motion/react";

const LINES = [
  { text: "Protégez",               style: { color: "#e8d9b0" } },
  { text: "Julien.",                 style: { color: "#c4a050", fontStyle: "italic" as const } },
  { text: "Une fois pour toujours.", style: { color: "#e8d9b0" } },
];

export function HeroHeadline() {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return (
      <h1
        className="mb-4 text-4xl font-medium leading-none sm:text-5xl lg:text-6xl"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif", lineHeight: "1.08" }}
      >
        {LINES.map(({ text, style }) => (
          <span key={text} className="block" style={style}>{text}</span>
        ))}
      </h1>
    );
  }

  // fade-blur-reveal: word-by-word blur emergence (fade-blur-reveal skill)
  // Words split per line, aria-label on the h1 for screen readers.
  return (
    <h1
      className="mb-4 text-4xl font-medium leading-none sm:text-5xl lg:text-6xl"
      style={{ fontFamily: "var(--font-playfair), Georgia, serif", lineHeight: "1.08" }}
      aria-label={LINES.map(l => l.text).join(" ")}
    >
      {LINES.map(({ text, style }, lineIdx) => {
        const words = text.split(" ");
        return (
          <span key={text} className="block" style={style} aria-hidden="true">
            {words.map((word, wordIdx) => (
              <span
                key={wordIdx}
                className="inline-block"
                style={{ marginRight: wordIdx < words.length - 1 ? "0.25em" : 0, overflow: "hidden" }}
              >
                <motion.span
                  className="inline-block"
                  initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{
                    type: "spring",
                    stiffness: 55,
                    damping: 18,
                    delay: lineIdx * 0.18 + wordIdx * 0.07,
                  }}
                >
                  {word}
                </motion.span>
              </span>
            ))}
          </span>
        );
      })}
    </h1>
  );
}
