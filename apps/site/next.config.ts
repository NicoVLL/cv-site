import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Next.js loads this file both to build and to serve. Without `--bun` its CLI
// runs on Node without saying so.
if (!process.versions.bun) {
  throw new Error("This project builds and runs on Bun. Use the scripts in package.json.");
}

const nextConfig: NextConfig = {
  experimental: {
    // app/not-found.tsx would be part of every page, and reading the visitor's
    // language there would stop /es and /en from being generated at build time.
    globalNotFound: true,
  },
};

export default createNextIntlPlugin()(nextConfig);
