import Link from "next/link";
import { getTranslations } from "next-intl/server";

const PARTICULIERS_HREFS = [
  { href: "/coffres#solo",           key: "solo"   },
  { href: "/coffres#a-deux",         key: "adeux"  },
  { href: "/coffres#proche-protege", key: "proche" },
] as const;

const PRO_HREFS = [
  { href: "/notaires",         key: "notaires" },
  { href: "/partenaires/mjpm", key: "mjpm"     },
] as const;

const COMPANY_HREFS = [
  { href: "/equipe", key: "equipe" },
] as const;

const LEGAL_HREFS = [
  { href: "/mentions-legales",             key: "mentions" },
  { href: "/conditions-generales",         key: "cgu" },
  { href: "/politique-de-confidentialite", key: "privacy" },
] as const;

const CHIPS = [
  { label: "FCDDV",     style: { color: "rgba(var(--band-border),0.5)", border: "0.5px solid rgba(var(--band-border),0.22)" } },
  { label: "Plénitude", style: { color: "rgba(var(--band-border),0.5)", border: "0.5px solid rgba(var(--band-border),0.22)" } },
  { label: "SAS",       style: { color: "rgba(14,165,233,0.5)", border: "0.5px solid rgba(14,165,233,0.2)" } },
] as const;

export async function Footer() {
  const t = await getTranslations("footer");

  return (
    <footer data-theme="dark" style={{ background: "var(--band-bg)", borderTop: "0.5px solid rgba(var(--band-border),0.2)" }}>
      <div className="px-6 py-14 sm:px-10 lg:px-16">

        <div className="grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr]">

          {/* Brand column */}
          <div className="col-span-2 md:col-span-3 lg:col-span-1">
            <p
              className="text-base font-semibold"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif", color: "var(--band-logo)", letterSpacing: "0.04em" }}
            >
              Rest<span style={{ color: "#c4a050" }}>Assured</span>
            </p>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: "rgba(var(--band-text),0.55)" }}>
              {t("tagline")}
            </p>
            <p className="mt-4 text-xs" style={{ color: "rgba(var(--band-text),0.3)" }}>
              {t("address")}
              <br />
              {t("incubator")}
            </p>
            <Link href="/decouvrir" className="mt-4 inline-block text-sm font-medium transition-opacity hover:opacity-80" style={{ color: "var(--ra-amber)" }}>
              {t("decouvrir")} →
            </Link>
          </div>

          {/* Particuliers links */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest"
              style={{ color: "rgba(var(--band-text),0.3)" }}>
              {t("particuliersLabel")}
            </p>
            <ul className="space-y-2 text-sm" style={{ color: "rgba(var(--band-text),0.5)" }}>
              {PARTICULIERS_HREFS.map(({ href, key }) => (
                <li key={href}>
                  <a href={href} className="band-link">
                    {t(key)}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Professionnels links */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest"
              style={{ color: "rgba(var(--band-text),0.3)" }}>
              {t("proLabel")}
            </p>
            <ul className="space-y-2 text-sm" style={{ color: "rgba(var(--band-text),0.5)" }}>
              {PRO_HREFS.map(({ href, key }) => (
                <li key={href}>
                  <a href={href} className="band-link">
                    {t(key)}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Company links */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest"
              style={{ color: "rgba(var(--band-text),0.3)" }}>
              {t("companyLabel")}
            </p>
            <ul className="space-y-2 text-sm" style={{ color: "rgba(var(--band-text),0.5)" }}>
              {COMPANY_HREFS.map(({ href, key }) => (
                <li key={href}>
                  <a href={href} className="band-link">
                    {t(key)}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal links */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest"
              style={{ color: "rgba(var(--band-text),0.3)" }}>
              {t("legalLabel")}
            </p>
            <ul className="space-y-2 text-sm" style={{ color: "rgba(var(--band-text),0.5)" }}>
              {LEGAL_HREFS.map(({ href, key }) => (
                <li key={href}>
                  <a href={href} className="band-link">
                    {t(key)}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-xs leading-relaxed" style={{ color: "rgba(var(--band-text),0.35)" }}>
              {t("disclaimer")}
            </p>
          </div>

        </div>

        <div
          className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t pt-6"
          style={{ borderColor: "rgba(var(--band-border),0.2)" }}
        >
          <p className="text-xs" style={{ color: "rgba(var(--band-text),0.3)" }}>
            {t("copyright")}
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
