import { expect, type Page, test } from "@playwright/test";

/**
 * Opens a Lobby as its Admin and waits for the Franchise selection that starts with it.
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

test.describe("Lobby accessibility tree", () => {
  test("both floating buttons closed, with their panels out of reach", async ({ page }) => {
    await inLobby(page);
    await expect(page.locator(".fab-buttons")).toMatchAriaSnapshot(`
      - button "Invite friends" [expanded=false]
      - button "People, 1 in the Lobby" [expanded=false]
    `);
    await expect(page.getByRole("list", { name: "Participants" })).toHaveCount(0);
  });

  test("the people panel lists the Admin first, with no Remove for yourself", async ({ page }) => {
    await inLobby(page);
    await page.getByRole("button", { name: /^People, \d+ in the Lobby$/ }).click();
    await expect(page.locator(".fab-people")).toMatchAriaSnapshot(`
      - region "People in the Lobby":
        - heading "People in the Lobby" [level=2]
        - list "Participants":
          - listitem: Hari (Admin) (you)
    `);
  });

  test("the Admin sees Remove for a friend, which asks to confirm in a dialog", async ({
    browser,
  }) => {
    const host = await (await browser.newContext()).newPage();
    await inLobby(host);
    await host.getByRole("button", { name: "Invite friends" }).click();
    const code = (await host.locator(".code-plate").textContent()) ?? "";
    const friend = await (await browser.newContext()).newPage();
    await friend.goto("/");
    await expect(friend.locator("[data-hydrated=true]")).toBeVisible();
    await friend.getByRole("tab", { name: "Join" }).click();
    await friend.getByLabel("Lobby code").fill(code);
    await friend.locator("#join-name").fill("Ann");
    await friend.getByRole("button", { name: "Join Lobby" }).click();
    await host.getByRole("button", { name: /^People/ }).click();
    await expect(host.locator(".fab-people")).toMatchAriaSnapshot(`
      - region "People in the Lobby":
        - heading "People in the Lobby" [level=2]
        - list "Participants":
          - listitem: Hari (Admin) (you)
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
});
