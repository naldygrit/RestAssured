"use client";

import { useEffect, useState } from "react";

/**
 * Shows a one-time install prompt on iOS Safari per SPEC §7.5.
 * iOS doesn't trigger the native beforeinstallprompt event, so we
 * detect the platform and render instructions manually.
 * Dismissed state is stored in sessionStorage (reappears on new tab).
 */
export function IosInstallBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const isStandalone =
      (navigator as { standalone?: boolean }).standalone === true ||
      window.matchMedia("(display-mode: standalone)").matches;
    const isIos =
      /iphone|ipad|ipod/i.test(navigator.userAgent) && !isStandalone;
    const dismissed = sessionStorage.getItem("ios-install-dismissed");

    // Client-only platform detection must run in an effect (navigator/sessionStorage
    // are unavailable during SSR), so this one-time setState is intentional.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isIos && !dismissed) setVisible(true);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl bg-ra-forest p-4 shadow-2xl text-white text-sm">
      <button
        onClick={() => {
          sessionStorage.setItem("ios-install-dismissed", "1");
          setVisible(false);
        }}
        className="absolute right-3 top-3 text-slate-400 hover:text-white"
        aria-label="Fermer"
      >
        ✕
      </button>
      <p className="font-semibold">Installer l'application</p>
      <p className="mt-1 text-slate-300">
        Appuyez sur{" "}
        <span className="font-medium text-white">Partager</span>
        {" "}↗ puis{" "}
        <span className="font-medium text-white">
          « Sur l'écran d'accueil »
        </span>{" "}
        pour installer RestAssured.
      </p>
    </div>
  );
}
