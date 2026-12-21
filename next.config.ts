import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Next.js loads this file both to build and to serve. Without `--bun` its CLI
// runs on Node without saying so.
if (!process.versions.bun) {
  throw new Error("This project builds and runs on Bun. Use the scripts in package.json.");
}

const nextConfig: NextConfig = {};

export default createNextIntlPlugin()(nextConfig);
