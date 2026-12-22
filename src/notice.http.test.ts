import { describe, expect, it } from "vitest";
import { BASE } from "../tests/test-server.config";
import {
  NOTICE_BODY,
  NOTICE_HEADLINE,
  TAKEDOWN_CONTACT_URL,
  TAKEDOWN_LINK_TEXT,
  TAKEDOWN_PATH,
} from "./legal/unofficial-notice.const";

/** Every kind of screen: the Home page, the design preview, the takedown page and a Lobby. */
const PAGES = ["/", "/design", "/takedown", "/lobby/ABC234"];

/**
 * Turns HTML into the plain words a reader sees.
 *
 * @param html - A page's HTML.
 * @returns The text with tags removed and spaces tidied.
 */
const textOf = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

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
    "is in the footer of %s, after the main content, so it never blocks play",
    async (path) => {
      const { status, html } = await page(path);
      expect(status).toBe(200);
      const footer = html.indexOf("<footer");
      expect(footer).toBeGreaterThan(html.indexOf("</main>"));
      expect(html.indexOf(NOTICE_HEADLINE)).toBeGreaterThan(footer);
    },
  );

  it.each(PAGES)("says whom it is not affiliated with, on %s", async (path) => {
    const { html } = await page(path);
    expect(textOf(html)).toContain(NOTICE_BODY);
  });

  it.each(PAGES)("links to the takedown page from %s", async (path) => {
    const { html } = await page(path);
    expect(html).toMatch(
      new RegExp(`<a[^>]+href="${TAKEDOWN_PATH}"[^>]*>[^<]*${TAKEDOWN_LINK_TEXT}`),
    );
  });

  it("does not cover the page: it is plain text in the footer, not a fixed or modal element", async () => {
    const { html } = await page("/");
    const footer = html.slice(html.indexOf("<footer"), html.indexOf("</footer>"));
    expect(footer).toContain(NOTICE_HEADLINE);
    expect(footer).not.toMatch(/role="(?:dialog|alertdialog)"|aria-modal|position:\s*fixed/);
  });
});

describe("screens with no page of their own", () => {
  it("shows the notice on the Not found page for a bad Lobby code, with a 404 status", async () => {
    const { status, html } = await page("/lobby/!!");
    expect(status).toBe(404);
    expect(html).toContain(NOTICE_HEADLINE);
    expect(textOf(html)).toContain("Lobby not found");
  });
});

describe("the takedown page", () => {
  it("gives a contact method a rights holder can use", async () => {
    const { html } = await page("/takedown");
    expect(html).toContain(`href="${TAKEDOWN_CONTACT_URL}"`);
  });

  it("says real names can be swapped for another data pack, and that no logos or photos are used", async () => {
    const { html } = await page("/takedown");
    const text = textOf(html);
    expect(text).toMatch(/swapped for another data pack/);
    expect(text).toMatch(/no logos, photos or likenesses/i);
  });

  it("says it waives no one's rights", async () => {
    const { html } = await page("/takedown");
    expect(textOf(html)).toMatch(/Nothing here waives anyone's rights/);
  });

  it("says the game is free, with no ads, sales or merchandise", async () => {
    const { html } = await page("/takedown");
    expect(textOf(html)).toMatch(/free to play and has no ads, sales or merchandise/);
  });

  it("tells a rights holder what to include and what happens next", async () => {
    const { html } = await page("/takedown");
    const text = textOf(html);
    expect(text).toMatch(/What to include/);
    expect(text).toMatch(/What happens next/);
  });

  it("has a single main heading and a link back home", async () => {
    const { html } = await page("/takedown");
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toMatch(/<a[^>]+href="\/"[^>]*>[^<]*Back to Home/);
  });
});
