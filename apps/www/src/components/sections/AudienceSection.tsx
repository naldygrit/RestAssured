"use client";

/**
 * AudienceSection — Familles / Notaires parity toggle (mid-page).
 * Default tab = familles, so the majority audience never has to click.
 * Copy reconciled to the B10 voice (no "sans friction" overclaim).
 */
import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { Button } from "@restassured/ui";
import { APP_URL } from "@/lib/appUrl";

type Row = { k: string; v: string; tag?: boolean };
type Panel = {
  who: string;
  h3: string;
  body: string;
  bullets: string[];
  cta: string;
  asideLabel: string;
  rows: Row[];
};
type Copy = {
  eyebrow: string;
  title: string;
  tabFamilles: string;
  tabNotaires: string;
  familles: Panel;
  notaires: Panel;
};

const FR: Copy = {
  eyebrow: "Deux entrées, un même coffre",
  title: "Pour qui construisons-nous ?",
  tabFamilles: "Familles",
  tabNotaires: "Notaires",
  familles: {
    who: "Particuliers · couples · aidants",
    h3: "Tout ce qui compte, mis à l'abri pour les vôtres.",
    body: "Vous déposez documents, accès et volontés dans un coffre chiffré. La clé est scindée en trois : vous, un proche, le notaire. Le jour venu, deux parts suffisent à rouvrir, jamais une seule.",
    bullets: ["Coffre chiffré de bout en bout", "Clé Shamir 2-sur-3, notaire garant", "Transmission déclenchée, pas subie"],
    cta: "Créer mon coffre",
    asideLabel: "Aperçu du coffre",
    rows: [
      { k: "État", v: "ACTIF", tag: true },
      { k: "Clé", v: "2 / 3 parts" },
      { k: "Notaire", v: "GARANT", tag: true },
      { k: "Conservation", v: "Arweave · 200 ans" },
    ],
  },
  notaires: {
    who: "Études · clercs · office notarial",
    h3: "Le tiers de confiance numérique que vos clients attendent déjà.",
    body: "Vous détenez une part de clé et le rôle de garant légal. RestAssured prépare l'ouverture, vous validez l'acte. Le coffre ne s'ouvre jamais sans vous.",
    bullets: ["Tableau de bord office & mandants", "Part de clé détenue côté étude", "2705-SD pré-rempli au déclenchement"],
    cta: "Espace notaires",
    asideLabel: "Aperçu office",
    rows: [
      { k: "Mandants", v: "Aucun" },
      { k: "Part de clé", v: "DÉTENUE", tag: true },
      { k: "Rôle", v: "Garant légal" },
      { k: "Onboarding", v: "Stripe Connect" },
    ],
  },
};

const EN: Copy = {
  eyebrow: "Two doors, one vault",
  title: "Who are we building for?",
  tabFamilles: "Families",
  tabNotaires: "Notaires",
  familles: {
    who: "Individuals · couples · carers",
    h3: "Everything that matters, kept safe for your loved ones.",
    body: "You place documents, access and wishes in an encrypted vault. The key is split in three: you, a loved one, the notaire. When the time comes, two parts reopen it, never one alone.",
    bullets: ["End-to-end encrypted vault", "Shamir 2-of-3 key, notaire as guarantor", "Transmission triggered, not endured"],
    cta: "Create my vault",
    asideLabel: "Vault preview",
    rows: [
      { k: "Status", v: "ACTIVE", tag: true },
      { k: "Key", v: "2 / 3 parts" },
      { k: "Notaire", v: "GUARANTOR", tag: true },
      { k: "Storage", v: "Arweave · 200 yrs" },
    ],
  },
  notaires: {
    who: "Practices · clerks · notarial office",
    h3: "The digital trusted third party your clients already expect.",
    body: "You hold one key part and the role of legal guarantor. RestAssured prepares the opening, you validate the act. The vault never opens without you.",
    bullets: ["Office & client dashboard", "Key part held at the practice", "2705-SD pre-filled on trigger"],
    cta: "Notaire area",
    asideLabel: "Office preview",
    rows: [
      { k: "Clients", v: "None" },
      { k: "Key part", v: "HELD", tag: true },
      { k: "Role", v: "Legal guarantor" },
      { k: "Onboarding", v: "Stripe Connect" },
    ],
  },
};

const serif = { fontFamily: "var(--font-playfair), Georgia, serif" } as const;
const gold = "#c4a050";
const goldLine = "rgba(196,160,80,0.22)";

