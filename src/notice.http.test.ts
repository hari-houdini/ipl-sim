import { describe, expect, it } from "vitest";
import { BASE } from "../tests/test-server.config";

/** Every kind of screen: the Home page, the design preview, the takedown page and a Lobby. */
const PAGES = ["/", "/design", "/takedown", "/lobby/ABC234"];

/**
 * Fetches a page from the local test server as text.
 *
 * @param path - The address path, such as "/takedown".
 * @returns The status and the HTML.
 */
async function page(path: string) {
  const response = await fetch(`${BASE}${path}`);
  return { status: response.status, html: await response.text() };
}

describe("the unofficial fan project notice", () => {
  it.each(PAGES)(
    "is on %s, before the main content, so it is seen without blocking play",
    async (path) => {
      const { status, html } = await page(path);
      expect(status).toBe(200);
      const notice = html.indexOf("Unofficial fan project");
      expect(notice).toBeGreaterThan(-1);
      expect(notice).toBeLessThan(html.indexOf("<main"));
    },
  );

  it.each(PAGES)("says whom it is not affiliated with, on %s", async (path) => {
    const { html } = await page(path);
    const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(text).toMatch(
      /Not affiliated with, endorsed by or connected to the IPL, the BCCI, any franchise or any player/,
    );
  });

  it.each(PAGES)("links to the takedown page from %s", async (path) => {
    const { html } = await page(path);
    expect(html).toMatch(/<a[^>]+href="\/takedown"[^>]*>[^<]*Takedown and data/);
  });

  it("does not cover the page: it is plain text in the header, not a fixed or modal element", async () => {
    const { html } = await page("/");
    const header = html.slice(html.indexOf("<header"), html.indexOf("</header>"));
    expect(header).toContain("Unofficial fan project");
    expect(header).not.toMatch(/role="(?:dialog|alertdialog)"|aria-modal|position:\s*fixed/);
  });
});

describe("the takedown page", () => {
  it("gives a contact method a rights holder can use", async () => {
    const { html } = await page("/takedown");
    expect(html).toMatch(
      /<a[^>]+href="https:\/\/github\.com\/hari-houdini\/ipl-sim\/issues\/new[^"]*"/,
    );
  });

  it("says real names can be swapped for another data pack, and that no logos or photos are used", async () => {
    const { html } = await page("/takedown");
    const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(text).toMatch(/swapped for another data pack/);
    expect(text).toMatch(/no logos, photos or likenesses/i);
  });

  it("says the game is free, with no ads, sales or merchandise", async () => {
    const { html } = await page("/takedown");
    expect(html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).toMatch(
      /free to play and has no ads, sales or merchandise/,
    );
  });

  it("tells a rights holder what to include and what happens next", async () => {
    const { html } = await page("/takedown");
    const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(text).toMatch(/What to include/);
    expect(text).toMatch(/What happens next/);
  });

  it("has a single main heading and a link back home", async () => {
    const { html } = await page("/takedown");
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toMatch(/<a[^>]+href="\/"[^>]*>[^<]*Back to Home/);
  });
});
