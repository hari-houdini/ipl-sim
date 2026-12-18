import { expect, type Page, test } from "@playwright/test";

/** Where the red, green and blue pairs start inside a `#rrggbb` string. */
const HEX_CHANNEL_STARTS = [1, 3, 5];

/** A colour channel is written with two hex digits. */
const HEX_DIGITS_PER_CHANNEL = 2;

/** Hexadecimal is base 16. */
const HEX_RADIX = 16;

/**
 * Reads the colour the ambient background is currently using.
 *
 * @param page - The page under test.
 * @returns The computed `--ambient-accent` colour.
 */
const accent = (page: Page) =>
  page.evaluate(() =>
    getComputedStyle(document.querySelector(".ambient") as Element)
      .getPropertyValue("--ambient-accent")
      .trim(),
  );

/**
 * Writes a `#rrggbb` colour the way the browser reports a computed colour.
 *
 * @param hex - The colour, such as `#2f9e63`.
 * @returns The same colour as `rgb(47, 158, 99)`.
 */
const asRgb = (hex: string) =>
  `rgb(${HEX_CHANNEL_STARTS.map((start) =>
    Number.parseInt(hex.slice(start, start + HEX_DIGITS_PER_CHANNEL), HEX_RADIX),
  ).join(", ")})`;

/**
 * Sets the attributes a page would set on its root element.
 *
 * @param page - The page under test.
 * @param attributes - The `data-` attributes to set, by name.
 */
async function setPage(page: Page, attributes: Record<string, string>) {
  await page.evaluate((entries) => {
    for (const [name, value] of Object.entries(entries)) {
      document.documentElement.setAttribute(name, value);
    }
  }, attributes);
}

test.describe("ambient background", () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
  });

  test("paints the same neutral turf frame on every page", async ({ page }) => {
    await page.goto("/");
    const home = await accent(page);
    await page.goto("/design");
    expect(await accent(page)).toBe(home);
    expect(home).toBe(asRgb("#2f9e63"));
  });

  test("takes the accent of the Locked Franchise", async ({ page }) => {
    await page.goto("/");
    await setPage(page, { "data-franchise": "CSK" });
    await expect.poll(() => accent(page)).toBe(asRgb("#ffd23f"));
  });

  test("goes gold for Awards whatever the Franchise", async ({ page }) => {
    await page.goto("/");
    await setPage(page, { "data-franchise": "CSK", "data-phase": "awards" });
    await expect.poll(() => accent(page)).toBe(asRgb("#e8b84a"));
  });

  test("moves faster in the Auction than in the League", async ({ page }) => {
    await page.goto("/");
    const seconds = () =>
      page.evaluate(() =>
        Number.parseFloat(
          getComputedStyle(document.querySelector(".ambient-floor") as Element).animationDuration,
        ),
      );
    await setPage(page, { "data-phase": "auction" });
    const auction = await seconds();
    await setPage(page, { "data-phase": "league" });
    expect(auction).toBeLessThan(await seconds());
  });

  test("never blocks the page: no pointer events, no text, behind everything", async ({ page }) => {
    await page.goto("/");
    const layer = await page.evaluate(() => {
      const style = getComputedStyle(document.querySelector(".ambient") as Element);
      return { events: style.pointerEvents, position: style.position, z: style.zIndex };
    });
    expect(layer).toEqual({ events: "none", position: "fixed", z: "-1" });
  });

  test("leaves a still frame when motion is paused, and the layer stays painted", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Pause motion" }).click();
    const state = await page.evaluate(() => {
      const floor = getComputedStyle(document.querySelector(".ambient-floor") as Element);
      return { animation: floor.animationName, display: floor.display };
    });
    expect(state).toEqual({ animation: "none", display: "block" });
    // The accent fade is motion too: Locking a Franchise changes the colour at once.
    expect(
      await page.evaluate(() => getComputedStyle(document.documentElement).transitionDuration),
    ).toBe("0s");
  });
});
