// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { SquadEntry } from "../server/protocol/protocol.schema";
import SquadView from "./squad-view.component";

afterEach(cleanup);

/**
 * Builds a Squad entry.
 *
 * @param name - The Cricketer's name.
 * @param autoFilled - Whether the server handed them out.
 * @returns The entry.
 */
function entry(name: string, autoFilled = false): SquadEntry {
  return {
    cricketer: {
      id: name,
      name,
      role: "Batter",
      country: "India",
      capped: true,
      basePriceLakh: 20,
      overall: 60,
    },
    priceLakh: 150,
    autoFilled,
  };
}

describe("the Squad view", () => {
  it("shows progress against each minimum in words, not just colour", () => {
    render(<SquadView squad={[entry("Ann One"), entry("Ann Two")]} />);
    expect(screen.getByText("Batters").parentElement?.textContent).toMatch(/2 of 3 needed/);
    expect(screen.getByText("Wicketkeepers").parentElement?.textContent).toMatch(/0 of 2 needed/);
    expect(screen.getByText("Overseas").parentElement?.textContent).toMatch(/at most 6/);
  });

  it("says when a minimum is met", () => {
    render(<SquadView squad={[entry("A"), entry("B"), entry("C")]} />);
    expect(screen.getByText("Batters").parentElement?.textContent).toMatch(/met/);
  });

  it("lists the Cricketers with their price and marks the auto-filled ones", () => {
    render(<SquadView squad={[entry("Bought One"), entry("Given One", true)]} />);
    expect(screen.getByText("Bought One")).toBeTruthy();
    const given = screen.getByText("Given One").closest("li");
    expect(given?.textContent).toMatch(/auto-filled/);
    expect(given?.textContent).toMatch(/₹1.5 crore/);
    expect(screen.getByText("Bought One").closest("li")?.textContent).not.toMatch(/auto-filled/);
  });

  it("explains a short Squad once the Auction is over, but not before", () => {
    const { rerender } = render(<SquadView squad={[entry("A")]} />);
    expect(screen.queryByText(/places short of 15/)).toBeNull();
    rerender(<SquadView squad={[entry("A")]} auctionOver />);
    expect(screen.getByText(/14 places short of 15/)).toBeTruthy();
  });

  it("says so when the Squad is empty", () => {
    render(<SquadView squad={[]} />);
    expect(screen.getByText(/No Cricketers yet/)).toBeTruthy();
  });
});
