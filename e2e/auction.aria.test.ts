import { expect, test } from "@playwright/test";
import { openLobbyAsAdmin, startAuction } from "./lobby.harness";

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
    await expect(friend.getByText(/Bidding is open/)).toBeVisible({ timeout: 10_000 });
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
        - paragraph: No Cricketers yet.
    `);
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(plaque).toBeFocused();
  });
});
