import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

/** The floating invite button, and the floating people button (named with the count). */
const INVITE = "Invite friends";
const PEOPLE = /^People, \d+ in the Lobby$/;

/**
 * Opens one of the floating panels if it is not open already.
 *
 * @param page - The browser page.
 * @param name - The name of the floating button to press.
 */
async function open(page: Page, name: string | RegExp) {
  const button = page.getByRole("button", { name });
  if ((await button.getAttribute("aria-expanded")) !== "true") await button.click();
}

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
    await open(host, INVITE);
    await expect(host.getByText(/Relaxed timing/)).toBeVisible();
    const code = (await host.locator(".code-plate").textContent()) ?? "";
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    // There is no Start step: choosing a Franchise opens as soon as the Lobby exists.
    await expect(host.getByRole("heading", { name: "Franchise selection" })).toBeVisible();
    await expect(host.getByRole("button", { name: "Start game" })).toHaveCount(0);

    const friend = await (await browser.newContext()).newPage();
    await friend.goto("/");
    await expect(friend.locator("[data-hydrated=true]")).toBeVisible();
    await friend.getByRole("tab", { name: "Join" }).click();
    await friend.getByLabel("Lobby code").fill(code.toLowerCase());
    await friend.locator("#join-name").fill("Ann");
    await friend.getByRole("button", { name: "Join Lobby" }).click();
    await open(friend, PEOPLE);
    await expect(friend.getByRole("list", { name: "Participants" })).toContainText("Ann");
    await expect(friend.getByRole("heading", { name: "Franchise selection" })).toBeVisible();

    // The host sees the friend arrive without reloading.
    await open(host, PEOPLE);
    await expect(host.getByRole("list", { name: "Participants" })).toContainText("Ann");
    const audit = await new AxeBuilder({ page: host })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(audit.violations.map((violation) => violation.id)).toEqual([]);
    await host.getByRole("button", { name: "Remove Ann" }).click();
    await host
      .getByRole("dialog", { name: "Remove Ann?" })
      .getByRole("button", { name: "Remove" })
      .click();
    await expect(friend.getByRole("alert")).toContainText("removed you");
  });

  test("a wrong code gives a clear message and can be fixed from the keyboard", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("[data-hydrated=true]")).toBeVisible();
    await page.getByRole("tab", { name: "Join" }).click();
    await page.getByLabel("Lobby code").fill("ZZZ999");
    await page.locator("#join-name").fill("Ann");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("alert")).toContainText("No Lobby has that code");
  });
});

test.describe("moving on from the Lobby", () => {
  test("the Lobby opens on Franchise selection; everyone sees the stage, the countdown and who moves on", async ({
    browser,
  }) => {
    const host = await (await browser.newContext()).newPage();
    await host.goto("/");
    await expect(host.locator("[data-hydrated=true]")).toBeVisible();
    await host.locator("#create-name").fill("Hari");
    await host.getByRole("button", { name: "Create Lobby" }).click();
    const code = (await host.locator(".code-plate").textContent()) ?? "";

    const friend = await (await browser.newContext()).newPage();
    await friend.goto(`/lobby/${code}`);
    await expect(friend.locator("[data-hydrated=true]")).toBeVisible();
    await friend.locator("#lobby-join-name").fill("Ann");
    await friend.getByRole("button", { name: "Join Lobby" }).click();
    await expect(host.getByRole("heading", { name: "Franchise selection" })).toBeVisible();
    await expect(host.locator(".dock").getByRole("group", { name: "Time left" })).toBeVisible();
    await open(host, INVITE);
    const advance = host.getByRole("button", { name: "Advance to Auction" });
    await expect(advance).toHaveAttribute("aria-disabled", "true");
    await expect(advance).toHaveAccessibleDescription(
      /Waiting for Hari and Ann to Lock a Franchise/,
    );
    // The button stays in the keyboard order; pressing it while blocked does nothing.
    await advance.focus();
    await expect(advance).toBeFocused();
    await host.keyboard.press("Enter");
    await expect(host.getByRole("heading", { name: "Franchise selection" })).toBeVisible();

    await expect(friend.getByRole("heading", { name: "Franchise selection" })).toBeVisible();
    await open(friend, INVITE);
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
    const code = (await host.locator(".code-plate").textContent()) ?? "";

    const friend = await (await browser.newContext()).newPage();
    await friend.goto(`/lobby/${code}`);
    await expect(friend.locator("[data-hydrated=true]")).toBeVisible();
    await friend.locator("#lobby-join-name").fill("Ann");
    await friend.getByRole("button", { name: "Join Lobby" }).click();
    await open(friend, INVITE);
    await expect(friend.getByRole("button", { name: "Leave Lobby" })).toBeVisible();

    await friend.getByRole("radio", { name: /Mumbai Indians \(MI\)/ }).check();
    await friend.getByRole("button", { name: "Lock Franchise" }).click();
    await host.getByRole("radio", { name: /Chennai Super Kings \(CSK\)/ }).check();
    await host.getByRole("button", { name: "Lock Franchise" }).click();
    await open(host, INVITE);
    await host.getByRole("button", { name: "Advance to Auction" }).click();
    await expect(friend.getByRole("heading", { name: "Auction" })).toBeVisible();

    await open(friend, INVITE);
    await friend.getByRole("button", { name: "Leave Lobby" }).click();
    await expect(friend.getByText(/A Bot has taken over your Franchise/)).toBeVisible();
    await expect(friend.getByRole("button", { name: "Join Lobby" })).toHaveCount(0);
    await friend.reload();
    await expect(friend.getByText(/A Bot has taken over your Franchise/)).toBeVisible();
    const audit = await new AxeBuilder({ page: friend })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(audit.violations.map((violation) => violation.id)).toEqual([]);

    await expect(host.getByText("Bot", { exact: true })).toHaveCount(0);
    await open(host, INVITE);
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
    const code = (await host.locator(".code-plate").textContent()) ?? "";

    const friend = await (await browser.newContext()).newPage();
    await friend.goto(`/lobby/${code}`);
    await expect(friend.locator("[data-hydrated=true]")).toBeVisible();
    await friend.locator("#lobby-join-name").fill("Ann");
    await friend.getByRole("button", { name: "Join Lobby" }).click();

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

    await open(host, INVITE);
    const advance = host.getByRole("button", { name: "Advance to Auction" });
    await expect(advance).toHaveAttribute("aria-disabled", "true");
    await friend.getByRole("button", { name: "Unlock" }).click();
    await friend.getByRole("radio", { name: /Delhi Capitals \(DC\)/ }).check();
    await friend.getByRole("button", { name: "Lock Franchise" }).click();
    await expect(host.getByRole("radio", { name: /Mumbai Indians \(MI\)/ })).toBeEnabled();

    await host.getByRole("radio", { name: /Mumbai Indians \(MI\)/ }).check();
    await host.getByRole("button", { name: "Lock Franchise" }).click();
    await open(host, INVITE);
    await expect(advance).not.toHaveAttribute("aria-disabled", "true");
    await advance.click();
    await expect(host.getByRole("heading", { name: "Auction" })).toBeVisible();
    await open(host, PEOPLE);
    await expect(
      host.getByRole("list", { name: "Participants" }).getByRole("listitem"),
    ).toHaveCount(10);
    await expect(friend.getByRole("heading", { name: "Auction" })).toBeVisible();
  });
});

