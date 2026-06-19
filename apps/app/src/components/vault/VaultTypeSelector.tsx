"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { VaultType } from "@restassured/types";

// "proches" removed: merged into Solo (multiple beneficiaries is a configuration
// option within Solo, not a separate tier). IDs use the canonical VaultType enum
// so the /coffre/nouveau?type= URL stays in sync with the Django Vault.type values.
// MJPM is a Guardian mandate type, not a vault type — it stays a B2B card (isMjpm)
// that routes via mailto and never emits a VaultType to the URL.
type VaultSelection = VaultType | "mjpm";

interface VaultCard {
  id: VaultSelection;
  tier: string;
  name: string;
  price: string;
  desc: string;
  urgent: boolean;
  /** B2B tier: card click routes directly to /partenaires/mjpm, bypasses onSelect flow */
  isMjpm: boolean;
}

const VAULT_TYPES: VaultCard[] = [
  {
    id: VaultType.SOLO,
    tier: "Pour vous seul(e)",
    name: "Solo",
    price: "149 €",
    desc: "Vous désignez librement qui reçoit quoi. Votre notaire détient une clé. Sans lui, personne n'ouvre votre coffre.",
    urgent: false,
    isMjpm: false,
  },
  {
    id: VaultType.JOINT,
    tier: "Pour vous deux",
    name: "À deux",
    price: "250 €",
    desc: "En union libre, votre partenaire n'hérite pas automatiquement. Ce coffre change ça. Co-détenu dès le premier jour.",
    urgent: true,
    isMjpm: false,
  },
  {
    id: VaultType.PROCHE,
    tier: "Pour votre proche",
    name: "Proche",
    price: "320 €",
    desc: "Votre notaire évalue la situation de votre proche et recommande le cadre adapté — arrangement familial ou habilitation.",
    urgent: false,
    isMjpm: false,
  },
  {
    id: "mjpm",
    tier: "Pour les professionnels",
    name: "MJPM",
    price: "Sur devis",
    desc: "Mandataires judiciaires — tableau de bord multi-coffres, tarif par pupille.",
    urgent: false,
    isMjpm: true,
  },
];

export function VaultTypeSelector() {
  const [selected, setSelected] = useState<VaultSelection | null>(null);

  return (
    <div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {VAULT_TYPES.map((vault) => {
          const isSelected = selected === vault.id;

          // MJPM routes directly — no selection state
          if (vault.isMjpm) {
            return (
              <button
                key={vault.id}
                type="button"
                onClick={() => window.open("https://restassured.fr/partenaires/mjpm", "_blank", "noopener,noreferrer")}
                className="relative rounded-xl p-5 text-left transition-[transform] duration-150 active:scale-[0.97] block w-full"
                style={{
                  background: "transparent",
                  border: "0.5px solid rgba(196,160,80,0.2)",
                }}
              >
                <p className="mb-0.5 text-xs font-semibold uppercase tracking-widest" style={{ color: "rgba(196,160,80,0.4)" }}>
                  {vault.tier}
                </p>
                <p className="mb-1 text-lg font-medium" style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "rgba(232,217,176,0.7)" }}>
                  {vault.name}
                </p>
                <p className="mb-3 text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.4)" }}>
                  {vault.desc}
                </p>
                <p className="text-sm font-semibold" style={{ color: "rgba(196,160,80,0.55)" }}>
                  {vault.price} <span className="text-xs font-normal" style={{ color: "rgba(196,160,80,0.35)" }}>· tarif par pupille</span>
                </p>
              </button>
            );
          }

          return (
            <button
              key={vault.id}
              type="button"
              onClick={() => setSelected(vault.id)}
              className="group relative rounded-xl p-5 text-left transition-[transform] duration-150 active:scale-[0.97]"
              style={{
                background: isSelected ? "#131f0d" : "#1a2410",
                border: isSelected
                  ? "1.5px solid #c4a050"
                  : "0.5px solid rgba(196,160,80,0.25)",
                transform: isSelected ? "scale(1.02)" : "scale(1)",
              }}
              aria-pressed={isSelected}
            >
              {vault.urgent && (
                <span
                  className="absolute right-3 top-3 rounded px-1.5 py-0.5 text-xs font-bold"
                  style={{ background: "rgba(239,68,68,0.15)", color: "#f87171", border: "0.5px solid rgba(239,68,68,0.3)" }}
                >
                  Urgent
                </span>
              )}

              <p className="mb-0.5 text-xs font-semibold uppercase tracking-widest" style={{ color: "rgba(196,160,80,0.5)" }}>
                {vault.tier}
              </p>
              <p className="mb-1 text-lg font-medium" style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "#e8d9b0" }}>
                {vault.name}
              </p>
              <p className="mb-3 text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.55)" }}>
                {vault.desc}
              </p>
              <p className="text-sm font-semibold" style={{ color: "#c4a050" }}>
                {vault.price} <span className="text-xs font-normal" style={{ color: "rgba(196,160,80,0.5)" }}>achat unique</span>
              </p>
            </button>
          );
        })}
      </div>

      {/* Continue CTA — appears after a consumer tier is selected */}
      <AnimatePresence>
        {selected && !VAULT_TYPES.find((v) => v.id === selected)?.isMjpm && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ type: "spring", stiffness: 60, damping: 20 }}
            className="mt-6"
          >
            <a
              href={`/coffre/nouveau?type=${selected}`}
              className="inline-flex items-center gap-2 rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97]"
            >
              Continuer avec {VAULT_TYPES.find((v) => v.id === selected)?.name} →
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
