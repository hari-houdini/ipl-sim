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
    // Every client script loaded at the start (lazy chunks excluded), plus the inline scripts.
    const dir = ".cloudflare/output/v1/workers/default/assets/_astro";
    const files = readdirSync(dir).filter((f) => f.endsWith(".js"));
    // The Home page island is a different page, so it is not part of the Lobby page load either.
    // Chunks that another script loads with import("./x.js") (such as the Awards screen) are not part of the initial load.
    const lazy = new Set(
      files.flatMap((f) =>
        [
          ...readFileSync(join(dir, f), "utf8").matchAll(
            /import\(\s*["'`]\.\/([^"'`]+\.js)["'`]\s*\)/g,
          ),
        ].map((m) => m[1]),
      ),
    );
    const emitted = files
      .filter((f) => !lazy.has(f) && !f.startsWith("home-page."))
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
