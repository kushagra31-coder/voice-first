import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone server for Docker; trace from the monorepo root so workspace deps are included.
  // NEXT_EXPORT=1 builds a plain static site (Cloudflare Pages) into apps/web/out.
  output: process.env.NEXT_EXPORT ? "export" : "standalone",
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: ["@app/shared"],
  // PPR features are not available in static export mode.
  ...(process.env.NEXT_EXPORT ? {} : { cacheComponents: true, partialPrefetching: true }),
  turbopack: {
    root: path.join(__dirname, "../.."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
