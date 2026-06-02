"use client";

import { useState } from "react";

const NAV_LINKS = [
  { href: "/#comment-ca-marche", label: "Comment ça marche" },
  { href: "/notaires",           label: "Notaires" },
  { href: "/equipe",             label: "Équipe" },
] as const;

export function Nav() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-ra-forest"
      style={{ borderBottomColor: "rgba(196,160,80,0.2)" }}>
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">

        {/* Wordmark — Cormorant Garamond with amber accent */}
        <a
          href="/"
          className="text-base font-semibold tracking-wide transition-opacity hover:opacity-80"
          style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "#e8d9b0", letterSpacing: "0.04em" }}
        >
          Rest<span style={{ color: "#c4a050" }}>Assured</span>
        </a>

        {/* Desktop nav links */}
        <nav className="hidden gap-6 text-xs font-medium md:flex"
          style={{ color: "rgba(232,217,176,0.5)" }}>
          {NAV_LINKS.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              className="transition-colors hover:text-ra-ivory"
            >
              {label}
            </a>
          ))}
        </nav>

        {/* Desktop CTA + mobile hamburger */}
        <div className="flex items-center gap-3">
          <a
            href="https://app.restassured.fr"
            className="hidden rounded bg-ra-sky px-3 py-1.5 text-xs font-semibold text-white tracking-wide transition-opacity hover:opacity-90 md:block"
            style={{ letterSpacing: "0.04em" }}
          >
            Commencer mon coffre
          </a>

          {/* Hamburger — mobile only */}
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={open}
            className="flex h-8 w-8 flex-col items-center justify-center gap-1.5 rounded md:hidden"
          >
            <span
              className="block h-0.5 w-5 transition-all duration-200"
              style={{
                background: "#e8d9b0",
                transform: open ? "rotate(45deg) translate(3px,3px)" : "none",
              }}
            />
            <span
              className="block h-0.5 transition-all duration-200"
              style={{
                background: "#e8d9b0",
                width: open ? "0" : "20px",
                opacity: open ? 0 : 1,
              }}
            />
            <span
              className="block h-0.5 w-5 transition-all duration-200"
              style={{
                background: "#e8d9b0",
                transform: open ? "rotate(-45deg) translate(3px,-3px)" : "none",
              }}
            />
          </button>
        </div>
      </div>

      {/* Mobile dropdown */}
      {open && (
        <div
          className="border-t md:hidden"
          style={{ background: "#0f1a0a", borderTopColor: "rgba(196,160,80,0.15)" }}
        >
          <nav className="flex flex-col px-4 py-3 gap-1">
            {NAV_LINKS.map(({ href, label }) => (
              <a
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className="rounded px-3 py-2.5 text-sm transition-colors hover:bg-ra-dark-1"
                style={{ color: "rgba(232,217,176,0.75)" }}
              >
                {label}
              </a>
            ))}
            <a
              href="https://app.restassured.fr"
              onClick={() => setOpen(false)}
              className="mt-2 rounded bg-ra-sky px-3 py-2.5 text-center text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              Commencer mon coffre
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
