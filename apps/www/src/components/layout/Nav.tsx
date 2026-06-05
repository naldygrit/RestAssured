"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";

const NAV_LINKS = [
  { href: "/#comment-ca-marche", label: "Comment ça marche" },
  { href: "/notaires",           label: "Notaires" },
  { href: "/equipe",             label: "Équipe" },
] as const;

export function Nav() {
  const [open, setOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // PERF NOTE (Session 3): Scroll backdrop uses direct DOM mutation via
    // headerRef to avoid useState re-renders on every scroll tick. The nav
    // backdrop state is intentionally outside React — purely visual.
    // If any component ever needs to read scroll position reactively (e.g.
    // hide/show something conditionally), use a separate useScrollPosition
    // hook with useState instead. Do not extend this ref pattern for that.
    const el = headerRef.current;
    if (!el) return;
    const onScroll = () => {
      const scrolled = window.scrollY > 80;
      el.style.background       = scrolled ? "rgba(15,26,10,0.92)" : "";
      el.style.backdropFilter   = scrolled ? "blur(12px)"          : "";
      el.style.borderBottom     = scrolled ? "0.5px solid rgba(196,160,80,0.2)" : "";
      el.style.boxShadow        = scrolled ? "0 4px 24px rgba(0,0,0,0.3)"       : "";
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      ref={headerRef}
      className="fixed top-0 left-0 right-0 z-50 p-4 pointer-events-none"
      style={{ transition: "background 0.3s, backdrop-filter 0.3s, border-bottom 0.3s, box-shadow 0.3s" }}
    >
      {/* Pill — pointer-events-auto so clicks land, even though header is none */}
      <div className="pointer-events-auto mx-auto flex w-fit items-center gap-5 rounded-full px-5 py-2.5"
        style={{ background: "rgba(15,26,10,0.85)", border: "0.5px solid rgba(196,160,80,0.15)" }}>

        {/* Wordmark */}
        <Link
          href="/"
          className="text-sm font-semibold tracking-wide transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a] rounded-sm"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "#e8d9b0", letterSpacing: "0.04em" }}
        >
          Rest<span style={{ color: "#c4a050" }}>Assured</span>
        </Link>

        {/* Desktop nav links */}
        <nav className="hidden gap-5 text-xs font-medium md:flex"
          style={{ color: "rgba(232,217,176,0.5)" }}>
          {NAV_LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className="transition-colors hover:text-ra-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a] rounded-sm">
              {label}
            </Link>
          ))}
        </nav>

        {/* Desktop CTA */}
        <a
          href="https://app.restassured.fr"
          className="hidden rounded-full bg-ra-sky px-3 py-1.5 text-xs font-semibold text-white tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] md:block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
          style={{ letterSpacing: "0.04em" }}
        >
          Commencer mon coffre
        </a>

        {/* Hamburger — mobile only */}
        <button
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={open}
          className="flex h-8 w-8 flex-col items-center justify-center gap-1.5 rounded md:hidden focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
        >
          <span
            className="block h-0.5 w-5 transition-[transform,opacity] duration-200"
            style={{ background: "#e8d9b0", transform: open ? "rotate(45deg) translate(3px,3px)" : "none" }}
          />
          <span
            className="block h-0.5 transition-[width,opacity] duration-200"
            style={{ background: "#e8d9b0", width: open ? "0" : "20px", opacity: open ? 0 : 1 }}
          />
          <span
            className="block h-0.5 w-5 transition-[transform,opacity] duration-200"
            style={{ background: "#e8d9b0", transform: open ? "rotate(-45deg) translate(3px,-3px)" : "none" }}
          />
        </button>
      </div>

      {/* Mobile dropdown — pointer-events-auto, floats below pill */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="pointer-events-auto mx-auto mt-2 w-fit min-w-[200px] rounded-2xl"
            style={{ background: "#0f1a0a", border: "0.5px solid rgba(196,160,80,0.2)", overflow: "hidden" }}
          >
            <nav className="flex flex-col p-2 gap-1">
              {NAV_LINKS.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-4 py-2.5 text-sm transition-colors hover:bg-ra-dark-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
                  style={{ color: "rgba(232,217,176,0.75)" }}
                >
                  {label}
                </Link>
              ))}
              <a
                href="https://app.restassured.fr"
                onClick={() => setOpen(false)}
                className="mt-1 rounded-xl bg-ra-sky px-4 py-2.5 text-center text-sm font-semibold text-white transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
              >
                Commencer mon coffre
              </a>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
