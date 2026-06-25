"use client";

import { useState, useEffect, useCallback } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { CheckIcon } from "@phosphor-icons/react";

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

export function VaultCardsMobile({ vaults, teaser = false }: { vaults: readonly coffre[]; teaser?: boolean }) {
  const t = useTranslations("shared");
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    loop: false,
    dragFree: false,
  });

  const [selectedIndex, setSelectedIndex] = useState(0);

  const onSelect = useCallback(() => {
    if (emblaApi) setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.on("select", onSelect);
    return () => { emblaApi.off("select", onSelect); };
  }, [emblaApi, onSelect]);

  return (
    <div className="mt-8">
      <div ref={emblaRef} className="overflow-hidden">
        <div className="flex gap-4">
          {vaults.map(({ tier, name, tagline, pricePrefix, price, priceSub, plenitudePrice, features, extra, addOns, hideName, cta, desc, urgent, isMjpm }) => (
            <motion.div
              key={name}
              className="flex-none rounded-xl p-5 flex flex-col"
              style={{
                width: "85vw",
                background: urgent ? "#1f2d14" : "#1a2410",
                border: isMjpm
                  ? "1px dashed rgba(196,160,80,0.4)"
                  : urgent
                  ? "1.5px solid rgba(196,160,80,0.6)"
                  : "0.5px solid rgba(196,160,80,0.2)",
              }}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 60, damping: 20 }}
            >
              <p className="mb-2 text-xs font-bold uppercase tracking-widest text-ra-amber/65">{tier}</p>
              {!hideName && (
                <p
                  className="mb-1 text-base font-semibold text-ra-ivory"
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
                style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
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
              <a
                href={isMjpm ? "/partenaires/mjpm" : teaser ? "/coffres" : wizardHref(name)}
                className="mt-4 block rounded text-center py-2.5 text-xs font-semibold tracking-wide transition-[transform,colors] duration-100 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#1a2410]"
                style={
                  isMjpm
                    ? { border: "0.5px solid rgba(196,160,80,0.4)", color: "rgba(232,217,176,0.65)" }
                    : { border: "0.5px solid rgba(196,160,80,0.4)", color: "#e8d9b0" }
                }
              >
                {isMjpm ? t("mjpmCtaMobile") : (cta ?? t("vaultOpen", { name }))}
              </a>
            </motion.div>
          ))}
        </div>
      </div>

      <div className="mt-4 flex justify-center gap-1.5">
        {vaults.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => emblaApi?.scrollTo(i)}
            aria-label={t("paginationLabel", { n: i + 1 })}
            className="h-1.5 rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-forest focus-visible:ring-offset-2"
            style={{
              width: i === selectedIndex ? "20px" : "6px",
              background: i === selectedIndex ? "#c4a050" : "rgba(196,160,80,0.3)",
            }}
          />
        ))}
      </div>
    </div>
  );
}
