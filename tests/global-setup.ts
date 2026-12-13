import { build, preview } from "astro";
import { PORT } from "./config";

let server: Awaited<ReturnType<typeof preview>> | undefined;

// Builds the app and serves it on the local Workers runtime (workerd) so tests
// observe real HTTP responses from the same runtime that production uses.
export async function setup() {
  await build({ logLevel: "warn" });
  server = await preview({ logLevel: "warn", server: { port: PORT } });
}

export async function teardown() {
  await server?.stop();
}
