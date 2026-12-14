import { defineConfig } from "@playwright/test";
import { E2E_PORT } from "./e2e/e2e-server.setup";

/**
 * Settings for the real-browser tests (accessibility and end to end). They run against the built
 * app served locally, in Chromium only.
 */
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/e2e-server.setup.ts",
  testMatch: "**/*.test.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  // Set PW_CHANNEL=chrome to use an installed Chrome instead of downloading Chromium.
  use: { baseURL: `http://localhost:${E2E_PORT}`, channel: process.env.PW_CHANNEL },
});
