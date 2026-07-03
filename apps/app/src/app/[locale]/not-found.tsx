"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@restassured/ui";

export default function NotFound() {
  const t = useTranslations("errors");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-ra-parchment px-4 py-16 text-center">
      <h1
        className="text-2xl font-medium text-ra-forest"
        style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}
      >
        {t("notFoundTitle")}
      </h1>
      <p className="max-w-sm text-sm text-ra-forest/70">{t("notFoundBody")}</p>
      <Button as={Link} href="/dashboard" tone="forest">
        {t("backHome")}
      </Button>
    </main>
  );
}
