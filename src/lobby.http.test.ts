import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { BASE } from "../tests/test-server.config";

/**
 * Requests the Lobby page from the local test server.
 *
 * @param init - Optional request settings, such as headers.
 * @returns The server's response.
 */
const get = (init?: RequestInit) => fetch(`${BASE}/`, init);

/**
 * Reads the single Set-Cookie header and splits it into its parts.
 *
 * @param res - A response expected to set exactly one cookie.
 * @returns The cookie name, value, the raw `name=value` pair, and its lower-cased flags.
 */
function sessionCookie(res: Response) {
  const setCookie = res.headers.getSetCookie();
  expect(setCookie).toHaveLength(1);
  const [pair, ...attrs] = setCookie[0].split(/;\s*/);
  const eq = pair.indexOf("=");
  return {
    name: pair.slice(0, eq),
    value: pair.slice(eq + 1),
    pair,
    flags: attrs.map((a) => a.toLowerCase()),
  };
}

/** What a valid session ID looks like: 256 bits of randomness as 43 base64url characters. */
const SESSION_VALUE = /^[A-Za-z0-9_-]{43}$/;

describe("Lobby page over HTTP", () => {
  it("renders the Lobby page", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).toContain("<h1");
    expect(html).toContain("Lobby");
  });

  describe("session cookie", () => {
    it("issues an opaque __Host- session cookie to a new visitor", async () => {
      const cookie = sessionCookie(await get());
      expect(cookie.name).toBe("__Host-sid");
      expect(cookie.value).toMatch(SESSION_VALUE);
      expect(cookie.flags).toContain("httponly");
      expect(cookie.flags).toContain("secure");
      expect(cookie.flags).toContain("samesite=lax");
      expect(cookie.flags).toContain("path=/");
      expect(cookie.flags.some((a) => a.startsWith("domain="))).toBe(false);
    });

    it("gives different visitors different session values", async () => {
      const a = sessionCookie(await get());
      const b = sessionCookie(await get());
      expect(a.value).not.toEqual(b.value);
    });

    it("keeps the same session across a refresh", async () => {
      const first = sessionCookie(await get());
      const second = await get({ headers: { cookie: first.pair } });
      expect(second.status).toBe(200);
      expect(second.headers.getSetCookie()).toHaveLength(0);
    });

    it("replaces a malformed session value with a well-formed new one", async () => {
      const bad = "not-a-valid-id";
      const cookie = sessionCookie(await get({ headers: { cookie: `__Host-sid=${bad}` } }));
      expect(cookie.value).not.toBe(bad);
      expect(cookie.value).toMatch(SESSION_VALUE);
    });
  });

  describe("security headers", () => {
    it("sends a Content-Security-Policy header with no unsafe sources", async () => {
      const csp = (await get()).headers.get("content-security-policy") ?? "";
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).toContain("default-src 'none'");
      expect(csp).toContain("script-src 'self'");
      expect(csp).not.toContain("unsafe-inline");
      expect(csp).not.toContain("unsafe-eval");
    });

    it("allows every inline script the page contains", async () => {
      const res = await get();
      const csp = res.headers.get("content-security-policy") ?? "";
      const html = await res.text();
      const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
        (m) => m[1],
      );
      expect(inline.length).toBeGreaterThan(0); // the island bootstrap is inline
      for (const body of inline) {
        const hash = createHash("sha256").update(body).digest("base64");
        expect(csp).toContain(`'sha256-${hash}'`);
      }
    });

    it("sends basic hardening headers", async () => {
      const res = await get();
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(res.headers.get("referrer-policy")).toBe("same-origin");
      expect(res.headers.get("permissions-policy")).toBe(
        "camera=(), microphone=(), geolocation=()",
      );
    });
  });

  describe("React island", () => {
    it("ships the island with its scripts reachable under the policy", async () => {
      const html = await (await get()).text();
      expect(html).toContain("<astro-island");
      const urls = [...html.matchAll(/(?:component-url|renderer-url)="([^"]+)"/g)].map((m) => m[1]);
      expect(urls.length).toBeGreaterThan(0);
      for (const url of urls) {
        const asset = await fetch(new URL(url, BASE));
        expect(asset.status).toBe(200);
        expect(asset.headers.get("content-type")).toContain("javascript");
      }
    });
    // Actual hydration needs a browser; it is checked by hand, see
    // docs/research/spike-01-findings.md.
  });
});
