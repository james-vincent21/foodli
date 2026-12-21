import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Photo and ID uploads go through server actions; each file is still checked for size on upload.
    serverActions: { bodySizeLimit: "30mb" },
    proxyClientMaxBodySize: "30mb",
  },
  cacheComponents: true,
  partialPrefetching: true,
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
