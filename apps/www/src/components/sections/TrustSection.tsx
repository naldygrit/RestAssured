"use client";

import { useTranslations } from "next-intl";
import { BankIcon, LockKeyIcon, ScalesIcon, BuildingsIcon } from "@phosphor-icons/react";

type Pillar = { title: string; body: string; tag: string };
type Badge = { label: string; sub: string };

const PILLAR_ICONS = [BankIcon, LockKeyIcon, ScalesIcon, BuildingsIcon];

export function TrustSection() {
  const t = useTranslations("home");
  const pillars = t.raw("trustPillars") as Pillar[];
  const badges = t.raw("trustBadges") as Badge[];

  return (
    <section
      className="relative overflow-hidden bg-ra-forest py-20 sm:py-28"
      style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}
    >
      {/* Decorative hex rings — relocated from the hero, faint section texture */}
      <svg
        viewBox="0 0 400 400" fill="none" aria-hidden="true"
        className="pointer-events-none absolute -right-28 top-1/2 hidden h-[700px] w-[700px] -translate-y-1/2 lg:block"
        style={{ opacity: 0.13 }}
      >
        <polygon className="ra-ring ra-ring-1" points="200.0,25.0 351.6,112.5 351.6,287.5 200.0,375.0 48.4,287.5 48.4,112.5"  stroke="rgba(196,160,80,1)" strokeWidth="1"   fill="none"/>
        <polygon className="ra-ring ra-ring-2" points="200.0,60.0 321.2,130.0 321.2,270.0 200.0,340.0 78.8,270.0 78.8,130.0" stroke="rgba(196,160,80,1)" strokeWidth="1"   fill="none"/>
        <polygon className="ra-ring ra-ring-3" points="200.0,95.0 290.9,147.5 290.9,252.5 200.0,305.0 109.1,252.5 109.1,147.5" stroke="rgba(196,160,80,1)" strokeWidth="1.2" fill="none"/>
        <polygon className="ra-ring ra-ring-4" points="200.0,130.0 260.6,165.0 260.6,235.0 200.0,270.0 139.4,235.0 139.4,165.0" stroke="rgba(196,160,80,1)" strokeWidth="1.5" fill="none"/>
        <circle cx="200" cy="200" r="28" stroke="rgba(196,160,80,0.8)" strokeWidth="1.5" fill="none"/>
        <circle cx="200" cy="200" r="17" fill="rgba(196,160,80,0.1)" stroke="rgba(196,160,80,0.4)" strokeWidth="1"/>
        <circle cx="200" cy="200" r="6"  fill="#c4a050"/>
        <circle className="ra-dot ra-dot-1" cx="200.0" cy="25.0" r="4"/>
        <circle className="ra-dot ra-dot-2" cx="351.6" cy="112.5" r="4"/>
        <circle className="ra-dot ra-dot-3" cx="351.6" cy="287.5" r="4"/>
        <circle className="ra-dot ra-dot-4" cx="200.0" cy="375.0" r="4"/>
        <circle className="ra-dot ra-dot-5" cx="48.4" cy="287.5" r="4"/>
        <circle className="ra-dot ra-dot-6" cx="48.4" cy="112.5" r="4"/>
      </svg>
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Header — title left, quote right */}
        <div className="mb-14 grid gap-10 lg:grid-cols-2 lg:items-end">
          <div>
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-ra-amber">
              {t("trustLabel")}
            </p>
            <h2
              className="text-section font-medium text-ra-ivory"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
            >
              {t("trustTitle")}
            </h2>
            <p
              className="mt-3 text-base font-medium"
              style={{ fontFamily: "var(--font-playfair), Georgia, serif", color: "rgba(232,217,176,0.7)" }}
            >
              {t("trustLead")}
            </p>
          </div>
          <p
            className="text-lg italic leading-relaxed"
            style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "rgba(232,217,176,0.6)" }}
          >
            {t("trustQuote")}
          </p>
        </div>

        {/* Pillars — hairline-divider grid */}
        <div
          className="grid grid-cols-1 gap-px sm:grid-cols-2 lg:grid-cols-4"
          style={{ background: "rgba(232,217,176,0.1)" }}
        >
          {pillars.map(({ title, body, tag }, i) => {
            const Icon = PILLAR_ICONS[i];
            return (
              <div
                key={title}
                className="flex flex-col bg-ra-dark-2 p-7 transition-colors hover:bg-ra-dark-1"
              >
                <div
                  className="mb-5 flex h-10 w-10 items-center justify-center rounded-sm"
                  style={{ border: "1px solid rgba(232,217,176,0.2)" }}
                >
                  {Icon ? <Icon size={18} weight="light" color="#c4a050" aria-hidden="true" /> : null}
                </div>
                <h3
                  className="text-sm font-semibold text-ra-ivory"
                  style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
                >
                  {title}
                </h3>
                <p className="mt-3 flex-1 text-xs leading-relaxed text-ra-ivory/55">{body}</p>
                <span
                  className="mt-5 text-[0.62rem] uppercase tracking-wider text-ra-amber/80"
                  style={{ fontFamily: "var(--font-geist-mono), 'Courier New', monospace" }}
                >
                  {tag}
                </span>
              </div>
            );
          })}
        </div>

        {/* Footer — credential badges + disclaimer */}
        <div
          className="mt-12 flex flex-col gap-6 border-t pt-8 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
          style={{ borderColor: "rgba(232,217,176,0.1)" }}
        >
          <div className="flex flex-wrap items-center gap-4">
            {badges.map(({ label, sub }) => (
              <div
                key={label}
                className="rounded-sm px-4 py-2.5"
                style={{ border: "1px solid rgba(232,217,176,0.2)" }}
              >
                <div className="text-xs font-medium text-ra-ivory">{label}</div>
                <div
                  className="text-ra-ivory/45"
                  style={{ fontFamily: "var(--font-geist-mono), 'Courier New', monospace", fontSize: "0.6rem" }}
                >
                  {sub}
                </div>
              </div>
            ))}
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-ra-ivory/40">
            {t("trustDisclaimer")}
          </p>
        </div>
      </div>
    </section>
  );
}
