import { type Browser, expect, type Page } from "@playwright/test";

/** The Admin's name in the Lobbies these tests create. */
export const ADMIN_NAME = "Hari";

/** The accessible name of the button that opens the invite panel. */
export const INVITE_BUTTON = "Invite friends";

/** The accessible name of the button that opens the people panel, such as "People, 2 in the Lobby". */
export const PEOPLE_BUTTON = /^People, \d+ in the Lobby$/;

/**
 * Opens a Lobby as its Admin and waits for the Franchise selection that starts with it.
 *
 * @param page - The Admin's page.
 */
export async function openLobbyAsAdmin(page: Page) {
  await page.goto("/");
  await expect(page.locator("[data-hydrated=true]")).toBeVisible();
  await page.locator("#create-name").fill(ADMIN_NAME);
  await page.getByRole("button", { name: "Create Lobby" }).click();
  await expect(page.getByRole("group", { name: "Choose your Franchise" })).toBeVisible();
}

/**
 * Joins a Lobby by its code from the Home page.
 *
 * @param page - The friend's page.
 * @param code - The Lobby code to join.
 * @param name - The name the friend joins with.
 */
export async function joinLobby(page: Page, code: string, name: string) {
  await page.goto("/");
  await expect(page.locator("[data-hydrated=true]")).toBeVisible();
  await page.getByRole("tab", { name: "Join" }).click();
  await page.getByLabel("Lobby code").fill(code);
  await page.locator("#join-name").fill(name);
  await page.getByRole("button", { name: "Join Lobby" }).click();
  await expect(page.getByRole("group", { name: "Choose your Franchise" })).toBeVisible();
}

/**
 * Reads the Lobby code from the invite panel, opening the panel first.
 *
 * @param page - The Admin's page.
 * @returns The six-character Lobby code.
 */
export async function readLobbyCode(page: Page): Promise<string> {
  await page.getByRole("button", { name: INVITE_BUTTON }).click();
  return (await page.locator(".code-plate").textContent()) ?? "";
}

/** The Franchise names used when a test needs one plaque picked and another held. */
export const PICKED_FRANCHISE = /Mumbai Indians/;

/** The Franchise a friend Locks in tests, so the host sees it held. */
export const FRIEND_FRANCHISE = /Chennai Super Kings/;

/**
 * Waits for every animation that ends by itself (entrances, fades), so text still fading in is not judged for contrast.
 *
 * @param page - The page to settle.
 */
export async function settleFiniteAnimations(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(
          (animation) => animation.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY,
        )
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
}

/**
 * Lists the animations that loop forever and are still running.
 *
 * @param page - The page to look at.
 * @returns The CSS names of the looping animations; empty when everything is still.
 */
export function runningLoopingAnimations(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    document
      .getAnimations()
      .filter(
        (animation) =>
          animation.effect?.getTiming().iterations === Number.POSITIVE_INFINITY &&
          animation.playState === "running",
      )
      .map((animation) => (animation as CSSAnimation).animationName),
  );
}

/**
 * Has a friend join the Admin's Lobby and Lock a Franchise, then waits for the Admin to see it held.
 *
 * @param browser - The browser to open the friend's page in.
 * @param host - The Admin's page.
 * @returns The friend's page.
 */
export async function friendLocksFranchise(browser: Browser, host: Page): Promise<Page> {
  const code = await readLobbyCode(host);
  const friend = await (await browser.newContext()).newPage();
  await joinLobby(friend, code, "Ann");
  await friend.getByRole("radio", { name: FRIEND_FRANCHISE }).check();
  await friend.getByRole("button", { name: "Lock Franchise" }).click();
  await expect(host.locator(".tile.held")).toBeVisible();
  return friend;
}

/**
 * Takes a two-person Lobby (the Admin and Ann) from Franchise selection into the Auction.
 *
 * @param browser - The browser to open Ann's page in.
 * @param host - The Admin's page, already in Franchise selection.
 * @returns Ann's page.
 */
export async function startAuction(browser: Browser, host: Page): Promise<Page> {
  const friend = await friendLocksFranchise(browser, host);
  await host.getByRole("radio", { name: PICKED_FRANCHISE }).check();
  await host.getByRole("button", { name: "Lock Franchise" }).click();
  await host.getByRole("button", { name: INVITE_BUTTON }).click();
  await host.getByRole("button", { name: "Advance to Auction" }).click();
  await expect(host.getByRole("region", { name: "Current Lot" })).toBeVisible();
  return friend;
}