function Aside({ panel }: { panel: Panel }) {
  return (
    <aside className="rounded-xl p-6" style={{ background: "#0c1508", border: `0.5px solid ${goldLine}` }}>
      <p className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "rgba(232,217,176,0.45)" }}>{panel.asideLabel}</p>
      <ul className="mt-3">
        {panel.rows.map((r) => (
          <li key={r.k} className="flex items-center justify-between py-2.5 text-sm" style={{ borderBottom: `0.5px solid rgba(196,160,80,0.12)` }}>
            <span style={{ color: "rgba(232,217,176,0.5)" }}>{r.k}</span>
            {r.tag ? (
              <span className="rounded px-2 py-0.5 text-[11px] font-bold tracking-wide" style={{ background: "rgba(196,160,80,0.15)", color: gold }}>{r.v}</span>
            ) : (
              <span style={{ color: "rgba(232,217,176,0.85)" }}>{r.v}</span>
            )}
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function AudienceSection({ locale }: { locale: string }) {
  const c = locale === "en" ? EN : FR;
  const [tab, setTab] = useState<"familles" | "notaires">("familles");
  const panel = tab === "familles" ? c.familles : c.notaires;
  const isFamilles = tab === "familles";
  const reducedMotion = useReducedMotion();

  // Roving tab keyboard nav (automatic activation): ←/→ wrap, Home/End to ends.
  // Shares shape with FaqAccordion + TimelineSection — see useRovingFocus follow-up.
  const tabKeys = ["familles", "notaires"] as const;
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([]);
  function onTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    const n = tabKeys.length;
    const cur = tabKeys.indexOf(tab);
    let next: number;
    switch (e.key) {
      case "ArrowRight": next = (cur + 1) % n; break;
      case "ArrowLeft":  next = (cur - 1 + n) % n; break;
      case "Home":       next = 0; break;
      case "End":        next = n - 1; break;
      default: return;
    }
    e.preventDefault();
    setTab(tabKeys[next]);
    tabsRef.current[next]?.focus();
  }

  return (
    <section className="bg-ra-parchment py-20 sm:py-28" style={{ borderTop: "0.5px solid rgba(196,160,80,0.15)" }}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-ra-gold-ink">{c.eyebrow}</p>
        <h2 className="mt-2 text-section font-medium tracking-tight text-ra-forest text-balance" style={serif}>{c.title}</h2>

        {/* segmented toggle */}
        <div role="tablist" aria-label={c.title} className="mt-6 inline-flex rounded-full p-1" style={{ background: "rgba(15,26,10,0.06)", border: "0.5px solid rgba(15,26,10,0.1)" }}>
          {([["familles", c.tabFamilles], ["notaires", c.tabNotaires]] as const).map(([key, label], i) => {
            const active = tab === key;
            return (
              <button
                key={key}
                ref={(el) => {
                  tabsRef.current[i] = el;
                }}
                role="tab"
                id={`aud-tab-${key}`}
                aria-controls="aud-panel"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onClick={() => setTab(key)}
                onKeyDown={onTabKeyDown}
                className="relative rounded-full px-5 py-2 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2"
                style={{ color: active ? "#e8d9b0" : "rgba(15,26,10,0.55)" }}
              >
                {active && (
                  <motion.span
                    layoutId="aud-tab-indicator"
                    className="absolute inset-0 rounded-full"
                    style={{ background: "#0f1a0a", boxShadow: "0 4px 14px -6px rgba(15,26,10,0.5)" }}
                    transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 32 }}
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>

        {/* panel */}
        <div role="tabpanel" id="aud-panel" aria-labelledby={`aud-tab-${tab}`} className="mt-9 grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-widest text-ra-gold-ink">{panel.who}</p>
            <h3 className="mt-2 text-2xl font-medium leading-snug tracking-tight text-ra-forest text-balance sm:text-3xl" style={serif}>{panel.h3}</h3>
            <p className="mt-4 max-w-xl leading-relaxed text-slate-700">{panel.body}</p>
            <ul className="mt-6 grid gap-2.5">
              {panel.bullets.map((b) => (
                <li key={b} className="flex gap-2.5 text-sm text-slate-800">
                  <span aria-hidden className="font-bold" style={{ color: gold }}>→</span>
                  {b}
                </li>
              ))}
            </ul>
            <div className="mt-7">
              {isFamilles ? (
                <Button as="a" href={`${APP_URL}/commencer`} tone="forest" size="md">
                  {panel.cta}
                </Button>
              ) : (
                <Button as={Link} href="/notaires" tone="forest" size="md">
                  {panel.cta}
                </Button>
              )}
            </div>
          </div>
          <Aside panel={panel} />
        </div>
      </div>
    </section>
  );
}