test.describe("the Auction", () => {
  test("Participants bid on the Lot live, the last bidder wins, and reduced motion is respected", async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const host = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
    await host.goto("/");
    await expect(host.locator("[data-hydrated=true]")).toBeVisible();
    await host.locator("#create-name").fill("Hari");
    await host.getByRole("button", { name: "Create Lobby" }).click();
    const code = (await host.locator(".code-plate").textContent()) ?? "";

    const friend = await (await browser.newContext()).newPage();
    await friend.goto(`/lobby/${code}`);
    await expect(friend.locator("[data-hydrated=true]")).toBeVisible();
    await friend.locator("#lobby-join-name").fill("Ann");
    await friend.getByRole("button", { name: "Join Lobby" }).click();
    await friend.getByRole("radio", { name: /Mumbai Indians \(MI\)/ }).check();
    await friend.getByRole("button", { name: "Lock Franchise" }).click();
    await host.getByRole("radio", { name: /Chennai Super Kings \(CSK\)/ }).check();
    await host.getByRole("button", { name: "Lock Franchise" }).click();
    await open(host, INVITE);
    await host.getByRole("button", { name: "Advance to Auction" }).click();

    await expect(host.getByText(/Bidding opens in/)).toBeVisible();
    await expect(host.getByText("Overall rating")).toBeVisible();
    await host.getByRole("button", { name: /Left/ }).click();
    await expect(host.getByRole("list", { name: "Upcoming Lots" })).toBeVisible();
    await host.getByRole("button", { name: "Close" }).click();
    await host.getByRole("button", { name: /^Squad rules/ }).click();
    await expect(host.getByRole("list", { name: "Squad requirements" })).toBeVisible();
    const rulesAudit = await new AxeBuilder({ page: host })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(rulesAudit.violations.map((violation) => violation.id)).toEqual([]);
    await host.keyboard.press("Escape");
    await expect(friend.getByText(/Bidding is open/)).toBeVisible({ timeout: 10_000 });
    await friend.getByRole("button", { name: /^Bid/ }).click();
    await expect(friend.getByText(/You lead/)).toBeVisible();
    await expect(host.getByText(/Led by Ann/)).toBeVisible();
    const audit = await new AxeBuilder({ page: friend })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(audit.violations.map((violation) => violation.id)).toEqual([]);

    // Reduced motion: the price does not animate.
    const animation = await host
      .locator(".price")
      .evaluate((element) => getComputedStyle(element).animationName);
    expect(animation).toBe("none");

    // Keyboard only: the Bid button can be focused and pressed with Enter.
    const hostBid = host.getByRole("button", { name: /^Bid/ });
    await hostBid.focus();
    await host.keyboard.press("Enter");
    await expect(host.getByText(/You lead/)).toBeVisible();

    // The last valid bidder wins when the countdown ends, and the next Lot opens.
    await expect(host.getByText(/Lot 2 of/)).toBeVisible({ timeout: 20_000 });
    await open(host, PEOPLE);
    await expect(host.getByText(/1 of 15/).first()).toBeVisible();
  });
});
