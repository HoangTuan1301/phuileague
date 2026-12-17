import type { NextConfig } from "next";
import { existsSync } from "node:fs";

// Local: dùng chung file .env ở thư mục gốc monorepo
if (existsSync("../../.env")) process.loadEnvFile("../../.env");

const config: NextConfig = {
  transpilePackages: ["@sanbong/shared"],
  poweredByHeader: false,
  experimental: { optimizePackageImports: ["lucide-react"] },
};

export default config;
