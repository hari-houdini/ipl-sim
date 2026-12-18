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
