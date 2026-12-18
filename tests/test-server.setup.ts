import { build, preview } from "astro";
import { PORT } from "./test-server.config";

let server: Awaited<ReturnType<typeof preview>> | undefined;

/**
 * Runs once before all tests: builds the app and serves it on the local Workers runtime
 * (workerd), so tests see real HTTP responses from the same runtime production uses.
 */
export async function setup() {
  // Vitest sets NODE_ENV to "test", which makes Astro bundle React's development build (about twice the size).
  // Build the way production does, so the JavaScript budget test measures what visitors actually download.
  process.env.NODE_ENV = "production";
  await build({ logLevel: "warn" });
  server = await preview({ logLevel: "warn", server: { port: PORT } });
}

/** Runs once after all tests: stops the local server this setup started. */
export async function teardown() {
  await server?.stop();
}
