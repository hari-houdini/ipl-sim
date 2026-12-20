import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { joinLobby, openLobbyAsAdmin, readLobbyCode } from "./lobby.harness";
import { REVIEW_HEIGHT, REVIEW_WIDTHS } from "./viewports.const";

/** The narrowest and the widest review widths: where the dock overlaps content most and least. */
const [PHONE_WIDTH] = REVIEW_WIDTHS;
const DESKTOP_WIDTH = REVIEW_WIDTHS[2];

/**
 * Puts the dock's clock in its fastest-beating state without waiting for the minute to run down.
 *
 * @param page - The Admin's page.
 */
async function forceUrgentBeat(page: Page) {
  await page.locator(".dock").evaluate((dock) => dock.setAttribute("data-pulse", "urgent"));
}

/**
 * Reads the name of the animation running on the dock's clock.
 *
 * @param page - The Admin's page.
 * @returns The CSS animation name, or "none".
 */
function clockAnimation(page: Page) {
  return page.locator(".dock .clock").evaluate((clock) => getComputedStyle(clock).animationName);
}

test.describe("Franchise selection motion", () => {
  test("the clock beats when motion is allowed", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openLobbyAsAdmin(page);
    await forceUrgentBeat(page);
    expect(await clockAnimation(page)).toBe("heartbeat");
  });

  test("the clock holds still under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openLobbyAsAdmin(page);
    await forceUrgentBeat(page);
    expect(await clockAnimation(page)).toBe("none");
  });

  test("the clock holds still after Pause motion is pressed", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openLobbyAsAdmin(page);
    await page.getByRole("button", { name: /Pause motion/ }).click();
    await forceUrgentBeat(page);
    expect(await clockAnimation(page)).toBe("none");
  });

  test("no animation keeps running anywhere on the page under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openLobbyAsAdmin(page);
    await page.getByRole("radio", { name: /Mumbai Indians/ }).check();
    await forceUrgentBeat(page);
    const running = await page.evaluate(() =>
      document
        .getAnimations()
        .filter(
          (animation) => animation.effect?.getTiming().iterations === Number.POSITIVE_INFINITY,
        )
        .map((animation) => (animation as CSSAnimation).animationName),
    );
    expect(running).toEqual([]);
  });
});

test.describe("Franchise selection with motion paused", () => {
  test("no animation keeps running anywhere once Pause motion is pressed", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openLobbyAsAdmin(page);
    await page.getByRole("radio", { name: /Mumbai Indians/ }).check();
    await page.getByRole("button", { name: /Pause motion/ }).click();
    await forceUrgentBeat(page);
    const running = await page.evaluate(() =>
      document
        .getAnimations()
        .filter(
          (animation) => animation.effect?.getTiming().iterations === Number.POSITIVE_INFINITY,
        )
        .map((animation) => (animation as CSSAnimation).animationName),
    );
    expect(running).toEqual([]);
  });
});

test.describe("Franchise selection focus and contrast", () => {
  for (const width of [PHONE_WIDTH, DESKTOP_WIDTH]) {
    test(`a focused plaque is never hidden behind the dock at ${width} pixels`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: REVIEW_HEIGHT });
      await openLobbyAsAdmin(page);
      const radios = page.getByRole("radio");
      const last = (await radios.count()) - 1;
      await radios.nth(last).focus();
      const plaque = await page.locator("input:focus + .plaque").boundingBox();
      const dock = await page.locator(".dock").boundingBox();
      expect(plaque).not.toBeNull();
      expect(dock).not.toBeNull();
      const plaqueBottom = (plaque?.y ?? 0) + (plaque?.height ?? 0);
      expect(plaqueBottom).toBeLessThanOrEqual(dock?.y ?? 0);
    });
  }

  test("has no WCAG 2.2 AA violations with a plaque selected and another held by a friend", async ({
    browser,
  }) => {
    const host = await (await browser.newContext()).newPage();
    await host.setViewportSize({ width: PHONE_WIDTH, height: REVIEW_HEIGHT });
    await openLobbyAsAdmin(host);
    const code = await readLobbyCode(host);
    const friend = await (await browser.newContext()).newPage();
    await joinLobby(friend, code, "Ann");
    await friend.getByRole("radio", { name: /Chennai Super Kings/ }).check();
    await friend.getByRole("button", { name: "Lock Franchise" }).click();
    await expect(host.locator(".tile.held")).toBeVisible();
    await host.getByRole("radio", { name: /Mumbai Indians/ }).check();
    await host.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter(
            (animation) => animation.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY,
          )
          .map((animation) => animation.finished.catch(() => undefined)),
      ),
    );
    const results = await new AxeBuilder({ page: host })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
  });
});
