import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("create and join a Lobby in real browsers", () => {
  test("a host creates a Lobby, a friend joins by code and the host removes them", async ({
    browser,
  }) => {
    const host = await (await browser.newContext()).newPage();
    await host.goto("/");
    await expect(host.locator("[data-hydrated=true]")).toBeVisible();
    await host.locator("#create-name").fill("Hari");
    await host.getByRole("radio", { name: /Relaxed/ }).check();
    await host.getByRole("button", { name: "Create Lobby" }).click();
    await expect(host.getByText(/Relaxed timing/)).toBeVisible();
    const code = (await host.locator(".code").textContent()) ?? "";
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    await expect(host.getByRole("button", { name: "Start game" })).toBeVisible();

    const friend = await (await browser.newContext()).newPage();
    await friend.goto("/");
    await expect(friend.locator("[data-hydrated=true]")).toBeVisible();
    await friend.getByLabel("Lobby code").fill(code.toLowerCase());
    await friend.locator("#join-name").fill("Ann");
    await friend.getByRole("button", { name: "Join Lobby" }).click();
    await expect(friend.getByRole("list", { name: "Participants" })).toContainText("Ann");
    await expect(friend.getByRole("button", { name: "Start game" })).toHaveCount(0);

    // The host sees the friend arrive without reloading.
    await expect(host.getByRole("list", { name: "Participants" })).toContainText("Ann");
    const audit = await new AxeBuilder({ page: host })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(audit.violations.map((violation) => violation.id)).toEqual([]);
    await host.getByRole("button", { name: "Remove Ann" }).click();
    await expect(friend.getByRole("alert")).toContainText("removed you");
  });

  test("a wrong code gives a clear message and can be fixed from the keyboard", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("[data-hydrated=true]")).toBeVisible();
    await page.getByLabel("Lobby code").fill("ZZZ999");
    await page.locator("#join-name").fill("Ann");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("alert")).toContainText("No Lobby has that code");
  });
});
