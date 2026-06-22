"use client";

import { motion } from "motion/react";
import { FileTextIcon, KeyIcon, UsersIcon } from "@phosphor-icons/react";

type Doc = { name: string; date: string };

type Props = {
  status: string;
  owner: string;
  active: string;
  docs: readonly Doc[];
  shardsLabel: string;
  shards: readonly string[];
  steps: readonly string[];
};

const GOLD = "#c4a050";        // accent dots / fills
const GOLD_DEEP = "#8a6a1c";   // gold text, readable on the ivory card
const FOREST = "#0f1a0a";
const STEP_ICONS = [FileTextIcon, KeyIcon, UsersIcon];

export function HeroVaultCard({ status, owner, active, docs, shardsLabel, shards, steps }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.8, delay: 0.35 }}
    >
      {/* The vault — ivory card on the dark hero */}
      <div
        className="rounded-sm p-7"
        style={{ background: "#faf8f2", border: "1px solid rgba(196,160,80,0.4)", boxShadow: "0 30px 70px rgba(0,0,0,0.5)" }}
      >
        {/* Header — status / owner + active badge */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <div
              className="mb-0.5 text-[0.63rem] tracking-[0.08em]"
              style={{ fontFamily: "var(--font-geist-mono), 'Courier New', monospace", color: "rgba(15,26,10,0.45)" }}
            >
              {status}
            </div>
            <div
              className="text-base font-semibold"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: FOREST }}
            >
              {owner}
            </div>
          </div>
          <div
            className="flex items-center gap-1.5 rounded-sm px-2.5 py-1.5"
            style={{ background: "rgba(196,160,80,0.14)" }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: GOLD }} />
            <span
              className="text-[0.62rem]"
              style={{ fontFamily: "var(--font-geist-mono), 'Courier New', monospace", color: GOLD_DEEP }}
            >
              {active}
            </span>
          </div>
        </div>

        {/* Document list */}
        <div className="mb-6 space-y-2">
          {docs.map((doc, i) => (
            <div
              key={i}
              className="flex items-center justify-between rounded-sm px-3.5 py-2.5"
              style={{ background: "#f1ece1" }}
            >
              <div>
                <div className="text-xs font-medium" style={{ color: FOREST }}>{doc.name}</div>
                <div
                  className="mt-px text-[0.58rem]"
                  style={{ fontFamily: "var(--font-geist-mono), 'Courier New', monospace", color: "rgba(15,26,10,0.45)" }}
                >
                  {doc.date}
                </div>
              </div>
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: i === docs.length - 1 ? GOLD : "rgba(15,26,10,0.25)" }}
              />
            </div>
          ))}
        </div>

        {/* Cryptographic shards */}
        <div className="space-y-2.5 border-t pt-5" style={{ borderColor: "rgba(15,26,10,0.1)" }}>
          <div
            className="mb-3 text-[0.62rem] tracking-[0.06em]"
            style={{ fontFamily: "var(--font-geist-mono), 'Courier New', monospace", color: GOLD_DEEP }}
          >
            {shardsLabel}
          </div>
          {shards.map((shard, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: i === shards.length - 1 ? GOLD : "rgba(15,26,10,0.35)" }}
              />
              <span
                className="text-[0.65rem]"
                style={{ fontFamily: "var(--font-geist-mono), 'Courier New', monospace", color: "rgba(15,26,10,0.72)" }}
              >
                {shard}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Process steps — below the card, on the dark hero (ivory text) */}
      <div className="mt-5 flex items-center">
        {steps.map((step, i) => {
          const Icon = STEP_ICONS[i];
          return (
            <div key={i} className="flex items-center">
              <div className="flex flex-col items-center px-2 text-center">
                <div
                  className="mb-1.5 flex h-8 w-8 items-center justify-center rounded-sm"
                  style={{ background: "rgba(196,160,80,0.08)", border: "1px solid rgba(196,160,80,0.18)" }}
                >
                  {Icon ? <Icon size={14} weight="light" color={GOLD} aria-hidden="true" /> : null}
                </div>
                <span className="text-[0.65rem] leading-tight text-ra-ivory/55" style={{ maxWidth: "90px" }}>
                  {step}
                </span>
              </div>
              {i < steps.length - 1 && (
                <span className="h-px w-6 shrink-0" style={{ background: "rgba(196,160,80,0.2)" }} />
              )}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
