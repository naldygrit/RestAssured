"use client";

import { useEffect } from "react";
import Link from "next/link";
import "./globals.css";

export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="fr">
      <body className="flex min-h-screen flex-col items-center justify-center gap-6 bg-ra-parchment px-4 py-16 text-center antialiased">
        <h1 className="text-2xl font-medium text-ra-forest" style={{ fontFamily: "Georgia, serif" }}>
          Une erreur est survenue
        </h1>
        <p className="max-w-sm text-sm text-ra-forest/70">
          Quelque chose s&apos;est mal passé. Réessayez, ou revenez à l&apos;accueil.
        </p>
        <div className="flex gap-3">
          <button
            onClick={() => unstable_retry()}
            className="rounded bg-ra-forest px-5 py-2.5 text-sm font-semibold text-ra-ivory hover:opacity-90"
          >
            Réessayer
          </button>
          <Link
            href="/"
            className="rounded border border-ra-forest/25 px-5 py-2.5 text-sm font-semibold text-ra-forest hover:bg-ra-forest/5"
          >
            Retour à l&apos;accueil
          </Link>
        </div>
      </body>
    </html>
  );
}
