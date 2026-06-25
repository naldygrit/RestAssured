import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["fr", "en"],
  defaultLocale: "fr",
  // No locale prefix in the URL — locale is resolved from the NEXT_LOCALE cookie
  // by next-intl's middleware (see proxy.ts). The LangToggle flips that cookie.
  localePrefix: "never",
});

export type AppLocale = (typeof routing.locales)[number];
