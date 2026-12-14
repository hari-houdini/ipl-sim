import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.ts"],
    globalSetup: ["tests/test-server.setup.ts"],
    testTimeout: 20_000,
    hookTimeout: 180_000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // Test code, and files with nothing to run in-process (see ADR 0006). Add only with a reason.
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/**/*.harness.ts",
        "src/server/data-pack/dev-pack.const.ts",
        "src/middleware.ts", // Astro glue only; logic is in tested services
      ],
      thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 },
    },
  },
});
