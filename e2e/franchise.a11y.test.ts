import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import {
  friendLocksFranchise,
  INVITE_BUTTON,
  openLobbyAsAdmin,
  PEOPLE_BUTTON,
  PICKED_FRANCHISE,
  runningLoopingAnimations,
  settleFiniteAnimations,
} from "./lobby.harness";
import {
  LAPTOP_WIDTH,
  MIN_REFLOW_WIDTH,
  MIN_TARGET_SIZE,
  PHONE_WIDTH,
  REVIEW_HEIGHT,
  ZOOMED_TEXT_SIZE,
} from "./viewports.const";

/** The accessible name of the button that pauses motion. */
const PAUSE_MOTION = /Pause motion/;

/**
 * Puts the dock's clock in its fastest-beating state without waiting for the minute to run down. The real thresholds
 * are covered by the `dock-pulse.service` unit tests; here only the look of that state is under test.
 *
 * @param page - The Admin's page.
 */
async function forceUrgentBeat(page: Page) {
  await page.locator(".dock").evaluate((dock) => dock.setAttribute("data-pulse", "urgent"));
}

/**
 * Reads the animation running on the dock's clock.
 *
 * @param page - The Admin's page.
 * @returns The CSS animation name and play state; the name is "none" when nothing is running.
 */
function clockAnimation(page: Page) {
  return page.locator(".dock .dock-clock").evaluate((clock) => {
    const style = getComputedStyle(clock);
    return { name: style.animationName, state: style.animationPlayState };
  });
}

/**
 * Applies a way of asking for less motion: the system setting, or the page's Pause motion button.
 *
 * @param page - The Admin's page.
 * @param how - Which way to apply.
 */
async function askForStillness(page: Page, how: "system" | "button") {
  await page.emulateMedia({ reducedMotion: how === "system" ? "reduce" : "no-preference" });
  await openLobbyAsAdmin(page);
  if (how === "button") await page.getByRole("button", { name: PAUSE_MOTION }).click();
}

test.describe("Franchise selection motion", () => {
  test("the clock beats, and the beat is running, when motion is allowed", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openLobbyAsAdmin(page);
    await forceUrgentBeat(page);
    expect(await clockAnimation(page)).toEqual({ name: "heartbeat", state: "running" });
    expect(await runningLoopingAnimations(page)).toContain("heartbeat");
  });

  for (const how of ["system", "button"] as const) {
    test(`the clock holds still, and nothing loops anywhere, once motion is stilled by the ${how}`, async ({
      page,
    }) => {
      await askForStillness(page, how);
      await page.getByRole("radio", { name: PICKED_FRANCHISE }).check();
      await forceUrgentBeat(page);
      expect((await clockAnimation(page)).name).toBe("none");
      expect(await runningLoopingAnimations(page)).toEqual([]);
    });
  }
});

test.describe("Franchise selection focus, size and contrast", () => {
  for (const width of [PHONE_WIDTH, LAPTOP_WIDTH]) {
    test(`a focused plaque is never hidden behind the dock at ${width} pixels`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: REVIEW_HEIGHT });
      await openLobbyAsAdmin(page);
      const radios = page.getByRole("radio");
      const lastIndex = (await radios.count()) - 1;
      await radios.nth(lastIndex).focus();
      const plaque = await page.locator("input:focus + .plaque").boundingBox();
      const dock = await page.locator(".dock").boundingBox();
      expect(plaque).not.toBeNull();
      expect(dock).not.toBeNull();
      expect((plaque?.y ?? 0) + (plaque?.height ?? 0)).toBeLessThanOrEqual(dock?.y ?? 0);
    });
  }

  test("makes every plaque, and the Lock and Unlock buttons, at least 44 pixels", async ({
    page,
  }) => {
    await page.setViewportSize({ width: PHONE_WIDTH, height: REVIEW_HEIGHT });
    await openLobbyAsAdmin(page);
    for (const radio of await page.getByRole("radio").all()) {
      const box = await radio.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(MIN_TARGET_SIZE);
      expect(box?.height).toBeGreaterThanOrEqual(MIN_TARGET_SIZE);
    }
    await page.getByRole("radio", { name: PICKED_FRANCHISE }).check();
    await page.getByRole("button", { name: "Lock Franchise" }).click();
    const unlock = await page.getByRole("button", { name: "Unlock" }).boundingBox();
    expect(unlock?.width).toBeGreaterThanOrEqual(MIN_TARGET_SIZE);
    expect(unlock?.height).toBeGreaterThanOrEqual(MIN_TARGET_SIZE);
  });

  test("keeps the dock and the plaques on screen when text is enlarged at 320 pixels", async ({
    page,
  }) => {
    await page.setViewportSize({ width: MIN_REFLOW_WIDTH, height: REVIEW_HEIGHT });
    await openLobbyAsAdmin(page);
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size;
    }, ZOOMED_TEXT_SIZE);
    for (const locator of [page.locator(".dock"), page.locator(".plaque").first()]) {
      const box = await locator.boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(MIN_REFLOW_WIDTH);
    }
  });

  test("has no WCAG 2.2 AA violations with a plaque selected and another held, and with a Locked person listed", async ({
    browser,
  }) => {
    const host = await (await browser.newContext()).newPage();
    await host.setViewportSize({ width: PHONE_WIDTH, height: REVIEW_HEIGHT });
    await openLobbyAsAdmin(host);
    await friendLocksFranchise(browser, host);
    await host.getByRole("radio", { name: PICKED_FRANCHISE }).check();
    for (const panel of [null, INVITE_BUTTON, PEOPLE_BUTTON]) {
      if (panel) await host.getByRole("button", { name: panel }).click();
      await settleFiniteAnimations(host);
      const results = await new AxeBuilder({ page: host })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual(
        [],
      );
    }
  });

  test("the people panel names a Locked person's Franchise in words", async ({ browser }) => {
    const host = await (await browser.newContext()).newPage();
    await openLobbyAsAdmin(host);
    await friendLocksFranchise(browser, host);
    await host.getByRole("button", { name: PEOPLE_BUTTON }).click();
    await expect(host.locator(".fab-people")).toMatchAriaSnapshot(`
      - region "People in the Lobby":
        - heading "People in the Lobby" [level=2]
        - list "Participants":
          - listitem: Hari (Admin) (you)
          - listitem:
            - text: Ann Franchise CSK
            - button "Remove Ann"
    `);
  });
});
