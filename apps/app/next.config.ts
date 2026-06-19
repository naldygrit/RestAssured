import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  transpilePackages: ["@restassured/ui", "@restassured/types", "@restassured/crypto"],
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      // With trailing slash (Django canonical form)
      {
        source: "/api/:path*/",
        destination: "http://localhost:8000/api/:path*/",
      },
      // Without trailing slash — forward as-is (APPEND_SLASH=False in Django)
      {
        source: "/api/:path*",
        destination: "http://localhost:8000/api/:path*",
      },
    ];
  },
};

export default withNextIntl(nextConfig);
