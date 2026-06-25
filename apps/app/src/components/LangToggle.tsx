"use client";

import { useLocale } from "next-intl";

// FR/EN switch — single gold pill showing the target language, matching the www
// LocaleSwitcher. Flips the NEXT_LOCALE cookie and reloads (next-intl resolves
// locale from it; localePrefix "never", so no URL change). `tone` adapts the
// text + focus-ring offset to dark (forest header) vs light (dashboard) surfaces.
export function LangToggle({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const locale = useLocale();
  const isEn = locale === "en";
  const dark = tone === "dark";

  function toggle() {
    const next = isEn ? "fr" : "en";
    document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=31536000`;
    window.location.reload();
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isEn ? "Passer en français" : "Switch to English"}
      className={`pointer-events-auto inline-flex h-7 w-10 items-center justify-center rounded-full text-[10px] font-bold tracking-widest transition-[opacity,transform] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 ${
        dark ? "focus-visible:ring-offset-[#0f1a0a]" : "focus-visible:ring-offset-[#faf8f2]"
      }`}
      style={{
        background: "rgba(196,160,80,0.15)",
        border: "0.5px solid rgba(196,160,80,0.35)",
        color: dark ? "rgba(232,217,176,0.75)" : "#8a6a1c",
      }}
    >
      {isEn ? "FR" : "EN"}
    </button>
  );
}
