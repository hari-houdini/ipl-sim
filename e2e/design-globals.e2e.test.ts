import { expect, test } from "@playwright/test";
import { REVIEW_WIDTHS } from "./viewports.const";

test.describe("Pause motion", () => {
  test("stops the background and remembers the choice across a reload", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/design");
    const toggle = page.getByRole("button", { name: "Pause motion" });
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.click();
    await expect(page.getByRole("button", { name: "Resume motion" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    /** Reads the name of the animation running on the background stripes. */
    const stripes = () =>
      page.evaluate(
        () => getComputedStyle(document.querySelector(".ambient-floor") as Element).animationName,
      );
    expect(await stripes()).toBe("none");
    await page.reload();
    await expect(page.getByRole("button", { name: "Resume motion" })).toBeVisible();
    expect(await stripes()).toBe("none");
  });

  test("starts paused when the system asks for reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/design");
    await expect(page.getByRole("button", { name: "Resume motion" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("lets Resume motion override the system reduced-motion setting", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/design");
    await page.getByRole("button", { name: "Resume motion" }).click();
    const name = await page.evaluate(
      () => getComputedStyle(document.querySelector(".ambient-floor") as Element).animationName,
    );
    expect(name).toBe("mow");
  });

  test("keeps button press feedback while motion is paused", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/design");
    await page.getByRole("button", { name: "Pause motion" }).click();
    await expect(page.locator(".button").first()).not.toHaveCSS("transition-duration", "0s");
  });

  test("keeps the background moving by default", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/design");
    const name = await page.evaluate(
      () => getComputedStyle(document.querySelector(".ambient-floor") as Element).animationName,
    );
    expect(name).toBe("mow");
  });
});

test.describe("layout and sizing", () => {
  test("caps the app at 1200 pixels and centres it on the widest screen", async ({ page }) => {
    await page.setViewportSize({ width: 2560, height: 900 });
    await page.goto("/design");
    const box = await page.locator("main").boundingBox();
    expect(box?.width).toBeLessThanOrEqual(1200);
    expect((box?.x ?? 0) + (box?.width ?? 0) / 2).toBeCloseTo(1280, 0);
  });

  for (const width of [320, ...REVIEW_WIDTHS]) {
    test(`never scrolls sideways at ${width} pixels`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/design");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("makes every button, field and select at least 44 pixels", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 900 });
    await page.goto("/design");
    const sizes = await page.locator("button, input, select").evaluateAll((elements) =>
      elements.map((element) => ({
        width: element.getBoundingClientRect().width,
        height: element.getBoundingClientRect().height,
      })),
    );
    for (const size of sizes) {
      expect(size.height).toBeGreaterThanOrEqual(44);
      expect(size.width).toBeGreaterThanOrEqual(44);
    }
  });

  test("reflows at 200% text size without losing content", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto("/design");
    await page.evaluate(() => {
      document.body.style.fontSize = "200%";
    });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe("glass", () => {
  test("never stacks more than two blurred layers in view", async ({ page }) => {
    await page.goto("/design");
    const deepest = await page.evaluate(() => {
      let deepest = 0;
      for (const element of document.querySelectorAll("*")) {
        let layers = 0;
        for (let node: Element | null = element; node; node = node.parentElement) {
          if (getComputedStyle(node).backdropFilter !== "none") layers += 1;
        }
        deepest = Math.max(deepest, layers);
      }
      return deepest;
    });
    expect(deepest).toBeLessThanOrEqual(2);
  });

  test("falls back to solid surfaces under reduced transparency and more contrast", async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await page.goto("/design");
    const filter = await page
      .locator(".glass-panel")
      .first()
      .evaluate((element) => getComputedStyle(element).backdropFilter);
    expect(filter).toBe("none");
  });

  test("uses real glass when nothing asks for less", async ({ page }) => {
    await page.goto("/design");
    const filter = await page
      .locator(".glass-raised")
      .first()
      .evaluate((element) => getComputedStyle(element).backdropFilter);
    expect(filter).toContain("blur");
  });
});

test.describe("keyboard", () => {
  test("shows a focus ring on the Pause motion button", async ({ page }) => {
    await page.goto("/design");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: /motion/ })).toBeFocused();
    await expect(page.getByRole("button", { name: /motion/ })).toHaveCSS("outline-width", "3px");
  });
});
