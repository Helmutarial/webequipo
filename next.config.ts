import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "standalone",
  outputFileTracingIncludes: { "/api/biblioteca/*": ["./resources/biblioteca/*.pdf", "./resources/biblioteca/*/*.jpg"] },
};

export default nextConfig;
