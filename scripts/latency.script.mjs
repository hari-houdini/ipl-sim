// Repeatable latency check for the Lobby page.
// Local (workerd via `astro preview`):  pnpm measure:latency
// Deployed Worker:  TARGET_URL=https://<name>.<subdomain>.workers.dev/ pnpm measure:latency
// Wall time includes the HTTP round trip; it is NOT Cloudflare CPU time. For CPU time, read the
// Worker's metrics in the Cloudflare dashboard after the run. workerd does not enforce the free
// plan's 10 ms CPU limit locally.
import { build, preview } from "astro";

const PORT = 4398;
const TARGET = process.env.TARGET_URL;
const URL_ = TARGET ?? `http://localhost:${PORT}/`;
const WARMUP = 50;
const RUNS = 500;

if (!TARGET) await build({ logLevel: "error" });
const server = TARGET ? undefined : await preview({ logLevel: "error", server: { port: PORT } });
try {
  for (let i = 0; i < WARMUP; i++) await (await fetch(URL_)).text();
  const times = [];
  for (let i = 0; i < RUNS; i++) {
    const t = performance.now();
    await (await fetch(URL_)).text();
    times.push(performance.now() - t);
  }
  times.sort((a, b) => a - b);
  /**
   * Picks the time that fraction `p` of requests were faster than (a percentile).
   *
   * @param {number} p - A fraction from 0 to 1, for example 0.99 for p99.
   * @returns {string} That time in milliseconds, to one decimal place.
   */
  const q = (p) => times[Math.floor(p * (times.length - 1))].toFixed(1);
  console.log(
    `n=${RUNS} p50=${q(0.5)}ms p95=${q(0.95)}ms p99=${q(0.99)}ms max=${times.at(-1).toFixed(1)}ms`,
  );
} finally {
  await server?.stop();
}
