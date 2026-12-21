import { defineConfig, devices } from "@playwright/test";

// Not 3000, so the tests never hit a development server by mistake.
const port = 3210;

export default defineConfig({
  testDir: "tests/browser",
  // Everything is local, so a slow test is a broken one.
  timeout: 10_000,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: { baseURL: `http://localhost:${port}` },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  // Serves the production build, so run `bun run build` first.
  webServer: {
    command: `bun run start --port ${port}`,
    wait: { stdout: /Ready in/ },
    timeout: 20_000,
    reuseExistingServer: false,
  },
});
