"use client";

import { motion, useReducedMotion } from "motion/react";
import { HeartbeatIcon, EnvelopeIcon, CheckIcon } from "@phosphor-icons/react";

interface ProtectionAddOn {
  key: "maintenance" | "concierge";
  name: string;
  price: string;
  priceUnit: string;
  timing: string;
  tagline: string;
  features: readonly string[];
}

const ICONS = {
  maintenance: HeartbeatIcon,
  concierge: EnvelopeIcon,
} as const;

export function AddOnCards({
  addons,
  title,
  reassure,
  heartbeatLabel,
}: {
  addons: readonly ProtectionAddOn[];
  title: string;
  reassure: string;
  heartbeatLabel: string;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <div className="mt-12">
      <h2
        className="mb-2 text-section-sm font-medium text-ra-forest"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
      >
        {title}
      </h2>
      <p className="mb-6 max-w-xl text-sm leading-relaxed text-slate-500">
        {reassure}
      </p>

      <div className="grid max-w-3xl grid-cols-1 gap-5 sm:grid-cols-2">
        {addons.map((a, i) => {
          const Icon = ICONS[a.key];
          return (
            <motion.div
              key={a.key}
              className="flex flex-col rounded-xl border border-ra-amber/20 p-6 shadow-sm transition-colors hover:border-ra-amber/40"
              style={{ background: "#faf8f1" }}
              initial={reducedMotion ? false : { opacity: 0, y: 24 }}
              whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ type: "spring", stiffness: 60, damping: 20, delay: i * 0.08 }}
            >
              <div className="mb-5 flex items-start justify-between">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-sm"
                  style={{ background: "rgba(27,67,50,0.07)" }}
                >
                  <Icon size={20} weight="light" color="#1b4332" aria-hidden="true" />
                </div>
                <span className="text-sm font-bold text-ra-forest">
                  {a.price}{" "}
                  <span className="text-xs font-normal text-slate-400">{a.priceUnit}</span>
                </span>
              </div>

              <h3
                className="text-base font-semibold text-ra-forest"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                {a.name}
              </h3>
              <p
                className="mt-1 mb-3 text-sm italic leading-relaxed text-slate-500"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
              >
                {a.tagline}
              </p>

              <div className="mb-5 flex items-center gap-2">
                <span
                  className="inline-block h-1 w-1 flex-shrink-0 rounded-full"
                  style={{ background: "#c4a050" }}
                  aria-hidden="true"
                />
                <span
                  className="text-xs text-ra-forest/65"
                  style={{ fontFamily: "var(--font-geist-mono), 'Courier New', monospace", letterSpacing: "0.02em" }}
                >
                  {a.timing}
                </span>
              </div>

              <ul className="space-y-2.5">
                {a.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-xs text-slate-600">
                    <CheckIcon
                      size={14}
                      weight="bold"
                      color="#7d6420"
                      aria-hidden="true"
                      className="mt-0.5 flex-shrink-0"
                    />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              {a.key === "maintenance" && (
                <div
                  className="mt-6 flex items-center gap-3 border-t pt-4"
                  style={{ borderColor: "rgba(196,160,80,0.15)" }}
                >
                  <span className="relative flex h-5 w-5 items-center justify-center" aria-hidden="true">
                    {!reducedMotion && (
                      <>
                        <motion.span
                          className="absolute inset-0 rounded-full"
                          style={{ border: "1px solid #c4a050" }}
                          animate={{ scale: [1, 1.8, 2.4], opacity: [0.6, 0.2, 0] }}
                          transition={{ duration: 2.4, repeat: Infinity, ease: "easeOut" }}
                        />
                        <motion.span
                          className="absolute inset-0 rounded-full"
                          style={{ border: "1px solid #c4a050" }}
                          animate={{ scale: [1, 1.5, 2], opacity: [0.5, 0.15, 0] }}
                          transition={{ duration: 2.4, repeat: Infinity, ease: "easeOut", delay: 0.5 }}
                        />
                      </>
                    )}
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: "#c4a050" }} />
                  </span>
                  <span
                    className="text-xs text-ra-forest/70"
                    style={{ fontFamily: "var(--font-geist-mono), 'Courier New', monospace", letterSpacing: "0.04em" }}
                  >
                    {heartbeatLabel}
                  </span>
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
