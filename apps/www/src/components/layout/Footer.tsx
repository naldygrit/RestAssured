const PRODUCT_LINKS = [
  { href: "/familles",  label: "Familles" },
  { href: "/notaires",  label: "Notaires" },
  { href: "/equipe",    label: "Équipe" },
] as const;

const LEGAL_LINKS = [
  { href: "/mentions-legales",             label: "Mentions légales" },
  { href: "/conditions-generales",         label: "CGU" },
  { href: "/politique-de-confidentialite", label: "Politique de confidentialité" },
] as const;

const CHIPS = [
  { label: "FCDDV",     style: { color: "rgba(196,160,80,0.5)", border: "0.5px solid rgba(196,160,80,0.22)" } },
  { label: "Plénitude", style: { color: "rgba(196,160,80,0.5)", border: "0.5px solid rgba(196,160,80,0.22)" } },
  { label: "SAS",       style: { color: "rgba(14,165,233,0.5)", border: "0.5px solid rgba(14,165,233,0.2)" } },
] as const;

export function Footer() {
  return (
    <footer className="bg-ra-forest" style={{ borderTop: "0.5px solid rgba(196,160,80,0.2)" }}>
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">

        <div className="grid gap-10 md:grid-cols-3">

          {/* Brand column */}
          <div>
            <p
              className="text-base font-semibold"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "#e8d9b0", letterSpacing: "0.04em" }}
            >
              Rest<span style={{ color: "#c4a050" }}>Assured</span>
            </p>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: "rgba(232,217,176,0.55)" }}>
              Coffre-fort testamentaire ancré dans le notariat français.
              Vos volontés, cryptographiquement scellées.
            </p>
            <p className="mt-4 text-xs" style={{ color: "rgba(232,217,176,0.3)" }}>
              SAS RestAssured · Paris, France
              <br />
              Incubé par Paris&amp;Co — Cohorte 2026
            </p>
          </div>

          {/* Product links */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest"
              style={{ color: "rgba(232,217,176,0.3)" }}>
              Produit
            </p>
            <ul className="space-y-2 text-sm" style={{ color: "rgba(232,217,176,0.5)" }}>
              {PRODUCT_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <a href={href} className="transition-colors hover:text-ra-ivory">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal links */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest"
              style={{ color: "rgba(232,217,176,0.3)" }}>
              Légal
            </p>
            <ul className="space-y-2 text-sm" style={{ color: "rgba(232,217,176,0.5)" }}>
              {LEGAL_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <a href={href} className="transition-colors hover:text-ra-ivory">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-xs leading-relaxed" style={{ color: "rgba(232,217,176,0.35)" }}>
              RestAssured ne fournit pas de conseil juridique.
              La transmission légale est effectuée par votre notaire.
            </p>
          </div>

        </div>

        <div
          className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t pt-6"
          style={{ borderColor: "rgba(196,160,80,0.2)" }}
        >
          <p className="text-xs" style={{ color: "rgba(232,217,176,0.3)" }}>
            © 2026 SAS RestAssured. Tous droits réservés.
          </p>
          <div className="flex gap-1.5">
            {CHIPS.map(({ label, style }) => (
              <span
                key={label}
                className="rounded px-1.5 py-0.5 text-xs font-bold"
                style={style}
              >
                {label}
              </span>
            ))}
          </div>
        </div>

      </div>
    </footer>
  );
}
