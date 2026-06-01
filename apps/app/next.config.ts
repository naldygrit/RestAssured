import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Transpile workspace packages that ship TypeScript source directly.
  transpilePackages: ["@restassured/ui", "@restassured/types", "@restassured/crypto"],
};

export default nextConfig;
