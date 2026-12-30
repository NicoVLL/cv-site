import { defineConfig, devices } from "@playwright/test";

// Not the Site's, so both can be tested at once.
const port = 3220;

export default defineConfig({
  testDir: "tests/browser",
  // Everything is local, so a slow test is a broken one.
  timeout: 10_000,
  forbidOnly: !!process.env.CI,
  // More browsers at once take as long, and starting them all makes the first tests slow.
  workers: process.env.CI ? undefined : 4,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${port}`,
    actionTimeout: 3_000,
    // Nothing here talks to Google or to anyone else.
    launchOptions: { args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost"] },
  },
  projects: [
    { name: "setup", testMatch: "*.setup.ts", use: devices["Desktop Chrome"] },
    { name: "chromium", dependencies: ["setup"], use: devices["Desktop Chrome"] },
  ],
  // Serves the production build, so run `bun run build` first.
  webServer: {
    command: "bun tests/server/serve.ts",
    env: { PORT: String(port) },
    wait: { stdout: /Ready in/ },
    timeout: 40_000,
    reuseExistingServer: false,
  },
});
