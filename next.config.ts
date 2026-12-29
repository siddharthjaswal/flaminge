import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // deploy/ship.sh sets this to get a self-contained server. `pnpm start` needs it off.
  output: process.env.STANDALONE ? "standalone" : undefined,
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  // Photos are shrunk in the browser before upload, so nothing honest is bigger than this.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
