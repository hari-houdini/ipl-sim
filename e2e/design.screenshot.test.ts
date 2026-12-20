import { expect, test } from "@playwright/test";
import { openLobbyAsAdmin } from "./lobby.harness";
import { shootAllWidths } from "./screenshots.harness";
import { REVIEW_WIDTHS } from "./viewports.const";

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
  await openLobbyAsAdmin(page);
  const files = await shootAllWidths(page, new URL(page.url()).pathname, "lobby");
  expect(files).toHaveLength(REVIEW_WIDTHS.length);
});
