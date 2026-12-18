import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** The screen sizes checked: a phone and a desktop. */
const SIZES = [
  { name: "phone", width: 390, height: 800 },
  { name: "desktop", width: 1280, height: 800 },
];

for (const size of SIZES) {
  for (const motion of ["no-preference", "reduce"] as const) {
    for (const path of ["/", "/design", "/takedown"]) {
      test(`${path} has no WCAG 2.2 AA violations on ${size.name} (motion: ${motion})`, async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion: motion });
        await page.setViewportSize(size);
        await page.goto(path);
        if (path === "/") await expect(page.locator("[data-hydrated=true]")).toBeVisible();
        // Let one-off entrance animations finish: text that is still fading in cannot be judged for contrast.
        await page.evaluate(() =>
          Promise.all(
            document
              .getAnimations()
              .filter(
                (animation) =>
                  animation.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY,
              )
              .map((animation) => animation.finished),
          ),
        );
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
      });
    }
  }
}
