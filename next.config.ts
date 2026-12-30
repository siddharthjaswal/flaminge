import type { NextConfig } from "next";

/** Which release this is. deploy/build.sh sets it, and without it nothing below does anything. */
const version = process.env.RELEASE_VERSION || undefined;

const nextConfig: NextConfig = {
  // Someone with a page open from before a release gets the new one the next time they go somewhere.
  deploymentId: version,
  env: { NEXT_PUBLIC_RELEASE: version ?? "" },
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
