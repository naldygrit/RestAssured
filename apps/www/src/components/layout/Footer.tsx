const PRODUCT_LINKS = [
  { href: "/familles", label: "Familles" },
  { href: "/notaires", label: "Notaires" },
  { href: "/equipe",   label: "Équipe" },
] as const;

const LEGAL_LINKS = [
  { href: "/mentions-legales",               label: "Mentions légales" },
  { href: "/politique-de-confidentialite",   label: "Politique de confidentialité" },
] as const;

export function Footer() {
  return (
    <footer className="bg-ra-navy text-slate-400">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">

        <div className="grid gap-10 md:grid-cols-3">

          {/* Brand column */}
          <div>
            <p className="text-base font-semibold text-white">RestAssured</p>
            <p className="mt-2 text-sm leading-relaxed">
              Coffre-fort testamentaire ancré dans le notariat français.
              Vos volontés, cryptographiquement scellées.
            </p>
            <p className="mt-4 text-xs">
              SAS RestAssured · Paris · KBIS 2026
              <br />
              Incubé par Paris&amp;Co
            </p>
          </div>

          {/* Product links */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
              Produit
            </p>
            <ul className="space-y-2 text-sm">
              {PRODUCT_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <a href={href} className="hover:text-white transition-colors">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal links */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
              Légal
            </p>
            <ul className="space-y-2 text-sm">
              {LEGAL_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <a href={href} className="hover:text-white transition-colors">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-xs leading-relaxed">
              RestAssured ne fournit pas de conseil juridique.
              La transmission légale est effectuée par votre notaire.
            </p>
          </div>

        </div>

        <div className="mt-10 border-t border-slate-800 pt-6 text-xs text-slate-600">
          © 2026 SAS RestAssured. Tous droits réservés.
        </div>

      </div>
    </footer>
  );
}
