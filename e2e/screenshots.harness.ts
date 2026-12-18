import { mkdirSync } from "node:fs";
import type { Page } from "@playwright/test";
import { REVIEW_HEIGHT, REVIEW_WIDTHS } from "./viewports.const";

/** Where review screenshots go. The folder is gitignored: screenshots are local only (see ADR 0010). */
export const SCREENSHOT_DIR = "e2e/screenshots";

/**
 * Takes a full-page screenshot of one page at each of the five review widths.
 *
 * @param page - The browser page to drive.
 * @param path - The address path to open, such as `/design`.
 * @param name - A short file-name stem for this view, such as `design`.
 * @returns The file paths written.
 */
export async function shootAllWidths(page: Page, path: string, name: string): Promise<string[]> {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const files: string[] = [];
  for (const width of REVIEW_WIDTHS) {
    await page.setViewportSize({ width, height: REVIEW_HEIGHT });
    await page.goto(path);
    // Let one-off entrance animations finish, so the picture shows the settled page.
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
    const file = `${SCREENSHOT_DIR}/${name}-${width}.png`;
    await page.screenshot({ path: file, fullPage: true });
    files.push(file);
  }
  return files;
}
