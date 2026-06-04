"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

type VaultType = "solo" | "conjoint" | "proches" | "protection";

interface VaultCard {
  id: VaultType;
  /** Short tier label */
  tier: string;
  /** Product name */
  name: string;
  price: string;
  /** One sentence — outcome language, no jargon */
  desc: string;
  /** True: show urgent badge */
  urgent: boolean;
  /** True: replace standard CTA with advisor link */
  advisorOnly: boolean;
}

const VAULT_TYPES: VaultCard[] = [
  {
    id: "solo",
    tier: "Pour vous seul(e)",
    name: "Solo",
    price: "149 €",
    desc: "Vous désignez librement qui reçoit quoi. Votre notaire détient une clé. Sans lui, personne n'ouvre votre coffre.",
    urgent: false,
    advisorOnly: false,
  },
  {
    id: "conjoint",
    tier: "Pour un couple",
    name: "Conjoint",
    price: "250 €",
    desc: "En union libre, votre partenaire n'hérite pas automatiquement. Ce coffre change ça. Co-détenu dès le premier jour.",
    urgent: true,
    advisorOnly: false,
  },
  {
    id: "proches",
    tier: "Pour vos proches",
    name: "Proches",
    price: "299 €",
    desc: "Plusieurs bénéficiaires avec des droits différents — famille recomposée, multi-générationnel, enfants d'unions précédentes.",
    urgent: false,
    advisorOnly: false,
  },
  {
    id: "protection",
    tier: "Tutelle · Curatelle · MPF",
    name: "Protection",
    price: "220 €",
    desc: "Conçu pour les mandataires familiaux sous habilitation familiale, tutelle, curatelle ou mandat de protection future.",
    urgent: false,
    advisorOnly: true,
  },
];

export function VaultTypeSelector() {
  const [selected, setSelected] = useState<VaultType | null>(null);

  return (
    <div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {VAULT_TYPES.map((vault) => {
          const isSelected = selected === vault.id;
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
              {/* Urgent badge */}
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

      {/* Continue / advisor CTA — appears on selection */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ type: "spring", stiffness: 60, damping: 20 }}
            className="mt-6"
          >
            {VAULT_TYPES.find((v) => v.id === selected)?.advisorOnly ? (
              <a
                href="mailto:partenaires@restassured.fr?subject=Coffre%20Protection%20%E2%80%94%20demande%20de%20conseil"
                className="inline-flex items-center gap-2 rounded border px-5 py-3 text-sm font-medium transition-opacity hover:opacity-80"
                style={{ color: "#e8d9b0", borderColor: "rgba(232,217,176,0.25)" }}
              >
                Parler à un conseiller →
              </a>
            ) : (
              <a
                href={`/coffre/nouveau?type=${selected}`}
                className="inline-flex items-center gap-2 rounded bg-ra-amber px-6 py-3 text-sm font-bold text-ra-forest transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97]"
              >
                Continuer avec le Coffre {VAULT_TYPES.find((v) => v.id === selected)?.name} →
              </a>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
