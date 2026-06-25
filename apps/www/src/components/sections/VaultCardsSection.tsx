"use client";
import { motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import { CheckIcon } from "@phosphor-icons/react";
import { VaultCardsMobile } from "./VaultCardsMobile";

// Slug for in-page anchors (e.g. footer → /coffres#solo). Strips accents: "À deux" → "a-deux".
const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Vault name (identical across locales) → wizard type id, so a card click
// deep-links into /commencer pre-seeded with that vault.
const WIZARD_TYPE: Record<string, string> = {
  Solo: "solo",
  "À deux": "a_deux",
  "Proche protégé": "proche",
};
const wizardHref = (name: string) =>
  WIZARD_TYPE[name]
    ? `https://app.restassured.fr/commencer?type=${WIZARD_TYPE[name]}`
    : "https://app.restassured.fr/commencer";

interface coffre {
  tier: string;
  name: string;
  tagline?: string;
  pricePrefix?: string;
  price: string;
  priceSub?: string;
  extra: string;
  addOns?: readonly string[];
  hideName?: boolean;
  cta?: string;
  desc: string;
  plenitudePrice?: string;
  features?: readonly string[];
  urgent: boolean;
  isMjpm?: boolean;
}

export function VaultCardsSection({ vaults, cols = 4, teaser = false }: { vaults: readonly coffre[]; cols?: 2 | 3 | 4; teaser?: boolean }) {
  const reducedMotion = useReducedMotion();
  const t = useTranslations("shared");
  const gridCols =
    cols === 2 ? "sm:grid-cols-2" :
    cols === 3 ? "sm:grid-cols-3" :
                 "sm:grid-cols-2 lg:grid-cols-4";

  return (
    <>
      <div className="sm:hidden">
        <VaultCardsMobile vaults={vaults} teaser={teaser} />
      </div>
      <div className={`hidden sm:mt-10 sm:grid ${teaser ? "gap-4" : "gap-6 lg:gap-8"} ${gridCols}`}>
        {vaults.map(({ tier, name, cta, tagline, pricePrefix, price, priceSub, plenitudePrice, features, extra, addOns, hideName, desc, urgent, isMjpm }, i) => (
          <motion.div
            key={name}
            id={slugify(name)}
            className="p-px rounded-xl scroll-mt-24 transition-shadow target:ring-2 target:ring-ra-amber target:ring-offset-2 target:ring-offset-white"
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
            <div
              className={`rounded-xl ${teaser ? "p-5" : "p-8"} flex flex-col h-full`}
              style={{
                background: urgent ? "#1f2d14" : "#1a2410",
                border: isMjpm ? "1px dashed rgba(196,160,80,0.3)" : "none",
              }}
            >
              <p className="mb-2 text-xs font-bold uppercase tracking-widest text-ra-amber/65">{tier}</p>
              {!hideName && (
                <p
                  className="mb-1 text-base font-semibold text-ra-ivory sm:text-lg"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
                >
                  {name}
                </p>
              )}
              {tagline && (
                <p className="mb-2 text-xs italic text-ra-ivory/55">{tagline}</p>
              )}
              {pricePrefix && (
                <p className="mb-0.5 text-xs text-ra-ivory/45">{pricePrefix}</p>
              )}
              <p
                className="text-3xl font-semibold text-ra-ivory"
                style={{ fontFamily: "var(--font-geist-mono), 'Courier New', monospace", fontVariantNumeric: "tabular-nums" }}
              >
                {price}
              </p>
              {priceSub && <p className="mt-0.5 text-xs text-ra-ivory/60">{priceSub}</p>}
              {!isMjpm && !priceSub && <p className="mt-0.5 text-xs text-ra-ivory/50">{t("lifeLabel")}</p>}
              {plenitudePrice && <p className="mt-1 text-xs font-medium text-ra-amber/85">{plenitudePrice}</p>}
              <div className="my-3 h-px bg-ra-amber/20" />
              <div className="flex-1">
                <p className="mb-3 text-xs leading-relaxed text-ra-ivory/65">{desc}</p>
                {features && (
                  <ul className="space-y-1.5">
                    {features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-xs text-ra-ivory/70">
                        <CheckIcon size={13} weight="bold" color="#c4a050" aria-hidden="true" className="mt-0.5 flex-shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {addOns
                ? <div className="space-y-1">{addOns.map((line) => <p key={line} className="text-xs text-ra-ivory/50">{line}</p>)}</div>
                : extra && <p className="text-xs text-ra-ivory/50">{extra}</p>
              }
              <a href={isMjpm ? "/partenaires/mjpm" : teaser ? "/coffres" : wizardHref(name)}
                className="mt-4 block rounded text-center py-2 text-xs font-semibold tracking-wide transition-[transform,colors] duration-100 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#1a2410]"
                style={
                  isMjpm
                    ? { border: "0.5px solid rgba(196,160,80,0.4)", color: "rgba(232,217,176,0.65)" }
                    : { border: "0.5px solid rgba(196,160,80,0.4)", color: "#e8d9b0" }
                }
              >
                {isMjpm ? t("mjpmCta") : (cta ?? t("vaultChoose", { name }))}
              </a>
            </div>
          </motion.div>
        ))}
      </div>
    </>
  );
}
