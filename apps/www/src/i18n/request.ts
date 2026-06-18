import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

type Locale = (typeof routing.locales)[number];

// Static import map required by Turbopack — no dynamic template literals
const loaders: Record<Locale, () => Promise<{ default: Record<string, unknown> }>> = {
  fr: () => import("../messages/fr.json"),
  en: () => import("../messages/en.json"),
};

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = (await requestLocale) as Locale | undefined;
  if (!locale || !(routing.locales as readonly string[]).includes(locale)) {
    locale = routing.defaultLocale as Locale;
  }
  const messages = (await loaders[locale]()).default;
  return { locale, messages };
});
