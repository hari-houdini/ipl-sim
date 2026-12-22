import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { openLobbyAsAdmin, settleFiniteAnimations, startAuction } from "./lobby.harness";
import { MIN_REFLOW_WIDTH, MIN_TARGET_SIZE, PHONE_WIDTH, REVIEW_HEIGHT } from "./viewports.const";

/** The tags that make a check count as WCAG 2.2 AA. */
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/**
 * Lists the WCAG 2.2 AA failures axe finds on a page.
 *
 * @param page - The page to scan.
 * @returns The ids of the rules that failed; empty when the page passes.
 */
async function failures(page: Page): Promise<string[]> {
  await settleFiniteAnimations(page);
  const result = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return result.violations.map((violation) => violation.id);
}

/** The root text size that doubles every rem on the page. */
const ZOOMED_TEXT = "200%";
/** A common small phone, where doubled text has the least room. */
const SMALL_PHONE_WIDTH = 375;
/** A tablet held upright whose Bid button reaches the foot of the screen, where the dock floats. */
const TABLET = { width: 768, height: 780 };

test.describe("Auction accessibility", () => {
  test("passes WCAG 2.2 AA while bidding, with a drawer open, on a phone and a laptop", async ({
    browser,
    page,
  }) => {
    test.setTimeout(60_000);
    await openLobbyAsAdmin(page);
    const friend = await startAuction(browser, page);
    await expect(friend.getByText(/Bidding is open/)).toBeVisible({ timeout: 10_000 });
    await friend.getByRole("button", { name: /^Bid/ }).click();
    await expect(friend.getByText("You lead.")).toBeVisible();
    for (const width of [PHONE_WIDTH, 1280]) {
      await friend.setViewportSize({ width, height: REVIEW_HEIGHT });
      expect(await failures(friend)).toEqual([]);
    }
    await friend.getByRole("button", { name: /^MI Mumbai Indians/ }).click();
    await expect(friend.getByRole("dialog", { name: "Mumbai Indians" })).toBeVisible();
    expect(await failures(friend)).toEqual([]);
  });

  test("the Bid button stays reachable and 56 pixels high with a drawer open", async ({
    browser,
    page,
  }) => {
    test.setTimeout(60_000);
    await openLobbyAsAdmin(page);
    const friend = await startAuction(browser, page);
    await friend.setViewportSize({ width: PHONE_WIDTH, height: REVIEW_HEIGHT });
    await expect(friend.getByText(/Bidding is open/)).toBeVisible({ timeout: 10_000 });
    await friend.getByRole("button", { name: /Left/ }).click();
    const bid = friend.getByRole("button", { name: /^Bid/ });
    const box = await bid.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(56);
    await bid.click();
    await expect(friend.getByText("You lead.")).toBeVisible();
  });

  test("controls are at least 44 pixels and the page reflows at 320 pixels", async ({
    browser,
    page,
  }) => {
    await openLobbyAsAdmin(page);
    const friend = await startAuction(browser, page);
    await friend.setViewportSize({ width: MIN_REFLOW_WIDTH, height: REVIEW_HEIGHT });
    const small = await friend.evaluate((minimum) => {
      const scope = document.querySelector(".auction");
      return Array.from(scope?.querySelectorAll("button") ?? [])
        .filter((button) => {
          const box = button.getBoundingClientRect();
          return box.height < minimum || box.width < minimum;
        })
        .map((button) => button.textContent?.trim());
    }, MIN_TARGET_SIZE);
    expect(small).toEqual([]);
    expect(
      await friend.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  });

  test("the game dock does not cover the Bid button on a tablet", async ({ browser, page }) => {
    await openLobbyAsAdmin(page);
    await startAuction(browser, page);
    await expect(page.getByText(/Bidding is open/)).toBeVisible({ timeout: 10_000 });
    await page.setViewportSize(TABLET);
    // Starting the Auction left the page scrolled; the first view is the one that matters.
    await page.evaluate(() => window.scrollTo(0, 0));
    const bid = await page.getByRole("button", { name: /^Bid/ }).boundingBox();
    // The Admin's dock is the widest during a Lot.
    const buttons = page.getByRole("region", { name: "Game controls" }).getByRole("button");
    const docked = await buttons.filter({ visible: true }).all();
    expect(bid).not.toBeNull();
    expect(docked.length).toBeGreaterThan(0);
    for (const button of docked) {
      const box = await button.boundingBox();
      const apart =
        !bid ||
        !box ||
        box.x >= bid.x + bid.width ||
        box.x + box.width <= bid.x ||
        box.y >= bid.y + bid.height ||
        box.y + box.height <= bid.y;
      expect(apart).toBe(true);
    }
  });

  for (const width of [SMALL_PHONE_WIDTH, MIN_REFLOW_WIDTH]) {
    test(`text at 200% at ${width} pixels loses nothing off the side`, async ({
      browser,
      page,
    }) => {
      await openLobbyAsAdmin(page);
      const friend = await startAuction(browser, page);
      await friend.setViewportSize({ width, height: REVIEW_HEIGHT });
      await expect(friend.getByText(/Bidding is open/)).toBeVisible({ timeout: 10_000 });
      await friend.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, ZOOMED_TEXT);
      const overflowing = await friend.evaluate(() =>
        Array.from(document.querySelectorAll(".auction *"))
          .filter((element) => !element.closest(".visually-hidden, [aria-hidden='true']"))
          .filter((element) => element.getBoundingClientRect().right > window.innerWidth)
          .map((element) => element.getAttribute("class") ?? element.tagName),
      );
      expect(overflowing).toEqual([]);
      // The line under the price grows with its words instead of cutting them.
      await friend.getByRole("button", { name: /^Bid/ }).click();
      await expect(friend.getByText("You lead.")).toBeVisible();
      const spilled = await friend
        .locator(".stage-lower")
        .evaluate((line) => line.scrollHeight - line.clientHeight);
      expect(spilled).toBeLessThanOrEqual(0);
    });
  }

  test("under reduced motion nothing loops and the clock is a still bar", async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const host = await context.newPage();
    await openLobbyAsAdmin(host);
    await startAuction(browser, host);
    await expect(host.getByRole("region", { name: "Current Lot" })).toBeVisible();
    const animations = await host.evaluate(() =>
      document
        .getAnimations()
        .filter((animation) => (animation as CSSAnimation).animationName?.match(/stage|sash|seat/))
        .map((animation) => (animation as CSSAnimation).animationName),
    );
    expect(animations).toEqual([]);
  });

  test("Sold fills the same stage, moves nothing, and passes WCAG 2.2 AA", async ({
    browser,
    page,
  }) => {
    test.setTimeout(90_000);
    await openLobbyAsAdmin(page);
    const friend = await startAuction(browser, page);
    await expect(friend.getByText(/Bidding is open/)).toBeVisible({ timeout: 10_000 });
    const stage = friend.locator(".stage-poster");
    const liveHeight = (await stage.boundingBox())?.height;
    await friend.getByRole("button", { name: /^Bid/ }).click();
    await expect(friend.locator('.stage[data-mode="sold"]')).toBeVisible({ timeout: 30_000 });
    expect((await stage.boundingBox())?.height).toBe(liveHeight);
    await expect(friend.locator(".sash")).toHaveText("Sold");
    await friend.screenshot({ path: "e2e/screenshots/auction-sold.png" });
    expect(await failures(friend)).toEqual([]);
  });
});
