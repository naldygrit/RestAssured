import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["fr", "en"],
  defaultLocale: "fr",
  localePrefix: "never",  // locale stored in NEXT_LOCALE cookie; no /en/ prefix in URLs
});
