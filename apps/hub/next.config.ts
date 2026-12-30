import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Next.js loads this file both to build and to serve. Without `--bun` its CLI
// runs on Node without saying so.
if (!process.versions.bun) {
  throw new Error("This project builds and runs on Bun. Use the scripts in package.json.");
}

const nextConfig: NextConfig = {
  // No other page can show the Hub inside it and trick a Member into touching
  // something, nor can injected text change where links lead or load a plugin.
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'none'; object-src 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    },
  ],
};

export default createNextIntlPlugin()(nextConfig);
