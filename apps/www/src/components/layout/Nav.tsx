"use client";

import { useState, useEffect, useRef, useTransition } from "react";
import { useTranslations, useLocale } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { Link, useRouter, usePathname } from "@/i18n/navigation";
import { LocaleToggle } from "./LocaleToggle";

function MobileLocaleToggle() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  function switchLocale() {
    const next = locale === "fr" ? "en" : "fr";
    startTransition(() => { router.replace(pathname, { locale: next }); });
  }

  return (
    <button
      onClick={switchLocale}
      disabled={isPending}
      className="text-xs font-bold tracking-widest disabled:opacity-40"
      style={{ color: "rgba(196,160,80,0.65)" }}
    >
      {locale === "fr" ? "EN →" : "FR →"}
    </button>
  );
}

export function Nav() {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  const NAV_LINKS = [
    { href: "/#comment-ca-marche", label: t("howItWorks") },
    { href: "/coffres",            label: t("coffres") },
    { href: "/notaires",           label: t("notaires") },
    { href: "/partenaires/mjpm",   label: t("mjpm") },
    { href: "/equipe",             label: t("equipe") },
  ] as const;

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    // IntersectionObserver on a sentinel element — zero scroll-event overhead.
    // Sentinel sits at 80px in document flow; when it leaves the viewport the
    // backdrop activates. Same visual result as the previous scroll listener.
    const sentinel = document.createElement("div");
    sentinel.setAttribute("aria-hidden", "true");
    sentinel.style.cssText = "position:absolute;top:80px;left:0;width:1px;height:1px;pointer-events:none;";
    document.body.prepend(sentinel);
    const observer = new IntersectionObserver(
      ([entry]) => {
        const scrolled = !entry.isIntersecting;
        el.style.background     = scrolled ? "rgba(15,26,10,0.92)" : "";
        el.style.backdropFilter = scrolled ? "blur(12px)"          : "";
        el.style.borderBottom   = scrolled ? "0.5px solid rgba(196,160,80,0.2)" : "";
        el.style.boxShadow      = scrolled ? "0 4px 24px rgba(0,0,0,0.3)"       : "";
      },
      { threshold: 0 },
    );
    observer.observe(sentinel);
    return () => {
      observer.disconnect();
      sentinel.remove();
    };
  }, []);

  return (
    <header
      ref={headerRef}
      className="fixed top-0 left-0 right-0 z-50 h-14 flex items-center px-6 pointer-events-none"
      style={{ transition: "background 0.3s, backdrop-filter 0.3s, border-bottom 0.3s, box-shadow 0.3s" }}
    >
      {/* Wordmark — far left */}
      <Link
        href="/"
        className="pointer-events-auto text-sm font-semibold tracking-wide transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a] rounded-sm"
        style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "#e8d9b0", letterSpacing: "0.04em" }}
      >
        Rest<span style={{ color: "#c4a050" }}>Assured</span>
      </Link>

      {/* Desktop nav links — absolute center */}
      <div
        className="pointer-events-auto absolute left-1/2 -translate-x-1/2 hidden md:flex items-center rounded-full px-5 py-2"
        style={{ background: "rgba(15,26,10,0.85)", border: "0.5px solid rgba(196,160,80,0.30)" }}
      >
        <nav
          className="flex gap-5 text-xs font-medium"
          style={{ color: "rgba(232,217,176,0.5)" }}
        >
          {NAV_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="transition-colors hover:text-ra-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a] rounded-sm"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>

      {/* Desktop right — locale toggle + CTA */}
      <div className="ml-auto hidden md:flex items-center gap-2 pointer-events-auto">
        <LocaleToggle />
        <a
          href="https://app.restassured.fr"
          className="rounded-full bg-ra-amber px-3 py-1.5 text-xs font-semibold text-ra-forest tracking-wide transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
          style={{ letterSpacing: "0.04em" }}
        >
          {t("cta")}
        </a>
      </div>

      {/* Mobile: hamburger far right */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? t("closeMenu") : t("openMenu")}
        aria-expanded={open}
        className="pointer-events-auto ml-auto flex h-8 w-8 flex-col items-center justify-center gap-1.5 rounded md:hidden focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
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

      {/* Mobile dropdown */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ clipPath: "inset(0 0 100% 0 round 1rem)", opacity: 0 }}
            animate={{ clipPath: "inset(0 0 0% 0 round 1rem)", opacity: 1, transition: { duration: 0.25, ease: [0.32, 0.72, 0, 1] } }}
            exit={{ clipPath: "inset(0 0 100% 0 round 1rem)", opacity: 0, transition: { duration: 0.15, ease: [0.32, 0.72, 0, 1] } }}
            className="pointer-events-auto absolute top-full right-4 mt-2 w-fit min-w-[200px] rounded-2xl"
            style={{ background: "#0f1a0a", border: "0.5px solid rgba(196,160,80,0.2)" }}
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
              <div className="mt-1 px-4 py-2">
                <MobileLocaleToggle />
              </div>
              <a
                href="https://app.restassured.fr"
                onClick={() => setOpen(false)}
                className="mt-1 rounded-xl bg-ra-amber px-4 py-2.5 text-center text-sm font-semibold text-ra-forest transition-[transform,opacity] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
              >
                {t("cta")}
              </a>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
