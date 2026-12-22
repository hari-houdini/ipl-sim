import { expect, type Page, test } from "@playwright/test";
import type { Snapshot } from "../src/server/protocol/protocol.schema";
import { openLobbyAsAdmin, startAuction } from "./lobby.harness";

/** Long enough for a browser test that waits out a Lot's clock. */
const SLOW_TEST_MS = 90_000;
/** Long enough for bidding to open after the preview. */
const OPEN_WAIT_MS = 10_000;
/** Long enough for a bid Lot to close and be sold. */
const SOLD_WAIT_MS = 20_000;
/** Long enough for a Lot nobody bids on to close. */
const UNSOLD_WAIT_MS = 40_000;

/**
 * Changes what the mock game tells this page, to show states that take a whole Auction to reach.
 *
 * @param page - The page whose replies are changed.
 * @param change - Edits the Lobby as the page is about to see it.
 */
async function showLobbyAs(page: Page, change: (snapshot: Snapshot) => void) {
  await page.route("**/mock/*/connect*", async (route) => {
    // Without the sequence number the game answers with the whole Lobby rather than just the news.
    const response = await route.fetch({ url: route.request().url().split("?")[0] });
    const reply = await response.json();
    change(reply.snapshot);
    await route.fulfill({ response, json: reply });
  });
}

