import { expect, type Page, test } from "@playwright/test";

/** Opens Home and waits until it is interactive. */
async function openHome(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-hydrated=true]")).toBeVisible();
}

test.describe("Home accessibility tree", () => {
  test("Create form, the default", async ({ page }) => {
    await openHome(page);
    await expect(page.locator("main")).toMatchAriaSnapshot(`
      - main:
        - heading "Run your own IPL season" [level=1]
        - paragraph: Bid for players with your friends, pick your Playing XI and watch a full season play out.
        - list "How it works":
          - listitem: Bid at the Auction
          - listitem: Pick the Playing XI
          - listitem: Watch the season
        - paragraph: "Attacking field: three slips and a gully."
        - tablist "Lobby":
          - tab "Create" [selected]
          - tab "Join"
        - tabpanel "Create":
          - text: Your display name
          - textbox "Your display name"
          - group "Timing":
            - radio "Standard Normal Deadlines" [checked]
            - radio "Relaxed Every Deadline doubled"
          - button "Create Lobby"
          - paragraph:
            - text: Have a code?
            - button "Join a Lobby"
        - status
    `);
  });

  test("Join form", async ({ page }) => {
    await openHome(page);
    await page.getByRole("tab", { name: "Join" }).click();
    await expect(page.locator("main")).toMatchAriaSnapshot(`
      - main:
        - paragraph: "Spread field: everyone back on the boundary."
        - tablist "Lobby":
          - tab "Create"
          - tab "Join" [selected]
        - tabpanel "Join":
          - text: Lobby code
          - textbox "Lobby code"
          - paragraph: Six letters and numbers, such as T3A9Z2.
          - text: Your display name
          - textbox "Your display name"
          - button "Join Lobby"
          - paragraph:
            - text: Starting fresh?
            - button "Create a Lobby"
        - status
    `);
  });

  test("Create form with a missing name", async ({ page }) => {
    await openHome(page);
    await page.getByRole("button", { name: "Create Lobby" }).click();
    await expect(page.getByRole("textbox", { name: "Your display name" })).toBeFocused();
    await expect(page.locator("main")).toMatchAriaSnapshot(`
      - tabpanel "Create":
        - textbox "Your display name" [invalid]
        - paragraph:
          - strong: Enter a display name.
          - text: Use 1 to 24 characters.
    `);
  });

  test("Join form with a bad code and no name", async ({ page }) => {
    await openHome(page);
    await page.getByRole("tab", { name: "Join" }).click();
    await page.getByRole("button", { name: "Join Lobby" }).click();
    await expect(page.getByRole("textbox", { name: "Lobby code" })).toBeFocused();
    await expect(page.locator("main")).toMatchAriaSnapshot(`
      - tabpanel "Join":
        - textbox "Lobby code" [invalid]
        - paragraph: Six letters and numbers, such as T3A9Z2.
        - paragraph:
          - strong: That code does not look right.
          - text: A Lobby code is six letters and numbers, such as T3A9Z2.
        - textbox "Your display name" [invalid]
        - paragraph:
          - strong: Enter a display name.
          - text: Use 1 to 24 characters.
    `);
  });

  test("Join form with a code no Lobby has", async ({ page }) => {
    await openHome(page);
    await page.getByRole("tab", { name: "Join" }).click();
    await page.getByLabel("Lobby code").fill("ZZZ999");
    await page.getByLabel("Your display name").fill("Ann");
    await page.getByRole("button", { name: "Join Lobby" }).click();
    await expect(page.getByRole("alert")).toContainText("No Lobby has that code");
    await expect(page.locator("main")).toMatchAriaSnapshot(`
      - tabpanel "Join":
        - alert
    `);
  });

  test("Create form with a refusal from the game", async ({ page }) => {
    await openHome(page);
    await page.getByLabel("Your display name").fill("sh1t");
    await page.getByRole("button", { name: "Create Lobby" }).click();
    await expect(page.getByRole("alert")).toContainText("not allowed");
    await expect(page.locator("main")).toMatchAriaSnapshot(`
      - tabpanel "Create":
        - alert
        - button "Create Lobby"
    `);
  });

  test("success, while the flare plays and the announcement is read", async ({ page }) => {
    // Hold the navigation so the page stays on the announcement.
    await page.route(/\/lobby\/[A-Z2-9]{6}/, () => new Promise<void>(() => {}));
    await openHome(page);
    await page.getByLabel("Your display name").fill("Hari");
    await page.getByRole("button", { name: "Create Lobby" }).click();
    await expect(page.getByRole("status")).toHaveText("Entering the Lobby.");
    await expect(page.locator("main")).toMatchAriaSnapshot(`
      - tabpanel "Create":
        - button "Create Lobby" [disabled]
      - status: Entering the Lobby.
    `);
  });
});
