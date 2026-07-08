import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// Server-side proxy target for the /api/* rewrites below. The browser only ever
// calls same-origin /api/* (no CORS, first-party cookie); Next rewrites those to
// Django server-side. DJANGO_ORIGIN lets prod point at the internal backend
// address; dev falls back to localhost:8000 so nothing local changes.
const DJANGO_ORIGIN = process.env.DJANGO_ORIGIN ?? "http://localhost:8000";

const nextConfig: NextConfig = {
  // Pin the monorepo root so Turbopack skips lockfile inference and won't
  // adopt a stray parent lockfile as root. See vercel/next.js#92978.
  turbopack: {
    root: path.join(__dirname, "..", ".."),
  },
  transpilePackages: ["@restassured/ui", "@restassured/types", "@restassured/crypto"],
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      // With trailing slash (Django canonical form)
      {
        source: "/api/:path*/",
        destination: `${DJANGO_ORIGIN}/api/:path*/`,
      },
      // Without trailing slash — forward as-is (APPEND_SLASH=False in Django)
      {
        source: "/api/:path*",
        destination: `${DJANGO_ORIGIN}/api/:path*`,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