test.describe("Auction accessibility tree", () => {
  test("the preview: the Lot, no top bid yet, and a Bid button that says why it waits", async ({
    browser,
    page,
  }) => {
    await openLobbyAsAdmin(page);
    await startAuction(browser, page);
    await expect(page.getByRole("region", { name: "Current Lot" })).toMatchAriaSnapshot(`
      - region "Current Lot":
        - paragraph: Time left on this Lot
        - status
        - text: /.* Set.*Bidding opens in \\d seconds\\./
        - heading [level=3]
        - list "Facts":
          - listitem
          - listitem
          - listitem
          - listitem: /Base .*/
          - listitem:
            - text: Overall rating
            - strong
        - paragraph: /No bids\\. Opens at .*/
        - paragraph: No bids yet
    `);
    await expect(page.getByRole("button", { name: /^Bid / })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(page.getByText("Bidding opens when the preview ends.")).toBeVisible();
  });

  test("the score bug: Sold and Left open drawers, Unsold is plain text", async ({
    browser,
    page,
  }) => {
    await openLobbyAsAdmin(page);
    await startAuction(browser, page);
    await expect(page.getByRole("list", { name: "Auction status" })).toMatchAriaSnapshot(`
      - list "Auction status":
        - listitem: /Lot \\d+ of \\d+/
        - listitem:
          - button "0 Sold":
            - strong: "0"
            - text: Sold
        - listitem:
          - strong: "0"
          - text: Unsold
        - listitem:
          - button /\\d+ Left/
    `);
  });

  test("the rail: one button per Franchise, with You and the top bid in words", async ({
    browser,
    page,
  }) => {
    await openLobbyAsAdmin(page);
    const friend = await startAuction(browser, page);
    await expect(friend.getByText(/Bidding is open/)).toBeVisible({ timeout: OPEN_WAIT_MS });
    await friend.getByRole("button", { name: /^Bid/ }).click();
    await expect(friend.getByText("You lead.")).toBeVisible();
    const rail = friend.getByRole("list", { name: "Franchises in the Auction" });
    await expect(rail.getByRole("listitem")).toHaveCount(10);
    await expect(
      rail.getByRole("button", { name: /Chennai Super Kings Ann \(You\) , top bid/ }),
    ).toBeVisible();
    await expect(rail.getByRole("button", { name: /^MI Mumbai Indians Hari Admin/ })).toBeVisible();
  });

  test("a Squad drawer is a named dialog that closes with Escape and returns focus", async ({
    browser,
    page,
  }) => {
    await openLobbyAsAdmin(page);
    await startAuction(browser, page);
    const plaque = page.getByRole("button", { name: /^MI Mumbai Indians/ });
    await plaque.focus();
    await page.keyboard.press("Enter");
    const drawer = page.getByRole("dialog", { name: "Mumbai Indians" });
    await expect(drawer).toMatchAriaSnapshot(`
      - dialog "Mumbai Indians":
        - heading "Mumbai Indians" [level=2]
        - button "Close"
        - paragraph: No players yet
    `);
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(plaque).toBeFocused();
  });

  test("bidding open with no bids yet, and the Lots left drawer", async ({ browser, page }) => {
    await openLobbyAsAdmin(page);
    const friend = await startAuction(browser, page);
    await expect(friend.getByText(/Bidding is open/)).toBeVisible({ timeout: OPEN_WAIT_MS });
    await expect(friend.getByRole("region", { name: "Current Lot" })).toMatchAriaSnapshot(`
      - region "Current Lot":
        - paragraph: Time left on this Lot
        - status
        - text: /.* Set.*Bidding is open\\./
        - heading [level=3]
        - list "Facts":
          - listitem
          - listitem
          - listitem
          - listitem: /Base .*/
          - listitem
        - paragraph: /No bids\\. Opens at .*/
        - paragraph: No bids yet
    `);
    await friend.getByRole("button", { name: /Left$/ }).click();
    await expect(friend.getByRole("dialog", { name: "Lots left" })).toMatchAriaSnapshot(`
      - dialog "Lots left":
        - heading "Lots left" [level=2]
        - button "Close"
    `);
  });

  test("bidding with a top bid: the price and who leads, in words", async ({ browser, page }) => {
    await openLobbyAsAdmin(page);
    const friend = await startAuction(browser, page);
    await expect(friend.getByText(/Bidding is open/)).toBeVisible({ timeout: OPEN_WAIT_MS });
    await friend.getByRole("button", { name: /^Bid/ }).click();
    await expect(friend.getByText("You lead.")).toBeVisible();
    await expect(friend.getByRole("region", { name: "Current Lot" })).toMatchAriaSnapshot(`
      - region "Current Lot":
        - paragraph: Time left on this Lot
        - status
        - text: /.* Set.*Bidding is open\\./
        - heading [level=3]
        - list "Facts":
          - listitem
          - listitem
          - listitem
          - listitem: /Base .*/
          - listitem
        - paragraph:
          - text: Top bid
          - strong
        - paragraph: CSK You lead.
    `);
  });

  test("Sold: the sale in words, with no clock", async ({ browser, page }) => {
    test.setTimeout(SLOW_TEST_MS);
    await openLobbyAsAdmin(page);
    const friend = await startAuction(browser, page);
    await expect(friend.getByText(/Bidding is open/)).toBeVisible({ timeout: OPEN_WAIT_MS });
    await friend.getByRole("button", { name: /^Bid/ }).click();
    const sold = friend.getByRole("region", { name: "Current Lot" });
    await expect(sold).toHaveAttribute("data-mode", "sold", { timeout: SOLD_WAIT_MS });
    await expect(sold).toMatchAriaSnapshot(`
      - region "Current Lot":
        - heading [level=3]
        - list "Facts":
          - listitem
          - listitem
          - listitem
          - listitem: /Base .*/
          - listitem
        - paragraph:
          - text: Sold for
          - strong
        - paragraph: CSK You win
    `);
    await friend.getByRole("button", { name: /Sold$/ }).click();
    await expect(friend.getByRole("dialog", { name: "Sold" })).toMatchAriaSnapshot(`
      - dialog "Sold":
        - heading "Sold" [level=2]
        - button "Close"
        - list:
          - listitem
    `);
  });

  test("Unsold: no sale in words", async ({ browser, page }) => {
    test.setTimeout(SLOW_TEST_MS);
    await openLobbyAsAdmin(page);
    await startAuction(browser, page);
    const stage = page.getByRole("region", { name: "Current Lot" });
    await expect(stage).toHaveAttribute("data-mode", "unsold", { timeout: UNSOLD_WAIT_MS });
    await expect(stage).toMatchAriaSnapshot(`
      - region "Current Lot":
        - heading [level=3]
        - list "Facts":
          - listitem
          - listitem
          - listitem
          - listitem: /Base .*/
          - listitem
        - paragraph:
          - strong: No sale
        - paragraph: Goes to the Unsold pool
    `);
  });

  test("the end of the Auction: the totals in words, and who moves on", async ({
    browser,
    page,
  }) => {
    await openLobbyAsAdmin(page);
    await startAuction(browser, page);
    await showLobbyAs(page, (snapshot) =>
      Object.assign(snapshot.auction ?? {}, { lot: null, lastResult: null, finished: true }),
    );
    await expect(page.getByRole("region", { name: "Auction complete" })).toMatchAriaSnapshot(`
      - region "Auction complete":
        - heading "Auction Complete" [level=3]
        - list "Totals":
          - listitem: 0 Sold
          - listitem: /\\d+ Unsold/
        - paragraph:
          - text: Total spent
          - strong: ₹0 lakh
        - paragraph: All Lots are done. Waiting for Hari (Admin) to move on.
    `);
    await expect(page.getByText("Auction over")).toBeVisible();
  });

  test("with no Lot on the block: waiting, in words", async ({ browser, page }) => {
    await openLobbyAsAdmin(page);
    await startAuction(browser, page);
    await showLobbyAs(page, (snapshot) =>
      Object.assign(snapshot.auction ?? {}, { lot: null, lastResult: null, finished: false }),
    );
    await expect(page.getByText("Next Lot coming up")).toBeVisible();
    await expect(page.getByRole("region", { name: "Current Lot" })).toMatchAriaSnapshot(`
      - region "Current Lot":
        - heading "Waiting for the first Lot" [level=3]
        - list "Facts"
        - paragraph
        - paragraph: Waiting for the first Lot.
    `);
  });

  test("out of the Auction: the reason in words, and no Bid button", async ({ browser, page }) => {
    await openLobbyAsAdmin(page);
    await startAuction(browser, page);
    await showLobbyAs(page, (snapshot) => {
      for (const person of snapshot.participants) person.purseLakh = 0;
    });
    await expect(page.locator(".auction-main")).toMatchAriaSnapshot(`
      - text: "You are out of this Auction. Your Purse is empty: ₹0 lakh left, below the cheapest Base Price. You can keep watching every bid."
    `);
    await expect(page.getByRole("button", { name: /^Bid / })).toHaveCount(0);
  });
});
