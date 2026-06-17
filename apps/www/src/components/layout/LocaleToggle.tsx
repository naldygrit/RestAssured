"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";

export function LocaleToggle({ className }: { className?: string }) {
  const locale = useLocale();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const savedScroll = useRef(0);
  const bodyLocked = useRef(false);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  // Fires only when locale actually changes (RSC committed) — reliable unlock point
  useEffect(() => {
    if (!bodyLocked.current) return;
    const y = savedScroll.current;
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.width = "";
    document.body.style.paddingRight = "";
    window.scrollTo(0, y);
    bodyLocked.current = false;
    setIsLoading(false);
  }, [locale]);

  // Safety: unlock if component unmounts while locked
  useEffect(() => {
    return () => {
      if (bodyLocked.current) {
        document.body.style.position = "";
        document.body.style.top = "";
        document.body.style.width = "";
        document.body.style.paddingRight = "";
      }
    };
  }, []);

  function switchLocale() {
    if (isLoading) return;
    const y = window.scrollY;
    savedScroll.current = y;
    bodyLocked.current = true;
    setIsLoading(true);
    // Compensate for scrollbar width so layout doesn't shift when body is fixed
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.position = "fixed";
    document.body.style.top = `-${y}px`;
    document.body.style.width = "100%";
    if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`;
    const next = locale === "fr" ? "en" : "fr";
    document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=31536000; SameSite=Lax`;
    router.refresh();
  }

  const label = locale === "fr" ? "EN" : "FR";

  return (
    <button
      onClick={switchLocale}
      disabled={isLoading}
      aria-label={locale === "fr" ? "Switch to English" : "Passer en français"}
      className={
        className ??
        "pointer-events-auto inline-flex items-center justify-center h-7 w-10 rounded-full text-[10px] font-bold tracking-widest transition-[opacity,transform] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a] disabled:opacity-40"
      }
      style={{
        background: "rgba(196,160,80,0.15)",
        border: "0.5px solid rgba(196,160,80,0.35)",
        color: "rgba(232,217,176,0.75)",
      }}
    >
      {label}
    </button>
  );
}
