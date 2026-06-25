import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

// Locale-aware navigation. With localePrefix "never", router.replace(pathname,
// { locale }) flips the NEXT_LOCALE cookie and refreshes — no URL prefix change.
export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);
