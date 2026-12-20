import { expect, type Page, test } from "@playwright/test";
import { REVIEW_WIDTHS } from "./viewports.const";

/**
 * Opens a Lobby as its Admin, with both floating panels reachable one at a time.
 *
 * @param page - The Admin's page.
 */
async function inLobby(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-hydrated=true]")).toBeVisible();
  await page.locator("#create-name").fill("Hari");
  await page.getByRole("button", { name: "Create Lobby" }).click();
  await expect(page.getByRole("group", { name: "Choose your Franchise" })).toBeVisible();
}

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

test.describe("Lobby layout and sizing", () => {
  for (const width of [320, ...REVIEW_WIDTHS]) {
    test(`never scrolls sideways at ${width} pixels, with a panel open`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await inLobby(page);
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      await page.getByRole("button", { name: "Invite friends" }).click();
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      await page.getByRole("button", { name: /^People/ }).click();
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
    });
  }

  test("reflows at 200% text size and 320 pixels without losing the floating buttons", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await inLobby(page);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
    for (const name of ["Invite friends", /^People/]) {
      const box = await page.getByRole("button", { name }).boundingBox();
      expect(box).not.toBeNull();
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
      expect(box?.x).toBeGreaterThanOrEqual(0);
    }
  });

  test("makes the floating buttons and the dock's buttons at least 44 pixels", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await inLobby(page);
    for (const locator of [
      page.getByRole("button", { name: "Invite friends" }),
      page.getByRole("button", { name: /^People/ }),
      page.getByRole("button", { name: "Lock Franchise" }),
    ]) {
      const box = await locator.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
  });
});
