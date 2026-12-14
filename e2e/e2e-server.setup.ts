import { build, preview } from "astro";

/** Port the built app is served on while the browser tests run. */
export const E2E_PORT = 4322;

/**
 * Runs once before the browser tests: builds the app and serves it locally on the Workers runtime.
 * Astro's own `preview` command detaches into the background, so it is started from code here.
 *
 * @returns A function Playwright calls at the end to stop the server.
 */
export default async function setup() {
  await build({ logLevel: "warn" });
  const server = await preview({ logLevel: "warn", server: { port: E2E_PORT } });
  return () => server.stop();
}
