// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuctionView } from "../server/protocol/protocol.schema";
import AuctionLot from "./auction-lot.component";

afterEach(cleanup);

/** The Lot used in the tests: bidding opens at 3 000 and closes at 18 000 on the server's clock. */
const LOT: NonNullable<AuctionView["lot"]> = {
  lot: 2,
  cricketer: {
    id: "c-001",
    name: "Fixture Cricketer 1",
    role: "Batter",
    country: "India",
    capped: true,
    basePriceLakh: 200,
    overall: 95,
  },
  set: "Marquee",
  opensAt: 3000,
  endsAt: 18_000,
  currentBidLakh: null,
  leaderId: null,
  nextBidLakh: 200,
};

/** The Participants in the tests: Hari (the viewer) and Ann. */
const PEOPLE = [
  {
    id: "p1",
    name: "Hari",
    franchise: "CSK",
    locked: true,
    isAdmin: true,
    isBot: false,
    purseLakh: 10_000,
    squad: [],
    xiLocked: false,
  },
  {
    id: "p2",
    name: "Ann",
    franchise: "MI",
    locked: true,
    isAdmin: false,
    isBot: false,
    purseLakh: 9000,
    squad: [],
    xiLocked: false,
  },
];

/**
 * Shows the Lot with sensible defaults.
 *
 * @param overrides - What to change about the Lot, the time or the callback.
 * @returns The spy that records bids.
 */
function show(
  overrides: {
    lot?: Partial<typeof LOT>;
    serverNow?: number;
    onBid?: () => void;
    youId?: string;
    finished?: boolean;
    result?: NonNullable<AuctionView["lastResult"]>;
    upcoming?: AuctionView["upcoming"];
  } = {},
) {
  const onBid = overrides.onBid ?? vi.fn();
  const lot = { ...LOT, ...overrides.lot };
  render(
    <AuctionLot
      auction={{
        lot: overrides.finished ? null : lot,
        lotsDone: 1,
        lotsTotal: 24,
        finished: overrides.finished ?? false,
        lastResult: overrides.result ?? null,
        upcoming: overrides.upcoming ?? [],
      }}
      serverNow={overrides.serverNow ?? 5000}
      participants={PEOPLE}
      youId={overrides.youId ?? "p1"}
      onBid={onBid}
      now={() => 0}
      tickMs={1000}
    />,
  );
  return onBid;
}

describe("the Lot on the block", () => {
  it("shows only the permitted facts: Role, capped status, country, Base Price and overall rating", () => {
    show();
    expect(screen.getByRole("heading", { name: "Fixture Cricketer 1" })).toBeTruthy();
    for (const fact of ["Batter", "India", "Capped", "₹2 crore", "95"]) {
      expect(screen.getAllByText(fact).length).toBeGreaterThan(0);
    }
    expect(screen.queryByText(/batting|bowling|fielding|clutch|consistency/i)).toBeNull();
  });

  it("counts down to the end, hiding the ticking digits from assistive technology", () => {
    show({ serverNow: 5000 });
    const clock = screen.getByText("0:13");
    expect(clock.getAttribute("aria-hidden")).toBe("true");
  });

  it("during the preview says when bidding opens and blocks the button", () => {
    show({ serverNow: 1000 });
    expect(screen.getByText(/Bidding opens in 2/)).toBeTruthy();
    const button = screen.getByRole("button", { name: /Bid ₹2 crore/ });
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText(/Bidding opens when the preview ends/)).toBeTruthy();
  });

  it("lets you bid the next price once bidding is open", () => {
    const onBid = show();
    fireEvent.click(screen.getByRole("button", { name: "Bid ₹2 crore" }));
    expect(onBid).toHaveBeenCalledWith(2, 200);
  });

  it("shows the top bid and who leads, and does not let the leader bid again", () => {
    const onBid = show({ lot: { currentBidLakh: 200, leaderId: "p1", nextBidLakh: 225 } });
    expect(screen.getByText(/Top bid/)).toBeTruthy();
    expect(screen.getByText(/You lead/)).toBeTruthy();
    const button = screen.getByRole("button", { name: "Bid ₹2.25 crore" });
    expect(button.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(button);
    expect(onBid).not.toHaveBeenCalled();
  });

  it("names someone else as the leader", () => {
    show({ lot: { currentBidLakh: 200, leaderId: "p2", nextBidLakh: 225 } });
    expect(screen.getByText(/Ann/)).toBeTruthy();
  });

  it("says why you cannot bid when the price is more than your Purse", () => {
    show({ lot: { nextBidLakh: 20_000 } });
    expect(screen.getByText(/enough Purse/)).toBeTruthy();
  });

  it("shows your Purse and Squad counters", () => {
    show();
    expect(screen.getByText(/Your Purse/)).toBeTruthy();
    expect(screen.getByText("₹100 crore")).toBeTruthy();
    expect(screen.getByText(/0 of 15/)).toBeTruthy();
  });

  it("shows how the last Lot ended where everyone can see it", () => {
    show({
      result: {
        lot: 1,
        cricketerName: "Fixture Cricketer 9",
        cricketer: { ...LOT.cricketer, name: "Fixture Cricketer 9" },
        winnerId: "p2",
        amountLakh: 150,
      },
    });
    expect(screen.getByText("Fixture Cricketer 9 sold to Ann for ₹1.5 crore.")).toBeTruthy();
  });

  it("says when the last Lot went unsold", () => {
    show({
      result: {
        lot: 1,
        cricketerName: "Fixture Cricketer 9",
        cricketer: { ...LOT.cricketer, name: "Fixture Cricketer 9" },
        winnerId: null,
        amountLakh: null,
      },
    });
    expect(screen.getByText("Fixture Cricketer 9 went unsold.")).toBeTruthy();
  });

  it("gives screen reader users the time left on the Lot at milestones", () => {
    show({ serverNow: 5000 });
    expect(screen.getAllByRole("status", { hidden: true }).length).toBeGreaterThan(0);
  });

  it("says which Set the Lot is in", () => {
    show();
    expect(screen.getByText("Marquee Set")).toBeTruthy();
  });

  it("lists the upcoming Lots in order with only the permitted facts, read only", () => {
    show({
      upcoming: [
        {
          cricketer: { ...LOT.cricketer, id: "c-2", name: "Next One", role: "Bowler" },
          set: "Marquee",
        },
        {
          cricketer: { ...LOT.cricketer, id: "c-3", name: "Then Two", role: "Wicketkeeper" },
          set: "Capped",
        },
      ],
    });
    const items = screen
      .getAllByRole("listitem")
      .filter((item) => /Next One|Then Two/.test(item.textContent ?? ""));
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining("Next One"),
      expect.stringContaining("Then Two"),
    ]);
    expect(items[1].textContent).toMatch(/Wicketkeeper/);
    expect(items[1].textContent).toMatch(/Capped/);
    expect(items[0].querySelector("button")).toBeNull();
  });

  it("explains which Squad rule blocks the bid", () => {
    show({ youId: "p1", lot: { nextBidLakh: 20_000 } });
    expect(screen.getByText("You do not have enough Purse for that bid.")).toBeTruthy();
  });

  it("says when every Lot is done", () => {
    show({ finished: true });
    expect(screen.getByText(/All Lots are done/)).toBeTruthy();
  });
});
