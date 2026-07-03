"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "motion/react";

type Step = { label: string; title: string; desc: string };

export function TimelineSection() {
  const t = useTranslations("timeline");
  const steps = t.raw("steps") as Step[];
  const [active, setActive] = useState(0);
  const reducedMotion = useReducedMotion();

  // Roving tab keyboard nav (automatic activation): ←/→ wrap, Home/End to ends.
  // NOTE: same shape as FaqAccordion + AudienceSection — extract a shared
  // useRovingFocus hook (with optional onActivate) once past the visible-defect steps.
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);
  function onTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    const n = steps.length;
    let next: number;
    switch (e.key) {
      case "ArrowRight": next = (active + 1) % n; break;
      case "ArrowLeft":  next = (active - 1 + n) % n; break;
      case "Home":       next = 0; break;
      case "End":        next = n - 1; break;
      default: return;
    }
    e.preventDefault();
    setActive(next);
    tabsRef.current[next]?.focus();
  }

  return (
    <section
      className="bg-ra-forest py-20 sm:py-28"
      style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2
          className="text-section-sm font-medium text-ra-ivory"
          style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
        >
          {t("heading")}
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed sm:text-base" style={{ color: "rgba(232,217,176,0.65)" }}>
          {t("sub")}
        </p>
        <p className="mt-1 text-xs" style={{ color: "rgba(232,217,176,0.4)" }}>
          {t("hint")}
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
          <div role="tablist" aria-label={t("heading")} className="relative flex justify-between">
            {steps.map(({ label }, i) => (
              <motion.button
                key={i}
                ref={(el) => {
                  tabsRef.current[i] = el;
                }}
                role="tab"
                id={`tl-tab-${i}`}
                aria-controls={`tl-panel-${i}`}
                aria-selected={active === i}
                tabIndex={active === i ? 0 : -1}
                onClick={() => setActive(i)}
                onKeyDown={onTabKeyDown}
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
          role="tabpanel"
          id={`tl-panel-${active}`}
          aria-labelledby={`tl-tab-${active}`}
          tabIndex={0}
          className="mt-6 rounded-sm p-5 sm:p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ra-forest"
          style={{ background: "#1a2410", border: "0.5px solid rgba(196,160,80,0.2)" }}
          initial={reducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 80, damping: 18 }}
        >
          <p
            className="mb-2 text-sm font-medium text-ra-ivory sm:text-base"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {steps[active].title}
          </p>
          <p className="text-xs leading-relaxed sm:text-sm" style={{ color: "rgba(232,217,176,0.65)" }}>
            {steps[active].desc}
          </p>
        </motion.div>
      </div>
    </section>
  );
}
