import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { BASE } from "../tests/test-server.config";

/**
 * Fetches a page and gathers its HTML, response headers and all the CSS it uses.
 *
 * @param path - The page path, such as `/design`.
 * @returns The HTML, the headers and the combined CSS text.
 */
async function load(path: string) {
  const response = await fetch(`${BASE}${path}`);
  const html = await response.text();
  const doc = new JSDOM(html).window.document;
  let css = [...doc.querySelectorAll("style")].map((style) => style.textContent).join("\n");
  for (const link of doc.querySelectorAll('link[rel="stylesheet"]')) {
    css += `\n${await (await fetch(new URL(link.getAttribute("href") ?? "", BASE))).text()}`;
  }
  return { html, doc, css, headers: response.headers };
}

describe("glass tiers", () => {
  it("names a panel tier and a raised tier, each with blur, tint, border and shadow", async () => {
    const { css } = await load("/design");
    for (const tier of ["panel", "raised"]) {
      for (const part of ["blur", "tint", "border", "shadow"]) {
        expect(css, `--glass-${tier}-${part}`).toContain(`--glass-${tier}-${part}`);
      }
    }
  });

  it("keeps an opaque surface for every case where glass cannot be used", async () => {
    const { css } = await load("/design");
    expect(css).toMatch(/@supports[^{]*backdrop-filter/);
    expect(css).toMatch(/prefers-reduced-transparency/);
    expect(css).toMatch(/prefers-contrast/);
    expect(css).toMatch(/forced-colors/);
  });
});

describe("fonts", () => {
  it("serves the three families from the site's own origin as woff2 only", async () => {
    const { css } = await load("/design");
    for (const family of ["Barlow Condensed", "Barlow", "Lora"]) {
      expect(css, family).toContain(family);
    }
    const sources = [...css.matchAll(/url\(([^)]+)\)/g)].map((match) => match[1]);
    const fontSources = sources.filter((source) => /font|woff/i.test(source));
    expect(fontSources.length).toBeGreaterThan(0);
    for (const source of fontSources) {
      expect(source).not.toMatch(/^["']?https?:/);
      expect(source).toMatch(/\.woff2/);
    }
    expect(css).not.toMatch(/\.woff["')]|\.ttf|\.eot/);
  });

  it("preloads only the fonts the first screen needs", async () => {
    const { doc } = await load("/");
    const preloads = doc.querySelectorAll('link[rel="preload"][as="font"]');
    expect(preloads.length).toBeGreaterThan(0);
    expect(preloads.length).toBeLessThanOrEqual(2);
  });

  it("lets the content security policy load fonts from the site's own origin only", async () => {
    const { headers } = await load("/design");
    const policy = headers.get("content-security-policy") ?? "";
    expect(policy).toMatch(/font-src 'self'(;|$)/);
  });

  it("uses tabular figures for live numbers", async () => {
    const { css } = await load("/design");
    expect(css).toMatch(/tabular-nums/);
  });
});

describe("shell", () => {
  it("asks browsers to scale text with the system setting", async () => {
    const { doc } = await load("/");
    expect(doc.querySelector('meta[name="text-scale"]')?.getAttribute("content")).toBe("scale");
  });

  it("never sets the root font size", async () => {
    const { css } = await load("/");
    expect(css).not.toMatch(/(^|[},\s])(html|:root)\s*\{[^}]*font-size/);
  });

  it("caps the app container at 1200 pixels and centres it", async () => {
    const { css } = await load("/");
    expect(css).toMatch(/--app-width:\s*1200px/);
    expect(css).toMatch(/\.shell-main\s*\{[^}]*max-width:\s*var\(--app-width\)/);
    expect(css).toMatch(/\.shell-main\s*\{[^}]*margin:\s*0 auto/);
  });

  it("offers a Pause motion toggle, and nothing to pause announcements", async () => {
    const { doc } = await load("/");
    const toggle = doc.querySelector("[data-motion-toggle]");
    expect(toggle?.tagName).toBe("BUTTON");
    expect(toggle?.getAttribute("aria-pressed")).toMatch(/true|false/);
    expect(toggle?.getAttribute("aria-label")).toMatch(/Pause motion|Resume motion/);
    expect(toggle?.querySelector("svg")).not.toBeNull();
    expect(doc.body.textContent).not.toMatch(/Pause announcements/);
  });

  it("keeps the unofficial notice on every screen", async () => {
    for (const path of ["/", "/design", "/takedown"]) {
      const { doc } = await load(path);
      expect(doc.querySelector("footer")?.textContent, path).toMatch(/Unofficial fan project/);
    }
  });
});

describe("motion set", () => {
  it("names enter, press, button sheen, live pulse, value change and phase change", async () => {
    const { css } = await load("/design");
    for (const name of ["enter", "sheen", "live-pulse", "value-change", "phase-change"]) {
      expect(css, name).toMatch(new RegExp(`@keyframes\\s+${name}\\b`));
    }
  });

  it("stops continuous motion when the visitor pauses it, and under reduced motion", async () => {
    const { css } = await load("/design");
    expect(css).toMatch(/data-motion=["']?paused/);
    expect(css).toMatch(/prefers-reduced-motion/);
  });

  it("never flashes faster than three times a second", async () => {
    const { css } = await load("/design");
    // Every infinite animation must take at least a second per cycle.
    for (const match of css.matchAll(/animation:[^;}]*?(\d*\.?\d+)(ms|s)[^;}]*infinite/g)) {
      const seconds = match[2] === "ms" ? Number(match[1]) / 1000 : Number(match[1]);
      expect(seconds).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("gallery", () => {
  it("shows every new primitive", async () => {
    const { doc } = await load("/design");
    for (const selector of [
      ".glass-panel",
      ".glass-raised",
      ".button",
      ".button-secondary",
      ".button-quiet",
      ".field input",
      ".field select",
      "[data-franchise]",
      '[role="alert"]',
    ]) {
      expect(doc.querySelector(selector), selector).not.toBeNull();
    }
  });

  it("labels every control", async () => {
    const { doc } = await load("/design");
    for (const control of doc.querySelectorAll(".field input, .field select")) {
      expect(doc.querySelector(`label[for="${control.id}"]`), control.id).not.toBeNull();
    }
  });
});
