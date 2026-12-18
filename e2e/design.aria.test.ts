import { expect, test } from "@playwright/test";

test.describe("design gallery accessibility tree", () => {
  test("keeps its structure when only the styling changes", async ({ page }) => {
    await page.goto("/design");
    await expect(page.locator("main")).toMatchAriaSnapshot(`
      - main:
        - heading "Design preview" [level=1]
        - paragraph: Every shared building block, for checking the look. Try Pause motion above.
        - heading "Franchise codes" [level=2]
        - list "Franchise codes":
          - listitem: CSK
          - listitem: MI
          - listitem: RCB
          - listitem: KKR
          - listitem: DC
          - listitem: PBKS
          - listitem: RR
          - listitem: SRH
          - listitem: GT
          - listitem: LSG
        - heading "Layout" [level=2]
        - region "Match":
          - heading "Match" [level=2]
        - region "Scorecard":
          - heading "Scorecard" [level=2]
        - heading "Glass" [level=2]
        - region "Glass panel":
          - heading "Glass panel" [level=3]
          - paragraph: The everyday surface. Blurred and tinted, with a solid fallback.
        - region "Raised panel":
          - heading "Raised panel" [level=3]
          - paragraph: For things that sit above the page, such as a form or a bid bar.
        - heading "Buttons and fields" [level=2]
        - region "Buttons":
          - heading "Buttons" [level=3]
          - button "Primary"
          - button "Secondary"
          - button "Quiet"
          - button "Disabled" [disabled]
        - region "Fields":
          - heading "Fields" [level=3]
          - text: Display name
          - textbox "Display name"
          - text: Timing
          - combobox "Timing":
            - option "Standard" [selected]
            - option "Relaxed"
        - heading "Alert" [level=2]
        - alert:
          - strong: That code has a letter we do not use.
          - text: Codes are six characters, like KQ7M4C.
        - heading "Motion" [level=2]
        - group "Motion set":
          - heading "Motion set" [level=3]
          - paragraph: Bidding live
          - paragraph: /₹\\d+\\.\\d+ cr/
          - paragraph: "Phase: Auction to Squad"
    `);
  });

  test("keeps the shell header: brand, Pause motion button and notice", async ({ page }) => {
    await page.goto("/design");
    await expect(page.locator("header")).toMatchAriaSnapshot(`
      - banner:
        - text: IPL Sim
        - button "Pause motion"
        - paragraph:
          - strong: Unofficial fan project.
          - text: Not affiliated with, endorsed by or connected to the IPL, the BCCI, any franchise or any player. Names are used as text only.
          - link "Takedown and data":
            - /url: /takedown
    `);
  });
});
