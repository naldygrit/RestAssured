import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["fr", "en"],
  defaultLocale: "fr",
  localePrefix: "as-needed", // fr at /, en at /en/
  localeDetection: false,    // don't auto-detect from Accept-Language; URL is the only source of truth
});
