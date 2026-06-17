"use client";
import { motion, useReducedMotion } from "motion/react";

interface HeroHeadlineProps {
  line1: string;
  name: string;
  line3: string;
}

export function HeroHeadline({ line1, name, line3 }: HeroHeadlineProps) {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return (
      <h1
        className="mb-4 text-4xl font-medium leading-none sm:text-5xl lg:text-6xl"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif", lineHeight: "1.12" }}
      >
        <span style={{ color: "#e8d9b0" }}>{line1}</span><br />
        <span style={{ color: "#c4a050", fontStyle: "italic" }}>{name}</span><br />
        <span style={{ color: "#e8d9b0" }}>{line3}</span>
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
    >
      <span style={{ color: "#e8d9b0" }}>{line1}</span><br />
      <span style={{ color: "#c4a050", fontStyle: "italic" }}>{name}</span><br />
      <span style={{ color: "#e8d9b0" }}>{line3}</span>
    </motion.h1>
  );
}
