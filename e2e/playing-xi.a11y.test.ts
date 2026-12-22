import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { settleFiniteAnimations } from "./lobby.harness";
import { openPlayingXi, SAVED_XI } from "./playing-xi.harness";
import { SCREENSHOT_DIR } from "./screenshots.harness";
import { MIN_REFLOW_WIDTH, MIN_TARGET_SIZE, REVIEW_HEIGHT, REVIEW_WIDTHS } from "./viewports.const";

/** The tags that make a check count as WCAG 2.2 AA. */
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** Long enough to check every width in two states. */
const SWEEP_TIMEOUT_MS = 120_000;
/** Pointer moves in the test drag, so it is followed like a real one. */
const DRAG_STEPS = 8;

/**
 * Lists the WCAG 2.2 AA failures axe finds on a page.
 *
 * @param page - The page to scan.
 * @returns The ids of the rules that failed.
 */
async function failures(page: Page): Promise<string[]> {
  await settleFiniteAnimations(page);
  const result = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return result.violations.map((violation) => violation.id);
}

/**
 * Says whether the page fits its window sideways.
 *
 * @param page - The page.
 * @returns True when nothing sticks out.
 */
const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test.describe("Playing XI accessibility", () => {
  test("passes WCAG 2.2 AA and fits at every review width, empty and filled", async ({
    browser,
  }) => {
    test.setTimeout(SWEEP_TIMEOUT_MS);
    mkdirSync(SCREENSHOT_DIR, { recursive: true });
    for (const [state, yourXi] of [
      ["empty", null],
      ["filled", { ...SAVED_XI, locked: false }],
    ] as const) {
      const page = await (await browser.newContext()).newPage();
      await openPlayingXi(page, yourXi);
      for (const width of [MIN_REFLOW_WIDTH, ...REVIEW_WIDTHS]) {
        await page.setViewportSize({ width, height: REVIEW_HEIGHT });
        expect(await failures(page), `${state} at ${width}`).toEqual([]);
        expect(await fits(page), `${state} at ${width}`).toBe(true);
        await page.screenshot({
          path: `${SCREENSHOT_DIR}/playing-xi-${state}-${width}.png`,
          fullPage: true,
        });
      }
    }
  });

  test("controls are at least 44 pixels and doubled text still fits", async ({ page }) => {
    await openPlayingXi(page, { ...SAVED_XI, locked: false });
    await page.setViewportSize({ width: MIN_REFLOW_WIDTH, height: REVIEW_HEIGHT });
    await settleFiniteAnimations(page);
    const small = await page.evaluate((minimum) => {
      const controls = document.querySelectorAll(".xi button, .bench-filter label");
      return Array.from(controls)
        .filter((control) => {
          const box = control.getBoundingClientRect();
          return box.height < minimum || box.width < minimum;
        })
        .map((control) => control.getAttribute("aria-label") ?? control.textContent);
    }, MIN_TARGET_SIZE);
    expect(small).toEqual([]);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    expect(await fits(page)).toBe(true);
  });

  test("a mouse drag reorders, and nothing animates under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPlayingXi(page, { ...SAVED_XI, locked: false });
    const from = await page.getByRole("button", { name: "Reorder P1, number 1" }).boundingBox();
    const to = await page.getByRole("button", { name: "Reorder P3, number 3" }).boundingBox();
    if (!from || !to) throw new Error("no handles");
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: DRAG_STEPS });
    await page.mouse.up();
    await expect(page.getByRole("button", { name: "Reorder P1, number 3" })).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          document.getAnimations().filter((animation) => animation.playState === "running").length,
      ),
    ).toBe(0);
  });
});
