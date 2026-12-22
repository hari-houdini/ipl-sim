// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { squadEntry } from "./squad.harness";
import SquadRules from "./squad-rules.component";

beforeAll(() => {
  // jsdom has no modal dialogs, so give it the two methods the dialog uses.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});

afterEach(cleanup);

/** Opens the rules dialog from its button. */
function openRules() {
  fireEvent.click(screen.getByRole("button", { name: /^Squad rules/ }));
  return within(screen.getByRole("dialog", { name: "Squad rules" }));
}

describe("the Squad rules button", () => {
  it("says how many players you have and keeps the rules closed until pressed", () => {
    render(<SquadRules squad={[squadEntry("Ann One"), squadEntry("Ann Two")]} />);
    expect(screen.getByRole("button", { name: "Squad rules, 2 of 15 players" })).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Squad requirements" })).toBeNull();
  });

  it("states every rule in full for screen readers", () => {
    render(<SquadRules squad={[squadEntry("Ann One"), squadEntry("Ann Two")]} />);
    const rules = openRules();
    expect(rules.getByText("2 of 15 players.")).toBeTruthy();
    expect(
      rules.getByRole("button", { name: "Batters: you have 2. At least 3, at most 7." }),
    ).toBeTruthy();
    expect(
      rules.getByRole("button", { name: "Uncapped Indians: you have 0. At least 4." }),
    ).toBeTruthy();
    expect(
      within(rules.getByRole("list", { name: "Squad requirements" })).getAllByRole("listitem"),
    ).toHaveLength(6);
  });

  it("says when a rule is met, not only by colour", () => {
    const keepers = [
      squadEntry("K1", { role: "Wicketkeeper" }),
      squadEntry("K2", { role: "Wicketkeeper" }),
    ];
    render(<SquadRules squad={keepers} />);
    const rule = openRules().getByRole("button", { name: /^Wicketkeepers/ });
    expect(rule.getAttribute("aria-label")).toMatch(/Met\.$/);
    expect(rule.closest("li")?.querySelector("b")?.textContent).toBe("✓ 2");
  });

  it("names a rule's picture when it is pressed, so touch needs no hover", () => {
    render(<SquadRules squad={[]} />);
    const rules = openRules();
    const bowlers = rules.getByRole("button", { name: /^Bowlers/ });
    fireEvent.click(bowlers);
    expect(bowlers.getAttribute("aria-pressed")).toBe("true");
    expect(rules.getByText("Bowlers 4–8")).toBeTruthy();
    fireEvent.click(bowlers);
    expect(rules.queryByText("Bowlers 4–8")).toBeNull();
  });

  it("explains a short Squad once the Auction is over, and closes", () => {
    const { rerender } = render(<SquadRules squad={[squadEntry("A")]} />);
    expect(openRules().queryByText(/unfilled/)).toBeNull();
    rerender(<SquadRules squad={[squadEntry("A")]} auctionOver />);
    expect(screen.getByText("14 places unfilled: no eligible players were left.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
