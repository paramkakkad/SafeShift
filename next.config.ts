import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental:
    process.platform === "win32"
      ? {
          // Avoid Turbopack child-process loopback TCP EACCES errors on Windows + Node 26
          turbopackPluginRuntimeStrategy: "forceWorkerThreads",
        }
      : {},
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
