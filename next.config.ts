import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false, // Keep the bottom-left map controls accessible locally.
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
