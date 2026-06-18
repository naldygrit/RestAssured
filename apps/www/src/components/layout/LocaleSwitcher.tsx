"use client";

import { useLocale } from "next-intl";

export function LocaleSwitcher() {
  const locale = useLocale();
  const isEn = locale === "en";

  function toggle() {
    const next = isEn ? "fr" : "en";
    document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=31536000`;
    window.location.reload();
  }

  return (
    <button
      onClick={toggle}
      aria-label={isEn ? "Passer en français" : "Switch to English"}
      className="pointer-events-auto inline-flex items-center justify-center h-7 w-10 rounded-full text-[10px] font-bold tracking-widest transition-[opacity,transform] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a]"
      style={{
        background: "rgba(196,160,80,0.15)",
        border: "0.5px solid rgba(196,160,80,0.35)",
        color: "rgba(232,217,176,0.75)",
      }}
    >
      {isEn ? "FR" : "EN"}
    </button>
  );
}
