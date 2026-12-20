import axe from "axe-core";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { BASE } from "../tests/test-server.config";
import { ACCENTED_FRANCHISE_CODES } from "./design/franchise-accents.const";

/**
 * Fetches a page and returns its HTML together with all the CSS it uses
 * (inline style tags and linked stylesheets).
 *
 * @param path - The page path, such as `/design`.
 * @returns The page HTML and the combined CSS text.
 */
async function load(path: string) {
  const html = await (await fetch(`${BASE}${path}`)).text();
  const doc = new JSDOM(html).window.document;
  let css = [...doc.querySelectorAll("style")].map((s) => s.textContent).join("\n");
  for (const link of doc.querySelectorAll('link[rel="stylesheet"]')) {
    css += `\n${await (await fetch(new URL(link.getAttribute("href") ?? "", BASE))).text()}`;
  }
  return { html, css };
}

/**
 * Reads a CSS custom property's colour value from the combined stylesheet.
 *
 * @param css - The stylesheet text.
 * @param name - The property name without the leading dashes, such as `color-bg`.
 * @returns The colour as a six-digit `#rrggbb` value, such as `#0b0f1a`.
 * @throws If the property is missing or is not a `#rrggbb` colour.
 */
function token(css: string, name: string): string {
  const match = css.match(new RegExp(`--${name}:\\s*#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\\b`));
  if (!match) throw new Error(`token --${name} not found`);
  const hex = match[1];
  // The build shortens colours such as #ffffff to #fff; expand them back.
  return `#${hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex}`;
}

/**
 * Computes the WCAG relative luminance of a `#rrggbb` colour.
 *
 * @param hex - The colour.
 * @returns A number from 0 (black) to 1 (white).
 */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Computes the WCAG contrast ratio between two colours.
 *
 * @param a - One colour as `#rrggbb`.
 * @param b - The other colour as `#rrggbb`.
 * @returns The ratio, from 1 to 21.
 */
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Where the red, green and blue pairs start inside a `#rrggbb` string. */
const HEX_CHANNEL_STARTS = [1, 3, 5];

/** A colour channel is written with two hex digits. */
const HEX_DIGITS_PER_CHANNEL = 2;

/** Hexadecimal is base 16. */
const HEX_RADIX = 16;

/** Converts a percentage to a fraction. */
const PERCENT = 100;

/**
 * Blends two `#rrggbb` colours.
 *
 * @param top - The colour laid on top.
 * @param below - The colour underneath.
 * @param share - How much of the top colour shows, from 0 to 1.
 * @returns The blended colour as `#rrggbb`.
 */
function mixHex(top: string, below: string, share: number): string {
  return `#${HEX_CHANNEL_STARTS.map((start) => {
    const mixed =
      Number.parseInt(top.slice(start, start + HEX_DIGITS_PER_CHANNEL), HEX_RADIX) * share +
      Number.parseInt(below.slice(start, start + HEX_DIGITS_PER_CHANNEL), HEX_RADIX) * (1 - share);
    return Math.round(mixed).toString(HEX_RADIX).padStart(HEX_DIGITS_PER_CHANNEL, "0");
  }).join("")}`;
}

/** WCAG AA contrast for normal text. */
const MIN_TEXT_CONTRAST = 4.5;

/** The accent token names under test: one per Franchise code plus the neutral fallback. */
const ACCENTS = [...ACCENTED_FRANCHISE_CODES.map((c) => c.toLowerCase()), "default"];

