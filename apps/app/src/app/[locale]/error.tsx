"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@restassured/ui";

export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  const t = useTranslations("errors");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-ra-parchment px-4 py-16 text-center">
      <h1
        className="text-2xl font-medium text-ra-forest"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
      >
        {t("errorTitle")}
      </h1>
      <p className="max-w-sm text-sm text-ra-forest/70">{t("errorBody")}</p>
      <div className="flex gap-3">
        <Button tone="forest" onClick={() => unstable_retry()}>
          {t("retry")}
        </Button>
        <Button as={Link} href="/dashboard" variant="bordered" tone="forest">
          {t("backHome")}
        </Button>
      </div>
    </main>
  );
}
