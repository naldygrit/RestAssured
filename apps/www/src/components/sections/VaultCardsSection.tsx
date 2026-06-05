"use client";

import { motion } from "motion/react";
import { VaultCardsMobile } from "./VaultCardsMobile";

interface Vault {
  tier: string;
  name: string;
  price: string;
  /** Displayed beneath the price for context (e.g. "pour vous deux") */
  priceSub?: string;
  extra: string;
  desc: string;
  urgent: boolean;
  /** B2B tier: no checkout, CTA routes to mailto */
  isMjpm?: boolean;
}

export function VaultCardsSection({ vaults }: { vaults: readonly Vault[] }) {
  return (
    <>
      {/* Mobile: swipeable Embla carousel (< sm) */}
      <div className="sm:hidden">
        <VaultCardsMobile vaults={vaults} />
      </div>

      {/* Desktop: 4-column grid (sm+) */}
      <div className="hidden sm:mt-10 sm:grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {vaults.map(({ tier, name, price, priceSub, extra, desc, urgent, isMjpm }, i) => (
        <motion.div
          key={name}
          className="group rounded-sm p-5 flex flex-col transition-shadow hover:ring-1 hover:ring-ra-amber/60"
          style={{
            background: "#1a2410",
            border: isMjpm
              ? "1px dashed rgba(196,160,80,0.4)"
              : urgent
              ? "1.5px solid rgba(196,160,80,0.6)"
              : "0.5px solid rgba(196,160,80,0.2)",
          }}
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ type: "spring", stiffness: 60, damping: 20, delay: i * 0.08 }}
          whileHover={{ scale: 1.02 }}
        >
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-ra-amber/65">{tier}</p>
          <p
            className="mb-1 text-base font-semibold text-ra-ivory sm:text-lg"
            style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
          >
            {name}
          </p>
          <p
            className="text-3xl font-semibold text-ra-ivory"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
          >
            {price}
          </p>
          {priceSub && <p className="mt-0.5 text-xs text-ra-ivory/60">{priceSub}</p>}
          {!isMjpm && !priceSub && <p className="mt-0.5 text-xs text-ra-ivory/50">à vie · transmission incluse</p>}
          <div className="my-3 h-px bg-ra-amber/20" />
          <p className="mb-3 text-xs leading-relaxed text-ra-ivory/65 flex-1">{desc}</p>
          <p className="text-xs text-ra-ivory/50">{extra}</p>
          <a
            href={isMjpm ? "mailto:partenaires@restassured.fr" : "https://app.restassured.fr"}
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
        </motion.div>
      ))}
      </div>
    </>
  );
}
