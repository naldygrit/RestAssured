"use client";

import { useState, useEffect, useRef } from "react";
import { useLocale } from "next-intl";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { Button } from "@restassured/ui";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { APP_URL } from "@/lib/appUrl";

const NAV_LINKS = [
  { href: "/coffres",          labelFr: "Coffres",   labelEn: "Vaults"    },
  { href: "/decouvrir",        labelFr: "Découvrir", labelEn: "Découvrir" },
  { href: "/notaires",         labelFr: "Notaires",  labelEn: "Notaires"  },
  { href: "/partenaires/mjpm", labelFr: "MJPM",      labelEn: "MJPM"      },
  { href: "/equipe",           labelFr: "À propos",  labelEn: "About"     },
] as const;

export function Nav() {
  const [open, setOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const locale = useLocale();
  const isEn = locale === "en";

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

  // Mobile disclosure menu — dismiss + focus behavior. This is a disclosure
  // dropdown, NOT a modal dialog: no focus trap / scroll lock / backdrop.
  // Escape and outside pointer close it; focus moves to the first item on open
  // and back to the toggle on Escape. (See onBlur below for focus-out close.)
  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>("a, button")?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        hamburgerRef.current?.focus();
      }
    }
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (!menuRef.current?.contains(target) && !hamburgerRef.current?.contains(target)) {
        setOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  const ctaLabel = isEn ? "Prepare my estate" : "Préparer ma transmission";
  const signInLabel = isEn ? "Sign in" : "Se connecter";

  return (
    <header
      ref={headerRef}
      className="fixed top-0 left-0 right-0 z-50 h-16 flex items-center px-6 pointer-events-none"
      style={{ transition: "background 0.3s, backdrop-filter 0.3s, border-bottom 0.3s, box-shadow 0.3s" }}
    >
      {/* Wordmark — far left */}
      <Link
        href="/"
        className="pointer-events-auto text-lg font-semibold tracking-wide transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a] rounded-sm"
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
          className="flex gap-5 text-sm font-medium"
          style={{ color: "rgba(232,217,176,0.5)" }}
        >
          {NAV_LINKS.map(({ href, labelFr, labelEn }) => (
            <Link
              key={href}
              href={href}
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
          href={`${APP_URL}/connexion`}
          className="whitespace-nowrap rounded-sm px-3 py-2.5 text-sm font-medium tracking-wide transition-colors hover:text-ra-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
          style={{ color: "rgba(232,217,176,0.6)" }}
        >
          {signInLabel}
        </a>
        <Button as="a" href={`${APP_URL}/commencer`} tone="sky" size="md" radius="full" className="px-4 focus-visible:ring-offset-[#0f1a0a]">
          {ctaLabel}
        </Button>
      </div>

      {/* Below lg: locale switcher + hamburger (toggle stays outside burger) */}
      <div className="ml-auto pointer-events-auto flex items-center gap-2 lg:hidden">
        <LocaleSwitcher />
        <button
          ref={hamburgerRef}
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? (isEn ? "Close menu" : "Fermer le menu") : (isEn ? "Open menu" : "Ouvrir le menu")}
          aria-expanded={open}
          aria-controls="mobile-menu"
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
            ref={menuRef}
            id="mobile-menu"
            onBlur={(e) => {
              if (!menuRef.current?.contains(e.relatedTarget as Node)) setOpen(false);
            }}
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
                  href={href}
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-4 py-2.5 text-sm transition-colors hover:bg-ra-dark-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
                  style={{ color: "rgba(232,217,176,0.75)" }}
                >
                  {isEn ? labelEn : labelFr}
                </Link>
              ))}
              <a
                href={`${APP_URL}/connexion`}
                onClick={() => setOpen(false)}
                className="rounded-xl px-4 py-2.5 text-sm transition-colors hover:bg-ra-dark-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
                style={{ color: "rgba(232,217,176,0.75)" }}
              >
                {signInLabel}
              </a>
              <Button as="a" href={`${APP_URL}/commencer`} onClick={() => setOpen(false)} tone="sky" size="md" radius="lg" className="mt-1 px-4 text-center focus-visible:ring-offset-[#0f1a0a]">
                {ctaLabel}
              </Button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
