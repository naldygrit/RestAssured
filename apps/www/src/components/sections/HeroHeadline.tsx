"use client";
import { motion, useReducedMotion } from "motion/react";

export function HeroHeadline() {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return (
      <h1
        className="mb-4 text-4xl font-medium leading-none sm:text-5xl lg:text-6xl"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif", lineHeight: "1.12" }}
        suppressHydrationWarning
      >
        <span style={{ color: "#e8d9b0" }}>Transmettez à</span><br />
        <span style={{ color: "#c4a050", fontStyle: "italic" }}>Loulou.</span><br />
        <span style={{ color: "#e8d9b0" }}>Il est temps.</span>
      </h1>
    );
  }

  return (
    <motion.h1
      className="mb-4 text-4xl font-medium leading-none sm:text-5xl lg:text-6xl"
      style={{ fontFamily: "var(--font-playfair), Georgia, serif", lineHeight: "1.12" }}
      initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ type: "spring", stiffness: 55, damping: 18, delay: 0.1 }}
      suppressHydrationWarning
    >
      <span style={{ color: "#e8d9b0" }}>Transmettez à</span><br />
      <span style={{ color: "#c4a050", fontStyle: "italic" }}>Loulou.</span><br />
      <span style={{ color: "#e8d9b0" }}>Il est temps.</span>
    </motion.h1>
  );
}
