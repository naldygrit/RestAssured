"use client";

import { useEffect } from "react";

/**
 * Registers the service worker in production.
 * Rendered once in RootLayout — no visible UI.
 */
export function PwaRegistrar() {
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      process.env.NODE_ENV === "production"
    ) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch((err) => console.warn("SW registration failed:", err));
    }
  }, []);

  return null;
}
