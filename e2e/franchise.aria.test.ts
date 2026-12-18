import { expect, type Page, test } from "@playwright/test";

/**
 * Opens a Lobby as its Admin, starts the game and waits for Franchise selection.
 *
 * @param page - The Admin's page.
 */
async function inSelection(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-hydrated=true]")).toBeVisible();
  await page.locator("#create-name").fill("Hari");
  await page.getByRole("button", { name: "Create Lobby" }).click();
  await page.getByRole("button", { name: "Start game" }).click();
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
          - paragraph: Time left
          - status
          - paragraph: You haven't chosen a Franchise yet.
          - button "Lock Franchise" [disabled]
        - region "0 of 1 owners have a Franchise":
          - text: Franchise selection
          - heading "0 of 1 owners have a Franchise" [level=3]
          - list:
            - listitem: Standard timing
          - button "Advance to Auction" [disabled]
          - paragraph: "Next: Auction"
          - paragraph: Waiting for Hari to Lock a Franchise, or for the Deadline to pass.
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
          - paragraph: Time left
          - status
          - paragraph: You picked Mumbai Indians. Lock it so nobody else can take it.
          - button "Lock Franchise"
        - region "0 of 1 owners have a Franchise":
          - text: Franchise selection
          - heading "0 of 1 owners have a Franchise" [level=3]
          - list:
            - listitem: Standard timing
          - button "Advance to Auction" [disabled]
          - paragraph: "Next: Auction"
          - paragraph: Waiting for Hari to Lock a Franchise, or for the Deadline to pass.
    `);
  });
});
