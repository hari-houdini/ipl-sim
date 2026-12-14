import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    globalSetup: ["tests/test-server.setup.ts"],
    testTimeout: 20_000,
    hookTimeout: 180_000,
  },
});
