import { expect, type Page, test } from "@playwright/test";

/**
 * Opens a Lobby as its Admin and waits for Franchise selection, which starts as soon as the Lobby exists.
 *
 * @param page - The Admin's page.
 */
async function inSelection(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-hydrated=true]")).toBeVisible();
  await page.locator("#create-name").fill("Hari");
  await page.getByRole("button", { name: "Create Lobby" }).click();
  await expect(page.getByRole("group", { name: "Choose your Franchise" })).toBeVisible();
}

test.describe("Franchise selection accessibility tree", () => {
  test("nothing chosen yet", async ({ page }) => {
    await inSelection(page);
    await expect(page.locator(".lobby-main")).toMatchAriaSnapshot(`
      - status
      - region "Franchise selection":
        - heading "Franchise selection" [level=2]
        - group "Choose your Franchise":
          - text: Choose your Franchise
          - list:
            - listitem:
              - radio "Chennai Super Kings (CSK)"
              - text: Chennai Super Kings (CSK)
            - listitem:
              - radio "Mumbai Indians (MI)"
              - text: Mumbai Indians (MI)
            - listitem:
              - radio "Royal Challengers Bengaluru (RCB)"
              - text: Royal Challengers Bengaluru (RCB)
            - listitem:
              - radio "Kolkata Knight Riders (KKR)"
              - text: Kolkata Knight Riders (KKR)
            - listitem:
              - radio "Delhi Capitals (DC)"
              - text: Delhi Capitals (DC)
            - listitem:
              - radio "Punjab Kings (PBKS)"
              - text: Punjab Kings (PBKS)
            - listitem:
              - radio "Rajasthan Royals (RR)"
              - text: Rajasthan Royals (RR)
            - listitem:
              - radio "Sunrisers Hyderabad (SRH)"
              - text: Sunrisers Hyderabad (SRH)
            - listitem:
              - radio "Gujarat Titans (GT)"
              - text: Gujarat Titans (GT)
            - listitem:
              - radio "Lucknow Super Giants (LSG)"
              - text: Lucknow Super Giants (LSG)
          - status
    `);
    await expect(page.getByRole("region", { name: "Game controls" })).toMatchAriaSnapshot(`
      - region "Game controls":
        - button "Advance to Auction" [disabled]
        - button "Lock Franchise" [disabled]
        - group "Time left"
        - paragraph: Time left
        - status
        - button "Invite friends"
        - button "People, 1 in the Lobby"
    `);
  });

  test("a Franchise picked, ready to Lock", async ({ page }) => {
    await inSelection(page);
    await page.getByRole("radio", { name: /Mumbai Indians \(MI\)/ }).check();
    await expect(page.locator(".lobby-main")).toMatchAriaSnapshot(`
      - status
      - region "Franchise selection":
        - heading "Franchise selection" [level=2]
        - group "Choose your Franchise":
          - text: Choose your Franchise
          - list:
            - listitem:
              - radio "Chennai Super Kings (CSK)"
              - text: Chennai Super Kings (CSK)
            - listitem:
              - radio "Mumbai Indians (MI)" [checked]
              - text: Mumbai Indians (MI)
            - listitem:
              - radio "Royal Challengers Bengaluru (RCB)"
              - text: Royal Challengers Bengaluru (RCB)
            - listitem:
              - radio "Kolkata Knight Riders (KKR)"
              - text: Kolkata Knight Riders (KKR)
            - listitem:
              - radio "Delhi Capitals (DC)"
              - text: Delhi Capitals (DC)
            - listitem:
              - radio "Punjab Kings (PBKS)"
              - text: Punjab Kings (PBKS)
            - listitem:
              - radio "Rajasthan Royals (RR)"
              - text: Rajasthan Royals (RR)
            - listitem:
              - radio "Sunrisers Hyderabad (SRH)"
              - text: Sunrisers Hyderabad (SRH)
            - listitem:
              - radio "Gujarat Titans (GT)"
              - text: Gujarat Titans (GT)
            - listitem:
              - radio "Lucknow Super Giants (LSG)"
              - text: Lucknow Super Giants (LSG)
          - status
    `);
    await expect(page.getByRole("region", { name: "Game controls" })).toMatchAriaSnapshot(`
      - region "Game controls":
        - button "Advance to Auction" [disabled]
        - button "Lock Franchise"
        - group "Time left"
        - paragraph: Time left
        - status
        - button "Invite friends"
        - button "People, 1 in the Lobby"
    `);
  });

  test("the invite panel holds the code, timing, next step and Leave Lobby", async ({ page }) => {
    await inSelection(page);
    await page.getByRole("button", { name: "Invite friends" }).click();
    await expect(page.locator(".fab-invite")).toMatchAriaSnapshot(`
      - region "Invite friends":
        - heading "Invite friends" [level=2]
        - text: /Lobby code.*/
        - button "Copy link"
        - paragraph
        - paragraph: /http.*/
        - paragraph: Standard timing. 1 of 10 places taken.
        - button "Leave Lobby"
    `);
  });
});