describe("design foundation", () => {
  it("passes an automated accessibility check on the Lobby page and the design preview", async () => {
    for (const path of ["/", "/design"]) {
      const { html } = await load(path);
      const dom = new JSDOM(html, { runScripts: "outside-only" });
      // jsdom cannot compute colours, so contrast is checked from the tokens in the next tests.
      const results = await axe.run(dom.window.document.documentElement, {
        rules: { "color-contrast": { enabled: false } },
      });
      expect(results.violations.map((v) => `${path}: ${v.id}`)).toEqual([]);
    }
  });

  it("keeps all text at WCAG AA contrast on the dark palette", async () => {
    const { css } = await load("/design");
    const surfaces = ["color-bg", "color-surface", "color-surface-raised"].map((n) =>
      token(css, n),
    );
    for (const text of ["color-text", "color-text-muted", "color-link"]) {
      for (const surface of surfaces) {
        expect(contrast(token(css, text), surface), `${text} on ${surface}`).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    }
    // Chips draw their accent as text on the raised surface.
    for (const name of ACCENTS) {
      expect(
        contrast(token(css, `accent-${name}`), token(css, "color-surface-raised")),
        name,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps text readable on glass over the brightest part of the moving background", async () => {
    const { css } = await load("/design");
    const worst = token(css, "backdrop-worst");
    for (const tier of ["panel", "raised"]) {
      const tint = token(css, `glass-${tier}-tint`);
      const share =
        Number(css.match(new RegExp(`--glass-${tier}-opacity:\\s*(\\d+)%`))?.[1]) / PERCENT;
      // Blend the tint over the worst-case backdrop the way the browser does.
      const blended = `#${HEX_CHANNEL_STARTS.map((channelStart) => {
        const mixed =
          Number.parseInt(tint.slice(channelStart, channelStart + 2), HEX_RADIX) * share +
          Number.parseInt(worst.slice(channelStart, channelStart + 2), HEX_RADIX) * (1 - share);
        return Math.round(mixed).toString(HEX_RADIX).padStart(HEX_DIGITS_PER_CHANNEL, "0");
      }).join("")}`;
      for (const text of ["color-text", "color-text-muted", "color-link"]) {
        expect(
          contrast(token(css, text), blended),
          `${text} on ${tier} glass`,
        ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      }
    }
  });

  it("puts the ambient background in every page as one decorative layer hidden from assistive technology", async () => {
    for (const path of ["/", "/design"]) {
      const { html } = await load(path);
      const doc = new JSDOM(html).window.document;
      const layers = doc.querySelectorAll(".ambient");
      expect(layers.length, path).toBe(1);
      expect(layers[0]?.getAttribute("aria-hidden")).toBe("true");
      expect(layers[0]?.textContent?.trim()).toBe("");
      expect(layers[0]?.querySelectorAll("a, button, input, [tabindex]").length).toBe(0);
    }
  });

  it("keeps text readable on glass over the brightest ambient light for every accent and Phase", async () => {
    const { css } = await load("/design");
    const bg = token(css, "color-bg");
    const raised = token(css, "glass-raised-tint");
    const share = Number(css.match(/--glass-raised-opacity:\s*(\d+)%/)?.[1]) / PERCENT;
    const strength = Math.max(
      ...[...css.matchAll(/--ambient-strength:\s*([\d.]+)/g)].map((match) => Number(match[1])),
    );
    const band = Number(css.match(/--ambient-band:\s*([\d.]+)/)?.[1]);
    const glow = Number(css.match(/--ambient-glow:\s*([\d.]+)/)?.[1]);
    const accents = [
      ...ACCENTS.map((name) => token(css, `accent-${name}`)),
      token(css, "ambient-neutral"),
      token(css, "ambient-gold"),
    ];
    for (const accent of accents) {
      // The lit stripe plus the horizon glow at their strongest, laid over the page colour.
      const lit = mixHex(
        accent,
        mixHex(accent, bg, Math.min(1, band * strength)),
        Math.min(1, glow * strength),
      );
      const glass = mixHex(raised, lit, share);
      for (const text of ["color-text", "color-text-muted"]) {
        // Headings and captions sit straight on the background with no glass. The horizon fades the stripes out
        // where the glow sits, so the two never stack there: check each on its own.
        for (const bare of [
          mixHex(accent, bg, band * strength),
          mixHex(accent, bg, glow * strength),
        ]) {
          expect(
            contrast(token(css, text), bare),
            `${text} on bare ambient ${accent}`,
          ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
        }
        expect(
          contrast(token(css, text), glass),
          `${text} on glass over ${accent}`,
        ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
      }
    }
  });

  it("keeps the neutral ambient colour the same in the registered property and the token", async () => {
    const { css } = await load("/design");
    const initial = css
      .match(/@property --ambient-accent\s*{[^}]*initial-value:\s*(#[0-9a-fA-F]{3,6})/)?.[1]
      ?.toLowerCase();
    expect(initial).toBe(token(css, "ambient-neutral").toLowerCase());
  });

  it("drifts the floodlit stripes at the agreed pace and stops them for forced colours", async () => {
    const { css } = await load("/design");
    expect(css).toMatch(/--ambient-seconds:\s*30\b/);
    expect(css).toMatch(/forced-colors:\s*active\)\s*\{[^}]*\.ambient\s*\{\s*display:\s*none/s);
  });

  it("gives focus an indicator that stands out from every surface", async () => {
    const { css } = await load("/design");
    for (const surface of ["color-bg", "color-surface", "color-surface-raised"]) {
      expect(contrast(token(css, "color-focus"), token(css, surface))).toBeGreaterThanOrEqual(3);
    }
    expect(css).toMatch(/:focus-visible\s*\{[^}]*outline:\s*3px/);
  });

  it("gives each Franchise code its own accent", async () => {
    const { html, css } = await load("/design");
    const accents = ACCENTS.map((n) => token(css, `accent-${n}`).toLowerCase());
    expect(new Set(accents).size).toBe(accents.length);
    const doc = new JSDOM(html).window.document;
    const chips = [...doc.querySelectorAll("[data-franchise]")].map((c) => c.textContent);
    expect(chips).toEqual([...ACCENTED_FRANCHISE_CODES]);
    expect(doc.querySelectorAll("[data-franchise] svg, [data-franchise] img").length).toBe(0);
  });

  it("keeps focus rings distinct from every Franchise accent", async () => {
    const { css } = await load("/design");
    const focus = token(css, "color-focus");
    for (const name of ACCENTS) {
      const accent = token(css, `accent-${name}`);
      const distance = [1, 3, 5]
        .map(
          (i) =>
            Number.parseInt(focus.slice(i, i + 2), 16) -
            Number.parseInt(accent.slice(i, i + 2), 16),
        )
        .reduce((sum, d) => sum + Math.abs(d), 0);
      expect(distance, name).toBeGreaterThan(90);
    }
  });

  it("widens the match centre to side-by-side panels on desktop screens", async () => {
    const { css } = await load("/design");
    // The build may rewrite `(min-width: 60rem)` as `(width>=60rem)`; accept either.
    expect(css).toMatch(
      /@media\s*\((min-width:\s*60rem|width\s*>=\s*60rem)\)\s*\{\s*\.match-centre/,
    );
  });

  it("replaces animation with static changes under reduced motion", async () => {
    const { css } = await load("/design");
    const block = css.match(/prefers-reduced-motion:\s*reduce\)\s*\{(.*?\})\s*\}/s)?.[1] ?? "";
    expect(block).toMatch(/animation:\s*none/);
    expect(block).toMatch(/transition:\s*none/);
  });

  it("offers a skip link and a main landmark on every page", async () => {
    const { html } = await load("/");
    const doc = new JSDOM(html).window.document;
    expect(doc.querySelector('a[href="#main"]')?.textContent).toBe("Skip to content");
    expect(doc.querySelector("main#main")).not.toBeNull();
  });
});
