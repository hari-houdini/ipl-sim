import { expect, test } from "@playwright/test";
import { openPlayingXi, SAVED_XI } from "./playing-xi.harness";

test.describe("Playing XI accessibility tree", () => {
  test("empty: no XI, no Impact Player, and everyone on the bench", async ({ page }) => {
    await openPlayingXi(page);
    await expect(page.getByRole("region", { name: "Batting order" })).toMatchAriaSnapshot(`
      - region "Batting order":
        - heading "Batting order" [level=3]
        - paragraph: Drag, or press and then press another place. After pressing, arrow keys also move and Escape cancels.
        - paragraph: No one in your XI yet. Add Cricketers from the bench with +.
        - text: No Impact Player. Press the bolt on a bench Cricketer.
    `);
    await expect(page.getByRole("button", { name: "Lock Playing XI" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect(page.getByRole("list", { name: "Bench" }).getByRole("listitem")).toHaveCount(15);
  });

  test("filled: the numbered order, the armbands and the Impact Player", async ({ page }) => {
    await openPlayingXi(page, { ...SAVED_XI, locked: false });
    await expect(page.getByRole("region", { name: "Batting order" })).toMatchAriaSnapshot(`
      - region "Batting order":
        - heading "Batting order" [level=3]
        - paragraph: Drag, or press and then press another place. After pressing, arrow keys also move and Escape cancels.
        - list:
          - listitem:
            - button "Reorder P1, number 1"
            - text: P1 , Batter, Uncapped Indian, India
            - 'button "C, Captain 2×: P1" [pressed]'
            - 'button "VC, Vice captain 1.5×: P1"'
            - button "Remove P1"
          - listitem:
            - button "Reorder P2, number 2"
            - text: P2 , Wicketkeeper, India
            - 'button "C, Captain 2×: P2"'
            - 'button "VC, Vice captain 1.5×: P2" [pressed]'
            - button "Remove P2"
          - listitem:
            - button "Reorder P3, number 3"
            - text: P3 , All-rounder, India
            - 'button "C, Captain 2×: P3"'
            - 'button "VC, Vice captain 1.5×: P3"'
            - button "Remove P3"
          - listitem:
            - button "Reorder P4, number 4"
            - text: P4 , Bowler, India
            - 'button "C, Captain 2×: P4"'
            - 'button "VC, Vice captain 1.5×: P4"'
            - button "Remove P4"
          - listitem:
            - button "Reorder P5, number 5"
            - text: P5 , Batter, India
            - 'button "C, Captain 2×: P5"'
            - 'button "VC, Vice captain 1.5×: P5"'
            - button "Remove P5"
          - listitem:
            - button "Reorder P6, number 6"
            - text: P6 , Wicketkeeper, India
            - 'button "C, Captain 2×: P6"'
            - 'button "VC, Vice captain 1.5×: P6"'
            - button "Remove P6"
          - listitem:
            - button "Reorder P7, number 7"
            - text: P7 , All-rounder, India
            - 'button "C, Captain 2×: P7"'
            - 'button "VC, Vice captain 1.5×: P7"'
            - button "Remove P7"
          - listitem:
            - button "Reorder P8, number 8"
            - text: P8 , Bowler, India
            - 'button "C, Captain 2×: P8"'
            - 'button "VC, Vice captain 1.5×: P8"'
            - button "Remove P8"
          - listitem:
            - button "Reorder P9, number 9"
            - text: P9 , Batter, India
            - 'button "C, Captain 2×: P9"'
            - 'button "VC, Vice captain 1.5×: P9"'
            - button "Remove P9"
          - listitem:
            - button /Reorder P10, number \\d+/
            - text: P10 , Wicketkeeper, India
            - 'button "C, Captain 2×: P10"'
            - 'button "VC, Vice captain 1.5×: P10"'
            - button "Remove P10"
          - listitem:
            - button /Reorder P11, number \\d+/
            - text: P11 , All-rounder, Overseas, England
            - 'button "C, Captain 2×: P11"'
            - 'button "VC, Vice captain 1.5×: P11"'
            - button "Remove P11"
        - text: "Impact Player: P12 , Bowler, Overseas, England"
        - button "Clear Impact Player P12"
    `);
    await expect(page.getByRole("region", { name: "Bench" })).toMatchAriaSnapshot(`
      - region "Bench":
        - heading "Bench" [level=3]
        - group "Show Role":
          - text: ""
          - radio "Everyone, 4" [checked]
          - text: Everyone, 4
          - radio "Batters, 1"
          - text: Batters, 1
          - radio "Wicketkeepers, 1"
          - text: Wicketkeepers, 1
          - radio "All-rounders, 1"
          - text: All-rounders, 1
          - radio "Bowlers, 1"
          - text: Bowlers, 1
        - list "Bench":
          - listitem:
            - text: P12 , Bowler, Overseas, England
            - 'button "Impact Player: P12" [pressed]'
            - 'button "Add to XI: P12" [disabled]'
          - listitem:
            - text: P13 , Batter, Overseas, England
            - 'button "Impact Player: P13"'
            - 'button "Add to XI: P13" [disabled]'
          - listitem:
            - text: P14 , Wicketkeeper, Overseas, England
            - 'button "Impact Player: P14"'
            - 'button "Add to XI: P14" [disabled]'
          - listitem:
            - text: P15 , All-rounder, Overseas, England
            - 'button "Impact Player: P15"'
            - 'button "Add to XI: P15" [disabled]'
    `);
  });

  test("locked: every control says it is unavailable", async ({ page }) => {
    await openPlayingXi(page, { ...SAVED_XI, locked: true });
    await expect(page.getByRole("region", { name: "Bench" })).toMatchAriaSnapshot(`
      - region "Bench":
        - heading "Bench" [level=3]
        - group "Show Role":
          - text: ""
          - radio "Everyone, 4" [checked]
          - text: Everyone, 4
          - radio "Batters, 1"
          - text: Batters, 1
          - radio "Wicketkeepers, 1"
          - text: Wicketkeepers, 1
          - radio "All-rounders, 1"
          - text: All-rounders, 1
          - radio "Bowlers, 1"
          - text: Bowlers, 1
        - list "Bench":
          - listitem:
            - text: P12 , Bowler, Overseas, England
            - 'button "Impact Player: P12" [disabled] [pressed]'
            - 'button "Add to XI: P12" [disabled]'
          - listitem:
            - text: P13 , Batter, Overseas, England
            - 'button "Impact Player: P13" [disabled]'
            - 'button "Add to XI: P13" [disabled]'
          - listitem:
            - text: P14 , Wicketkeeper, Overseas, England
            - 'button "Impact Player: P14" [disabled]'
            - 'button "Add to XI: P14" [disabled]'
          - listitem:
            - text: P15 , All-rounder, Overseas, England
            - 'button "Impact Player: P15" [disabled]'
            - 'button "Add to XI: P15" [disabled]'
    `);
    await expect(page.getByRole("button", { name: "Unlock Playing XI" })).toBeVisible();
  });

  test("the rules dialog", async ({ page }) => {
    await openPlayingXi(page, { ...SAVED_XI, locked: false });
    await page.getByRole("button", { name: /^Playing XI rules/ }).click();
    await expect(page.getByRole("dialog", { name: "Playing XI rules" })).toMatchAriaSnapshot(`
      - dialog "Playing XI rules":
        - heading "Playing XI rules" [level=2]
        - button "Close"
        - list "Playing XI requirements":
          - listitem:
            - 'button /Cricketers: you have \\d+, needs \\d+\\. Met\\./'
          - listitem:
            - 'button "Overseas, Impact Player included: you have 2, needs 0–4. Met."'
          - listitem:
            - 'button "Bowlers and All-rounders (a guide: bowling is checked on Lock): you have 5, needs 5+. Met."'
          - listitem:
            - 'button "Impact Player: you have 1, needs 1. Met."'
          - listitem:
            - 'button "Captain, 2× points: you have 1, needs 1. Met."'
          - listitem:
            - 'button "Vice captain, 1.5× points: you have 1, needs 1. Met."': VC
        - status
        - heading "Icons" [level=3]
        - list:
          - listitem: Batter
          - listitem: Wicketkeeper
          - listitem: All-rounder
          - listitem: Bowler
          - listitem: Uncapped Indian
          - listitem: Overseas
          - listitem: Impact Player
    `);
  });

  test("an empty Role: the bench says why nobody is listed", async ({ page }) => {
    // P14 plays instead of P11, so all four Wicketkeepers are in the XI.
    const xi = [...SAVED_XI.xi.slice(0, -1), "P14"];
    await openPlayingXi(page, { ...SAVED_XI, xi, locked: false });
    await page.getByRole("radio", { name: /^Wicketkeepers/ }).check({ force: true });
    await expect(page.getByRole("region", { name: "Bench" })).toContainText(
      "All 4 Wicketkeepers are in your XI.",
    );
  });

  test("Deadline passed: Unlock is unavailable and says why", async ({ page }) => {
    await openPlayingXi(page, { ...SAVED_XI, locked: true }, 0);
    const unlock = page.getByRole("button", { name: "Unlock Playing XI" });
    await expect(unlock).toHaveAttribute("aria-disabled", "true");
    await expect(unlock).toHaveAccessibleDescription("The Deadline has passed");
    await expect(unlock).toMatchAriaSnapshot(`- button "Unlock Playing XI" [disabled]`);
  });
});
