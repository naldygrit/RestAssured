import { NextRequest, NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";

const intlMiddleware = createIntlMiddleware(routing);

const PUBLIC_PATHS = [
  /^\/$/,
  /^\/connexion$/,
  /^\/commencer$/, // public recommendation wizard (pre-auth funnel entry)
  /^\/api\//,
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // API paths bypass i18n entirely — fall through to rewrites config.
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // Let public paths through without auth check
  if (PUBLIC_PATHS.some((re) => re.test(pathname))) {
    return intlMiddleware(request);
  }

  // Auth check: look for the HttpOnly refresh cookie as a proxy for an active
  // session. The actual access token lives in-memory in the client — we can't
  // read it here. Django sets this cookie on login (see api/core/api_views.py
  // CookieTokenObtainPairView); in production it must be scoped to the parent
  // domain so this subdomain can read it.
  const hasSession = request.cookies.has("refresh_token");

  if (!hasSession) {
    const loginUrl = new URL("/connexion", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: [
    // Run on app routes only — skip Next.js internals and any file with an
    // extension (sw.js, manifest.webmanifest, icons/*, favicon.ico, etc.).
    "/((?!_next/|.*\\.).*)",
  ],
};
