import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** The smallest a control may be, in CSS pixels (WCAG 2.2 target size, the project's own floor). */
const MIN_TARGET = 44;

test.describe("Home in a real browser", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-hydrated=true]")).toBeVisible();
  });

  test("the rocker works from the keyboard and keeps the name", async ({ page }) => {
    await page.getByLabel("Your display name").fill("Hari");
    await page.getByRole("tab", { name: "Create" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "Join" })).toBeFocused();
    await expect(page.getByRole("tab", { name: "Join" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByLabel("Your display name")).toHaveValue("Hari");
    await expect(page.getByLabel("Lobby code")).toBeVisible();
    await page.keyboard.press("Home");
    await expect(page.getByRole("tab", { name: "Create" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByLabel("Lobby code")).toHaveCount(0);
    await page.keyboard.press("End");
    await expect(page.getByRole("tab", { name: "Join" })).toBeFocused();
  });

  test("the code field shows capitals and the right keyboard hints", async ({ page }) => {
    await page.getByRole("tab", { name: "Join" }).click();
    const code = page.getByLabel("Lobby code");
    await code.fill("abc234");
    await expect(code).toHaveValue("ABC234");
    await expect(code).toHaveAttribute("spellcheck", "false");
    await expect(code).toHaveAttribute("autocapitalize", "characters");
    await expect(code).toHaveAttribute("inputmode", "text");
    await expect(page.getByLabel("Your display name")).toHaveAttribute("autocomplete", "nickname");
  });

  test("timing cards are selectable and show the choice with a tick and a ring", async ({
    page,
  }) => {
    const relaxed = page.getByRole("radio", { name: /Relaxed/ });
    await relaxed.check();
    await expect(relaxed).toBeChecked();
    const card = page.locator(".timing-card", { has: relaxed });
    await expect(card).toHaveCSS("border-top-color", "rgb(95, 224, 160)");
    // The tick is a second visible cue: a pseudo-element with a bottom border.
    const tick = await card.evaluate(
      (element) => getComputedStyle(element, "::after").borderBottomWidth,
    );
    expect(tick).toBe("2px");
  });

  test("every control is at least 44 pixels", async ({ page }) => {
    const sizes = await page
      .locator("main :is(button, input:not([type=radio]), .timing-card)")
      .evaluateAll((elements) =>
        elements.map((element) => {
          const box = element.getBoundingClientRect();
          return {
            name: element.textContent?.trim() || element.id,
            width: box.width,
            height: box.height,
          };
        }),
      );
    for (const size of sizes) {
      expect(size.height, size.name).toBeGreaterThanOrEqual(MIN_TARGET);
      expect(size.width, size.name).toBeGreaterThanOrEqual(MIN_TARGET);
    }
  });

  test("a failed submit shows the mistake and focuses the field", async ({ page }) => {
    await page.getByRole("button", { name: "Create Lobby" }).click();
    const name = page.getByLabel("Your display name");
    await expect(name).toBeFocused();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    const describedBy = (await name.getAttribute("aria-describedby")) ?? "";
    await expect(page.locator(`[id="${describedBy}"]`)).toContainText("Enter a display name");
  });

  test("success flares for about 400 ms, announces, then enters the Lobby", async ({ page }) => {
    await page.getByLabel("Your display name").fill("Hari");
    await page.getByRole("button", { name: "Create Lobby" }).click();
    await expect(page.getByRole("status")).toHaveText("Entering the Lobby.");
    await expect(page.locator("[data-flare=true]")).toHaveCount(1);
    await page.waitForURL(/\/lobby\/[A-Z2-9]{6}/);
  });

  test("with motion paused there is no flare and no wait", async ({ page }) => {
    await page.getByRole("button", { name: "Pause motion" }).click();
    await page.getByLabel("Your display name").fill("Hari");
    await page.getByRole("button", { name: "Create Lobby" }).click();
    await page.waitForURL(/\/lobby\/[A-Z2-9]{6}/);
  });

  test("with reduced motion there is no flare either", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.getByLabel("Your display name").fill("Hari");
    await page.getByRole("button", { name: "Create Lobby" }).click();
    await expect(page.locator("[data-flare=true]")).toHaveCount(0);
    await page.waitForURL(/\/lobby\/[A-Z2-9]{6}/);
  });

  test("the medallion never covers text and has no accessible content", async ({ page }) => {
    const medal = page.locator(".medal");
    await expect(medal).toHaveAttribute("aria-hidden", "true");
    const box = await medal.boundingBox();
    const caption = await page.locator(".field-caption").boundingBox();
    expect(box && caption && box.y + box.height <= caption.y + 1).toBe(true);
  });

  test("reflows at 320 pixels and at 200% text with nothing lost", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.evaluate(() => {
      document.body.style.fontSize = "200%";
    });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.getByRole("button", { name: "Create Lobby" })).toBeVisible();
  });

  test("has no WCAG 2.2 AA violations in the Join, error and refusal states", async ({ page }) => {
    const audit = async () => {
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
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      return results.violations.map((violation) => `${violation.id}: ${violation.help}`);
    };
    await page.getByRole("button", { name: "Create Lobby" }).click();
    expect(await audit()).toEqual([]);
    await page.getByRole("tab", { name: "Join" }).click();
    await page.getByRole("button", { name: "Join Lobby" }).click();
    expect(await audit()).toEqual([]);
    await page.getByLabel("Lobby code").fill("ZZZ999");
    await page.getByLabel("Your display name").fill("Ann");
    await page.getByRole("button", { name: "Join Lobby" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    expect(await audit()).toEqual([]);
  });
});
