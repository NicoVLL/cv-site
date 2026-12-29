import { defineConfig, devices } from "@playwright/test";

// Not the Site's, so both can be tested at once.
const port = 3220;

export default defineConfig({
  testDir: "tests",
  // Everything is local, so a slow test is a broken one.
  timeout: 10_000,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: { baseURL: `http://localhost:${port}` },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  // Serves the production build, so run `bun run build` first.
  webServer: {
    command: `bun --bun next start --port ${port}`,
    wait: { stdout: /Ready in/ },
    timeout: 20_000,
    reuseExistingServer: false,
  },
});
