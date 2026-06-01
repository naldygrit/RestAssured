// Server component — no scroll-reactive behaviour in Session 2.
// Session 3 adds transparent-to-white transition over the hero.

const NAV_LINKS = [
  { href: "/familles", label: "Familles" },
  { href: "/notaires", label: "Notaires" },
  { href: "/equipe",   label: "Équipe" },
] as const;

export function Nav() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">

        {/* Wordmark — replaced with SVG logo in Session 3 */}
        <a
          href="/"
          className="text-base font-semibold tracking-tight text-ra-navy hover:opacity-80 transition-opacity"
        >
          RestAssured
        </a>

        {/* Navigation links — hidden on mobile (Session 3 adds hamburger) */}
        <nav className="hidden gap-7 text-sm font-medium text-slate-600 md:flex">
          {NAV_LINKS.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              className="hover:text-ra-navy transition-colors"
            >
              {label}
            </a>
          ))}
        </nav>

        {/* Primary CTA */}
        <a
          href="https://app.restassured.fr"
          className="rounded-full bg-ra-navy px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-ra-navy-2"
        >
          Ouvrir l'application
        </a>

      </div>
    </header>
  );
}
