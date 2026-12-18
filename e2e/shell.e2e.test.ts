import { expect, type Page, test } from "@playwright/test";

/**
 * Measures where the Match and Scorecard panels sit on the page.
 *
 * @param page - The page showing the design preview.
 * @returns The position and size of the Match panel, then of the Scorecard panel.
 */
const panelBoxes = (page: Page) =>
  Promise.all([
    page.getByRole("region", { name: "Match" }).boundingBox(),
    page.getByRole("region", { name: "Scorecard" }).boundingBox(),
  ]);

test.describe("match centre layout", () => {
  test("stacks the panels on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("/design");
    const [match, score] = await panelBoxes(page);
    expect(score?.x).toBe(match?.x);
    expect(score?.y).toBeGreaterThan((match?.y ?? 0) + (match?.height ?? 0) - 1);
  });

  test("puts the panels side by side on a desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/design");
    const [match, score] = await panelBoxes(page);
    expect(score?.y).toBe(match?.y);
    expect(score?.x).toBeGreaterThan((match?.x ?? 0) + (match?.width ?? 0) - 1);
  });
});

test.describe("keyboard and motion", () => {
  test("shows a visible focus ring on the skip link", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const link = page.getByRole("link", { name: "Skip to content" });
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS("outline-width", "3px");
  });

  test("skips animation under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Skip to content" })).toHaveCSS(
      "transition-duration",
      "0s",
    );
  });

  test("animates the skip link when motion is allowed", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Skip to content" })).not.toHaveCSS(
      "transition-duration",
      "0s",
    );
  });
});

test.describe("Franchise code chips", () => {
  test("show each code as text with its own accent colour", async ({ page }) => {
    await page.goto("/design");
    const chips = page.getByRole("list", { name: "Franchise codes" }).getByRole("listitem");
    await expect(chips).toHaveCount(10);
    const colours = await chips
      .locator(".chip")
      .evaluateAll((els) => els.map((e) => getComputedStyle(e).color));
    expect(new Set(colours).size).toBe(10);
    await expect(page.locator("[data-franchise] img, [data-franchise] svg")).toHaveCount(0);
  });
});
