import { expect, test } from "@playwright/test";
import {
  INVITE_BUTTON,
  joinLobby,
  openLobbyAsAdmin,
  PEOPLE_BUTTON,
  readLobbyCode,
} from "./lobby.harness";

test.describe("Lobby accessibility tree", () => {
  test("both floating buttons closed, with their panels out of reach", async ({ page }) => {
    await openLobbyAsAdmin(page);
    await expect(page.locator(".fab-buttons")).toMatchAriaSnapshot(`
      - button "Invite friends" [expanded=false]
      - button "People, 1 in the Lobby" [expanded=false]
    `);
    await expect(page.getByRole("list", { name: "Participants" })).toHaveCount(0);
  });

  test("the invite panel shows the code, link, timing and the Admin's actions", async ({
    page,
  }) => {
    // Browsers differ on sharing, so take it away here and test it separately below.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    });
    await openLobbyAsAdmin(page);
    await page.getByRole("button", { name: INVITE_BUTTON }).click();
    await expect(page.locator(".fab-invite")).toMatchAriaSnapshot(`
      - region "Invite friends":
        - heading "Invite friends" [level=2]
        - text: /Lobby code.*/
        - button "Copy link"
        - paragraph
        - paragraph: /http.*/
        - paragraph: /Standard timing.*/
        - button "Advance to Auction" [disabled]
        - paragraph: "Next: Auction"
        - paragraph: /Waiting for .*/
        - button "Leave Lobby"
    `);
  });

  test("the invite panel offers Share only where the browser can share", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "share", {
        value: () => Promise.resolve(),
        configurable: true,
      });
    });
    await openLobbyAsAdmin(page);
    await page.getByRole("button", { name: INVITE_BUTTON }).click();
    await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  });

  test("the people panel lists the Admin first, with no Remove for yourself", async ({ page }) => {
    await openLobbyAsAdmin(page);
    await page.getByRole("button", { name: PEOPLE_BUTTON }).click();
    await expect(page.locator(".fab-people")).toMatchAriaSnapshot(`
      - region "People in the Lobby":
        - heading "People in the Lobby" [level=2]
        - list "Participants":
          - listitem:
            - text: Hari (Admin) (you)
    `);
  });

  test("the Admin sees Remove for a friend, which asks to confirm in a dialog", async ({
    browser,
  }) => {
    const host = await (await browser.newContext()).newPage();
    await openLobbyAsAdmin(host);
    const code = await readLobbyCode(host);
    const friend = await (await browser.newContext()).newPage();
    await joinLobby(friend, code, "Ann");
    await host.getByRole("button", { name: PEOPLE_BUTTON }).click();
    await expect(host.locator(".fab-people")).toMatchAriaSnapshot(`
      - region "People in the Lobby":
        - heading "People in the Lobby" [level=2]
        - list "Participants":
          - listitem:
            - text: Hari (Admin) (you)
          - listitem:
            - text: Ann
            - button "Remove Ann"
    `);
    await host.getByRole("button", { name: "Remove Ann" }).click();
    await expect(host.getByRole("dialog", { name: "Remove Ann?" })).toMatchAriaSnapshot(`
      - dialog "Remove Ann?":
        - heading "Remove Ann?" [level=2]
        - paragraph: They leave the Lobby and can join again with the code.
        - button "Remove"
        - button "Cancel"
    `);
  });

  test("a friend sees the same list with no Remove buttons and no Advance button", async ({
    browser,
  }) => {
    const host = await (await browser.newContext()).newPage();
    await openLobbyAsAdmin(host);
    const code = await readLobbyCode(host);
    const friend = await (await browser.newContext()).newPage();
    await joinLobby(friend, code, "Ann");
    await friend.getByRole("button", { name: PEOPLE_BUTTON }).click();
    await expect(friend.locator(".fab-people")).toMatchAriaSnapshot(`
      - region "People in the Lobby":
        - heading "People in the Lobby" [level=2]
        - list "Participants":
          - listitem:
            - text: Hari (Admin)
          - listitem:
            - text: Ann (you)
    `);
    await expect(friend.getByRole("button", { name: /^Remove/ })).toHaveCount(0);
    await friend.getByRole("button", { name: INVITE_BUTTON }).click();
    await expect(friend.getByRole("button", { name: "Advance to Auction" })).toHaveCount(0);
  });
});
