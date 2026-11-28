import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le badge de dev de Next masquait le bas de l'écran.
  devIndicators: false,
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
