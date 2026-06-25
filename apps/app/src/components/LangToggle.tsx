"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useTransition } from "react";

// FR/EN switch. Flips the NEXT_LOCALE cookie via next-intl navigation (no URL
// prefix). `tone` adapts to dark (forest header) vs light (dashboard) surfaces.
export function LangToggle({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  const active = tone === "dark" ? "#c4a050" : "#8a6a1c";
  const muted = tone === "dark" ? "rgba(232,217,176,0.45)" : "rgba(15,26,10,0.4)";

  function set(next: "fr" | "en") {
    if (next === locale) return;
    startTransition(() => router.replace(pathname, { locale: next }));
  }

  return (
    <div
      className="flex items-center gap-1.5 text-xs font-semibold"
      style={{ opacity: pending ? 0.5 : 1 }}
      aria-label="Langue / Language"
    >
      {(["fr", "en"] as const).map((lng, i) => (
        <span key={lng} className="flex items-center gap-1.5">
          {i > 0 && <span style={{ color: muted }} aria-hidden="true">/</span>}
          <button
            type="button"
            onClick={() => set(lng)}
            aria-pressed={locale === lng}
            className="uppercase tracking-wide transition-opacity hover:opacity-80"
            style={{ color: locale === lng ? active : muted }}
          >
            {lng}
          </button>
        </span>
      ))}
    </div>
  );
}
