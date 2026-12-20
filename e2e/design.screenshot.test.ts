import { expect, test } from "@playwright/test";
import { shootAllWidths } from "./screenshots.harness";

// Local review only: run with `pnpm test:screenshots`. CI skips it because screenshots are not committed.
test.skip(
  !process.env.SCREENSHOTS,
  "set SCREENSHOTS=1 (pnpm test:screenshots) to write review screenshots",
);

test("writes the design gallery at the five review widths", async ({ page }) => {
  const files = await shootAllWidths(page, "/design", "design");
  expect(files).toHaveLength(5);
});

test("writes Home at the five review widths", async ({ page }) => {
  const files = await shootAllWidths(page, "/", "home");
  expect(files).toHaveLength(5);
});

test("writes the Lobby at the five review widths", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-hydrated=true]")).toBeVisible();
  await page.locator("#create-name").fill("Hari");
  await page.getByRole("button", { name: "Create Lobby" }).click();
  await expect(page.getByRole("group", { name: "Choose your Franchise" })).toBeVisible();
  const lobbyPath = new URL(page.url()).pathname;
  const files = await shootAllWidths(page, lobbyPath, "lobby");
  expect(files).toHaveLength(5);
});
