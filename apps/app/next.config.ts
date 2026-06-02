import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  transpilePackages: ["@restassured/ui", "@restassured/types", "@restassured/crypto"],
};

export default withNextIntl(nextConfig);
