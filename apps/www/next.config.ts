import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@restassured/ui", "@restassured/types"],
};

export default nextConfig;
