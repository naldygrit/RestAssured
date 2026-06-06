"use client";

import { motion, useReducedMotion } from "motion/react";
import { VaultCardsMobile } from "./VaultCardsMobile";

interface Vault {
  tier: string;
  name: string;
  tagline?: string;
  pricePrefix?: string;
  price: string;
  priceSub?: string;
  extra: string;
  desc: string;
  urgent: boolean;
  isMjpm?: boolean;
}

export function VaultCardsSection({ vaults, cols = 4 }: { vaults: readonly Vault[]; cols?: 2 | 3 | 4 }) {
  const reducedMotion = useReducedMotion();
  const gridCols =
    cols === 2 ? "sm:grid-cols-2" :
    cols === 3 ? "sm:grid-cols-3" :
                 "sm:grid-cols-2 lg:grid-cols-4";

  return (
    <>
      {/* Mobile: swipeable Embla carousel (< sm) */}
      <div className="sm:hidden">
        <VaultCardsMobile vaults={vaults} />
      </div>

      {/* Desktop: responsive grid (sm+) */}
      <div className={`hidden sm:mt-10 sm:grid gap-4 ${gridCols}`}>
        {vaults.map(({ tier, name, tagline, pricePrefix, price, priceSub, extra, desc, urgent, isMjpm }, i) => (
          // border-gradients: gradient-border shell (1px) wraps the card (SourceFuse Archival technique)
          <motion.div
            key={name}
            className="p-px rounded-xl"
            style={{
              background: isMjpm
                ? "linear-gradient(135deg, rgba(196,160,80,0.25) 0%, rgba(196,160,80,0.06) 60%, transparent 100%)"
                : urgent
                ? "linear-gradient(135deg, rgba(196,160,80,0.55) 0%, rgba(196,160,80,0.15) 50%, transparent 100%)"
                : "linear-gradient(135deg, rgba(196,160,80,0.28) 0%, rgba(196,160,80,0.06) 55%, transparent 100%)",
            }}
            initial={reducedMotion ? false : { opacity: 0, y: 40 }}
            whileInView={reducedMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ type: "spring", stiffness: 60, damping: 20, delay: i * 0.08 }}
            whileHover={reducedMotion ? undefined : { scale: 1.02 }}
          >
            {/* Inner card surface */}
            <div
              className="rounded-xl p-5 flex flex-col h-full"
              style={{
                background: urgent ? "#1f2d14" : "#1a2410",
                border: isMjpm
                  ? "1px dashed rgba(196,160,80,0.3)"
                  : "none",
              }}
            >
              <p className="mb-2 text-xs font-bold uppercase tracking-widest text-ra-amber/65">{tier}</p>
              <p
                className="mb-1 text-base font-semibold text-ra-ivory sm:text-lg"
                style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
              >
                {name}
              </p>
              {tagline && (
                <p className="mb-2 text-xs italic text-ra-ivory/55">{tagline}</p>
              )}
              {pricePrefix && (
                <p className="mb-0.5 text-xs text-ra-ivory/45">{pricePrefix}</p>
              )}
              <p
                className="text-3xl font-semibold text-ra-ivory"
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif", fontVariantNumeric: "tabular-nums" }}
              >
                {price}
              </p>
              {priceSub && <p className="mt-0.5 text-xs text-ra-ivory/60">{priceSub}</p>}
              {!isMjpm && !priceSub && <p className="mt-0.5 text-xs text-ra-ivory/50">à vie · transmission incluse</p>}
              <div className="my-3 h-px bg-ra-amber/20" />
              <p className="mb-3 text-xs leading-relaxed text-ra-ivory/65 flex-1">{desc}</p>
              <p className="text-xs text-ra-ivory/50">{extra}</p>
              <a
                href={isMjpm ? "/partenaires/mjpm" : "https://app.restassured.fr"}
                className="mt-4 block rounded text-center py-2 text-xs font-semibold tracking-wide transition-[transform,colors] duration-100 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#1a2410]"
                style={
                  isMjpm
                    ? { border: "0.5px solid rgba(196,160,80,0.4)", color: "rgba(232,217,176,0.65)" }
                    : urgent
                    ? { background: "#c4a050", color: "#0f1a0a" }
                    : { border: "0.5px solid rgba(196,160,80,0.4)", color: "#e8d9b0" }
                }
              >
                {isMjpm ? "Parler à un conseiller →" : `Commencer ${name}`}
              </a>
            </div>
          </motion.div>
        ))}
      </div>
    </>
  );
}
