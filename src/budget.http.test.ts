import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { BASE } from "../tests/test-server.config";

/** Spec limit for initial JavaScript: 150 KB gzipped. */
const BUDGET_BYTES = 150 * 1000;

/**
 * Measures how big data is after gzip compression, which is what visitors actually download.
 *
 * @param data - The file or script text.
 * @returns Size in bytes at maximum compression.
 */
const gz = (data: string | Buffer) => gzipSync(data, { level: 9 }).length;

describe("initial JavaScript budget", () => {
  it("stays under 150 KB gzipped for the Lobby page", async () => {
    // Upper bound: every client script the build emitted, plus the inline scripts.
    const dir = ".cloudflare/output/v1/workers/default/assets/_astro";
    const emitted = readdirSync(dir)
      .filter((f) => f.endsWith(".js"))
      .map((f) => gz(readFileSync(join(dir, f))));
    const html = await (await fetch(`${BASE}/`)).text();
    const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
      (m) => gz(m[1]),
    );
    const total = [...emitted, ...inline].reduce((a, b) => a + b, 0);
    expect(emitted.length).toBeGreaterThan(0);
    expect(total).toBeLessThan(BUDGET_BYTES);
  });

  it("does not ship Zod to the browser", () => {
    const dir = ".cloudflare/output/v1/workers/default/assets/_astro";
    const files = readdirSync(dir).filter((f) => f.endsWith(".js"));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      // Zod's runtime error class and its issue codes are unmistakable.
      expect(readFileSync(join(dir, f), "utf8")).not.toMatch(/ZodError|\$ZodType/);
    }
  });
});
