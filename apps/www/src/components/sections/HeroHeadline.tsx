"use client";
import { motion, useReducedMotion } from "motion/react";

interface Props {
  line1: string;
  name: string;
  line3: string;
}

export function HeroHeadline({ line1, name, line3 }: Props) {
  const reducedMotion = useReducedMotion();

  const className = "mb-4 text-display font-medium leading-none text-balance break-words";
  const style = { fontFamily: "var(--font-playfair), Georgia, serif", lineHeight: "1.12" };

  // line1 on the first line(s); gold accent word (the benefit) on its own line below.
  const content = (
    <>
      <span style={{ color: "#e8d9b0" }}>{line1}</span>
      <br />
      <span style={{ color: "#c4a050", fontStyle: "italic" }}>{name}</span>
      {line3 && (
        <>
          <br />
          <span style={{ color: "#e8d9b0" }}>{line3}</span>
        </>
      )}
    </>
  );

  if (reducedMotion) {
    return (
      <h1 className={className} style={style}>
        {content}
      </h1>
    );
  }

  return (
    <motion.h1
      className={className}
      style={style}
      initial={{ opacity: 0, y: 24, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ type: "spring", stiffness: 55, damping: 18, delay: 0.1 }}
    >
      {content}
    </motion.h1>
  );
}
