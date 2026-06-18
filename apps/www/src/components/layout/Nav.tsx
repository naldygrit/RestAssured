"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { LocaleSwitcher } from "./LocaleSwitcher";

const NAV_LINKS = [
  { href: "/#comment-ca-marche", labelFr: "Comment ça marche", labelEn: "How it works" },
  { href: "/coffres",            labelFr: "Coffres",            labelEn: "Vaults"        },
  { href: "/notaires",           labelFr: "Notaires",           labelEn: "Notaires"      },
  { href: "/partenaires/mjpm",   labelFr: "MJPM",               labelEn: "MJPM"          },
  { href: "/equipe",             labelFr: "Équipe",             labelEn: "Team"          },
] as const;

function localHref(href: string, isEn: boolean): string {
  if (!isEn) return href;
  // /#anchor → /en#anchor, /path → /en/path
  if (href.startsWith("/#")) return `/en${href.slice(1)}`;
  return `/en${href}`;
}

export function Nav() {
  const [open, setOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const isEn = pathname === "/en" || pathname.startsWith("/en/");

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const onScroll = () => {
      const scrolled = window.scrollY > 80;
      el.style.background     = scrolled ? "rgba(15,26,10,0.92)" : "";
      el.style.backdropFilter = scrolled ? "blur(12px)"          : "";
      el.style.borderBottom   = scrolled ? "0.5px solid rgba(196,160,80,0.2)" : "";
      el.style.boxShadow      = scrolled ? "0 4px 24px rgba(0,0,0,0.3)"       : "";
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const ctaLabel = isEn ? "Prepare my estate" : "Préparer ma transmission";

  return (
    <header
      ref={headerRef}
      className="fixed top-0 left-0 right-0 z-50 h-14 flex items-center px-6 pointer-events-none"
      style={{ transition: "background 0.3s, backdrop-filter 0.3s, border-bottom 0.3s, box-shadow 0.3s" }}
    >
      {/* Wordmark — far left */}
      <Link
        href={isEn ? "/en" : "/"}
        className="pointer-events-auto text-sm font-semibold tracking-wide transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a] rounded-sm"
        style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "#e8d9b0", letterSpacing: "0.04em" }}
      >
        Rest<span style={{ color: "#c4a050" }}>Assured</span>
      </Link>

      {/* Desktop nav pill — centered, lg+ only (pill is ~500px; below lg it overlaps right controls) */}
      <div
        className="pointer-events-auto absolute left-1/2 -translate-x-1/2 hidden lg:flex items-center rounded-full px-5 py-2"
        style={{ background: "rgba(15,26,10,0.85)", border: "0.5px solid rgba(196,160,80,0.15)" }}
      >
        <nav
          className="flex gap-5 text-xs font-medium"
          style={{ color: "rgba(232,217,176,0.5)" }}
        >
          {NAV_LINKS.map(({ href, labelFr, labelEn }) => (
            <Link
              key={href}
              href={localHref(href, isEn)}
              className="whitespace-nowrap transition-colors hover:text-ra-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a] rounded-sm"
            >
              {isEn ? labelEn : labelFr}
            </Link>
          ))}
        </nav>
      </div>

      {/* lg+ right: locale switcher + CTA */}
      <div className="ml-auto pointer-events-auto hidden lg:flex items-center gap-2 shrink-0">
        <LocaleSwitcher />
        <a
          href="https://app.restassured.fr"
          className="rounded-full bg-ra-sky px-3 py-1.5 text-xs font-semibold text-white tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
          style={{ letterSpacing: "0.04em" }}
        >
          {ctaLabel}
        </a>
      </div>

      {/* md–lg: locale toggle centered, hamburger hidden — no pill but switcher always visible */}
      <div className="ml-auto pointer-events-auto hidden md:flex lg:hidden items-center">
        <LocaleSwitcher />
      </div>

      {/* Mobile (<md): locale switcher + hamburger */}
      <div className="ml-auto pointer-events-auto flex items-center gap-2 md:hidden">
        <LocaleSwitcher />
        <button
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? (isEn ? "Close menu" : "Fermer le menu") : (isEn ? "Open menu" : "Ouvrir le menu")}
          aria-expanded={open}
          className="flex h-8 w-8 flex-col items-center justify-center gap-1.5 rounded focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
        >
          <span className="block h-0.5 w-5 transition-[transform,opacity] duration-200"
            style={{ background: "#e8d9b0", transform: open ? "rotate(45deg) translate(3px,3px)" : "none" }} />
          <span className="block h-0.5 transition-[width,opacity] duration-200"
            style={{ background: "#e8d9b0", width: open ? "0" : "20px", opacity: open ? 0 : 1 }} />
          <span className="block h-0.5 w-5 transition-[transform,opacity] duration-200"
            style={{ background: "#e8d9b0", transform: open ? "rotate(-45deg) translate(3px,-3px)" : "none" }} />
        </button>
      </div>

      {/* Mobile dropdown */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="pointer-events-auto absolute top-full right-4 mt-2 w-fit min-w-[200px] rounded-2xl"
            style={{ background: "#0f1a0a", border: "0.5px solid rgba(196,160,80,0.2)", overflow: "hidden" }}
          >
            <nav className="flex flex-col p-2 gap-1">
              {NAV_LINKS.map(({ href, labelFr, labelEn }) => (
                <Link
                  key={href}
                  href={localHref(href, isEn)}
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-4 py-2.5 text-sm transition-colors hover:bg-ra-dark-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
                  style={{ color: "rgba(232,217,176,0.75)" }}
                >
                  {isEn ? labelEn : labelFr}
                </Link>
              ))}
              <a
                href="https://app.restassured.fr"
                onClick={() => setOpen(false)}
                className="mt-1 rounded-xl bg-ra-sky px-4 py-2.5 text-center text-sm font-semibold text-white transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
              >
                {ctaLabel}
              </a>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
