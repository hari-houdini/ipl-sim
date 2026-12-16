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

test.describe("moving on from the Lobby", () => {
  test("the Admin starts the game; everyone sees the stage, the countdown and who moves on", async ({
    browser,
  }) => {
    const host = await (await browser.newContext()).newPage();
    await host.goto("/");
    await expect(host.locator("[data-hydrated=true]")).toBeVisible();
    await host.locator("#create-name").fill("Hari");
    await host.getByRole("button", { name: "Create Lobby" }).click();
    const code = (await host.locator(".code").textContent()) ?? "";

    const friend = await (await browser.newContext()).newPage();
    await friend.goto(`/lobby/${code}`);
    await expect(friend.locator("[data-hydrated=true]")).toBeVisible();
    await friend.locator("#lobby-join-name").fill("Ann");
    await friend.getByRole("button", { name: "Join Lobby" }).click();
    await expect(
      friend.getByText(/Waiting for the Admin to move on to the Franchise selection/),
    ).toBeVisible();

    await host.getByRole("button", { name: "Start game" }).click();
    await expect(host.getByRole("heading", { name: "Franchise selection" })).toBeVisible();
    await expect(host.getByText(/Time left in Franchise selection/)).toBeVisible();
    const advance = host.getByRole("button", { name: "Advance to Auction" });
    await expect(advance).toHaveAttribute("aria-disabled", "true");
    await expect(host.getByText(/Waiting for Hari and Ann to Lock a Franchise/)).toBeVisible();
    // The button stays in the keyboard order; pressing it while blocked does nothing.
    await advance.focus();
    await expect(advance).toBeFocused();
    await host.keyboard.press("Enter");
    await expect(host.getByRole("heading", { name: "Franchise selection" })).toBeVisible();

    await expect(friend.getByRole("heading", { name: "Franchise selection" })).toBeVisible();
    await expect(friend.getByText(/Waiting for the Admin to move on to the Auction/)).toBeVisible();
    await expect(friend.getByRole("button", { name: /Advance/ })).toHaveCount(0);
    const audit = await new AxeBuilder({ page: friend })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(audit.violations.map((violation) => violation.id)).toEqual([]);
  });
});

test.describe("dropping out", () => {
  test("someone who leaves a started game is told a Bot took over, and the Admin sees the Bot", async ({
    browser,
  }) => {
    const host = await (await browser.newContext()).newPage();
    await host.goto("/");
    await expect(host.locator("[data-hydrated=true]")).toBeVisible();
    await host.locator("#create-name").fill("Hari");
    await host.getByRole("button", { name: "Create Lobby" }).click();
    const code = (await host.locator(".code").textContent()) ?? "";

    const friend = await (await browser.newContext()).newPage();
    await friend.goto(`/lobby/${code}`);
    await expect(friend.locator("[data-hydrated=true]")).toBeVisible();
    await friend.locator("#lobby-join-name").fill("Ann");
    await friend.getByRole("button", { name: "Join Lobby" }).click();
    await expect(friend.getByRole("button", { name: "Leave Lobby" })).toBeVisible();

    await host.getByRole("button", { name: "Start game" }).click();
    await expect(friend.getByRole("heading", { name: "Franchise selection" })).toBeVisible();

    await friend.getByRole("button", { name: "Leave Lobby" }).click();
    await expect(friend.getByText(/A Bot has taken over your Franchise/)).toBeVisible();
    await expect(friend.getByRole("button", { name: "Join Lobby" })).toHaveCount(0);
    await friend.reload();
    await expect(friend.getByText(/A Bot has taken over your Franchise/)).toBeVisible();
    const audit = await new AxeBuilder({ page: friend })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(audit.violations.map((violation) => violation.id)).toEqual([]);

    await expect(host.getByText("Bot", { exact: true })).toBeVisible();
    await host.getByRole("button", { name: "Leave Lobby" }).click();
    await expect(host.getByText(/A Bot has taken over your Franchise/)).toBeVisible();
    await friend.goto(`/lobby/${code}`);
    await expect(friend.getByText(/This Lobby has ended|A Bot has taken over/)).toBeVisible();
  });
});

test.describe("Franchise selection", () => {
  test("Participants pick and Lock, see what is taken live, and the Admin moves on once everyone has Locked", async ({
    browser,
  }) => {
    const host = await (await browser.newContext()).newPage();
    await host.goto("/");
    await expect(host.locator("[data-hydrated=true]")).toBeVisible();
    await host.locator("#create-name").fill("Hari");
    await host.getByRole("button", { name: "Create Lobby" }).click();
    const code = (await host.locator(".code").textContent()) ?? "";

    const friend = await (await browser.newContext()).newPage();
    await friend.goto(`/lobby/${code}`);
    await expect(friend.locator("[data-hydrated=true]")).toBeVisible();
    await friend.locator("#lobby-join-name").fill("Ann");
    await friend.getByRole("button", { name: "Join Lobby" }).click();
    await host.getByRole("button", { name: "Start game" }).click();

    await friend.getByRole("radio", { name: /Mumbai Indians \(MI\)/ }).check();
    await friend.getByRole("button", { name: "Lock Franchise" }).click();
    await expect(friend.getByText(/You locked Mumbai Indians/)).toBeVisible();
    await expect(
      host.getByRole("radio", { name: /Mumbai Indians \(MI\).*taken by Ann/ }),
    ).toBeDisabled();
    const audit = await new AxeBuilder({ page: friend })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(audit.violations.map((violation) => violation.id)).toEqual([]);

    const advance = host.getByRole("button", { name: "Advance to Auction" });
    await expect(advance).toHaveAttribute("aria-disabled", "true");
    await friend.getByRole("button", { name: "Unlock" }).click();
    await friend.getByRole("radio", { name: /Delhi Capitals \(DC\)/ }).check();
    await friend.getByRole("button", { name: "Lock Franchise" }).click();
    await expect(host.getByRole("radio", { name: /Mumbai Indians \(MI\)/ })).toBeEnabled();

    await host.getByRole("radio", { name: /Mumbai Indians \(MI\)/ }).check();
    await host.getByRole("button", { name: "Lock Franchise" }).click();
    await expect(advance).not.toHaveAttribute("aria-disabled", "true");
    await advance.click();
    await expect(host.getByRole("heading", { name: "Auction" })).toBeVisible();
    await expect(
      host.getByRole("list", { name: "Participants" }).getByRole("listitem"),
    ).toHaveCount(10);
    await expect(friend.getByRole("heading", { name: "Auction" })).toBeVisible();
  });
});
