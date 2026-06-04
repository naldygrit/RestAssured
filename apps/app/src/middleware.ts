import { NextRequest, NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";

const intlMiddleware = createIntlMiddleware(routing);

const PUBLIC_PATHS = [
  /^\/(?:fr\/)?connexion$/,
  /^\/api\//,
  /^\/_next\//,
  /^\/favicon\.ico$/,
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Let public paths through without auth check
  if (PUBLIC_PATHS.some((re) => re.test(pathname))) {
    return intlMiddleware(request);
  }

  // Auth check: look for the HttpOnly refresh cookie as a proxy for an active
  // session. The actual access token lives in-memory in the client — we can't
  // read it here. The cookie name matches Django SimpleJWT's default.
  const hasSession = request.cookies.has("refresh_token");

  if (!hasSession) {
    const loginUrl = new URL("/fr/connexion", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: [
    // Match all paths except static files and Next.js internals
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
