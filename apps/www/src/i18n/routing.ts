import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["fr"],
  defaultLocale: "fr",
  localePrefix: "never", // No /fr/ prefix in URLs
});
