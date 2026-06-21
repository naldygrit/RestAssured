import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

async function redirects() {
  return [
    {
      source: "/:locale/vaults",
      destination: "/:locale/coffres",
      permanent: true,
    },
    {
      source: "/vaults",
      destination: "/coffres",
      permanent: true,
    },
  ];
}

const nextConfig: NextConfig = {
  // Pin the monorepo root so Turbopack skips lockfile inference and won't
  // adopt a stray parent lockfile as root. See vercel/next.js#92978.
  turbopack: {
    root: path.join(__dirname, "..", ".."),
  },
  redirects,
  transpilePackages: ["@restassured/ui", "@restassured/types"],
  experimental: {
    optimizePackageImports: ["@phosphor-icons/react"],
  },
  allowedDevOrigins: ["172.17.*.*", "172.18.*.*", "10.*.*.*"],
};

export default withNextIntl(nextConfig);
