import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import {
  INVITE_BUTTON,
  joinLobby,
  openLobbyAsAdmin,
  PEOPLE_BUTTON,
  readLobbyCode,
} from "./lobby.harness";
import {
  MIN_REFLOW_WIDTH,
  MIN_TARGET_SIZE,
  REVIEW_HEIGHT,
  REVIEW_WIDTHS,
  ZOOMED_TEXT_SIZE,
} from "./viewports.const";

/** The narrowest review width, a small phone. */
const [PHONE_WIDTH] = REVIEW_WIDTHS;

/**
 * Measures how far the page is wider than the window.
 *
 * @param page - The page to measure.
 * @returns The sideways overflow in pixels; zero or less means none.
 */
function sidewaysOverflow(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

/**
 * Checks that a control is at least the minimum target size in both directions.
 *
 * @param control - The button to measure.
 */
async function expectBigEnough(control: Locator) {
  const box = await control.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(MIN_TARGET_SIZE);
  expect(box?.height).toBeGreaterThanOrEqual(MIN_TARGET_SIZE);
}

test.describe("Lobby layout and sizing", () => {
  for (const width of [MIN_REFLOW_WIDTH, ...REVIEW_WIDTHS]) {
    test(`never scrolls sideways at ${width} pixels, with a panel open`, async ({ page }) => {
      await page.setViewportSize({ width, height: REVIEW_HEIGHT });
      await openLobbyAsAdmin(page);
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      await page.getByRole("button", { name: INVITE_BUTTON }).click();
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      await page.getByRole("button", { name: PEOPLE_BUTTON }).click();
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
    });
  }

  test("keeps the floating buttons on screen when text is enlarged at the narrowest width", async ({
    page,
  }) => {
    await page.setViewportSize({ width: MIN_REFLOW_WIDTH, height: REVIEW_HEIGHT });
    await openLobbyAsAdmin(page);
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size;
    }, ZOOMED_TEXT_SIZE);
    expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
    for (const name of [INVITE_BUTTON, PEOPLE_BUTTON]) {
      const box = await page.getByRole("button", { name }).boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(MIN_REFLOW_WIDTH);
    }
  });

  test("makes the floating buttons, Lock Franchise and the Remove button big enough", async ({
    browser,
  }) => {
    const host = await (await browser.newContext()).newPage();
    await host.setViewportSize({ width: PHONE_WIDTH, height: REVIEW_HEIGHT });
    await openLobbyAsAdmin(host);
    await host.getByRole("radio", { name: /Mumbai Indians/ }).check();
    await expectBigEnough(host.getByRole("button", { name: "Lock Franchise" }));
    await expectBigEnough(host.getByRole("button", { name: INVITE_BUTTON }));
    await expectBigEnough(host.getByRole("button", { name: PEOPLE_BUTTON }));
    const code = await readLobbyCode(host);
    const friend = await (await browser.newContext()).newPage();
    await joinLobby(friend, code, "Ann");
    await host.getByRole("button", { name: PEOPLE_BUTTON }).click();
    await expectBigEnough(host.getByRole("button", { name: "Remove Ann" }));
  });

  test("has no WCAG 2.2 AA violations with the invite panel and with the people panel open", async ({
    page,
  }) => {
    await page.setViewportSize({ width: PHONE_WIDTH, height: REVIEW_HEIGHT });
    await openLobbyAsAdmin(page);
    for (const name of [INVITE_BUTTON, PEOPLE_BUTTON]) {
      await page.getByRole("button", { name }).click();
      // Let one-off entrance animations finish: text still fading in cannot be judged for contrast.
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter(
              (animation) => animation.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY,
            )
            .map((animation) => animation.finished.catch(() => undefined)),
        ),
      );
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual(
        [],
      );
    }
  });
});
