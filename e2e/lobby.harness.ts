import { expect, type Page } from "@playwright/test";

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
