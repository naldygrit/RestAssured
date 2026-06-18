"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";

export function LocaleSwitcher() {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const isEn = pathname === "/en" || pathname.startsWith("/en/");

  function toggle() {
    let target: string;
    if (isEn) {
      target = pathname.replace(/^\/en/, "") || "/";
    } else {
      target = `/en${pathname}`;
    }
    startTransition(() => router.push(target));
  }

  return (
    <button
      onClick={toggle}
      disabled={isPending}
      aria-label={isEn ? "Passer en français" : "Switch to English"}
      className="pointer-events-auto inline-flex items-center justify-center h-7 w-10 rounded-full text-[10px] font-bold tracking-widest transition-[opacity,transform] duration-100 hover:opacity-90 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ra-amber focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1a0a] disabled:opacity-40"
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
