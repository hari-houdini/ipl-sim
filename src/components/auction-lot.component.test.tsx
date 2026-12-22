// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { AuctionView, ParticipantView } from "../server/protocol/protocol.schema";
import AuctionLot from "./auction-lot.component";

beforeAll(() => {
  // jsdom has no dialogs yet, so give it the methods the drawers use.
  HTMLDialogElement.prototype.show = function show() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.showModal = HTMLDialogElement.prototype.show;
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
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
const PEOPLE: ParticipantView[] = [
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
    people?: ParticipantView[];
    lotsDone?: number;
  } = {},
) {
  const onBid = overrides.onBid ?? vi.fn();
  const lot = { ...LOT, ...overrides.lot };
  render(
    <AuctionLot
      auction={{
        lot: overrides.finished ? null : lot,
        lotsDone: overrides.lotsDone ?? 1,
        lotsTotal: 24,
        finished: overrides.finished ?? false,
        lastResult: overrides.result ?? null,
        upcoming: overrides.upcoming ?? [],
      }}
      serverNow={overrides.serverNow ?? 5000}
      participants={overrides.people ?? PEOPLE}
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
    const facts = screen.getByRole("list", { name: "Facts" });
    for (const fact of ["Batter", "India", "Capped", "Base ₹2 crore", "Overall rating", "95"]) {
      expect(within(facts).getByText(fact)).toBeTruthy();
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
    expect(screen.getByText("Led by Ann.")).toBeTruthy();
  });

  it("says why you cannot bid when the price is more than your Purse", () => {
    show({ lot: { nextBidLakh: 20_000 } });
    expect(screen.getByText(/enough Purse/)).toBeTruthy();
  });

  it("shows your Purse and Squad counters", () => {
    show();
    expect(screen.getByText(/Your Purse/)).toBeTruthy();
    expect(screen.getAllByText("₹100 crore").length).toBeGreaterThan(0);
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

  it("lists the upcoming Lots in order with only the permitted facts, read only, in the Left drawer", () => {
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
    fireEvent.click(screen.getByRole("button", { name: /Left/ }));
    const items = within(screen.getByRole("dialog", { name: "Lots left" }))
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

/** A Participant with a Squad entry, for the rail and drawers. */
const BOUGHT = {
  cricketer: { ...LOT.cricketer, id: "c-9", name: "Bought Bowler", role: "Bowler" as const },
  priceLakh: 450,
  autoFilled: false,
};

describe("the stage after a Lot ends", () => {
  /**
   * Shows the Lot, then delivers a new result as the server would.
   *
   * @param winnerId - Who won, or null for unsold.
   */
  function showThenResult(winnerId: string | null) {
    const base = {
      lot: LOT,
      lotsDone: 1,
      lotsTotal: 24,
      finished: false,
      upcoming: [],
    };
    const result = {
      lot: 1,
      cricketerName: "Fixture Cricketer 9",
      cricketer: { ...LOT.cricketer, name: "Fixture Cricketer 9" },
      winnerId,
      amountLakh: winnerId ? 700 : null,
    };
    const props = {
      serverNow: 5000,
      participants: PEOPLE,
      youId: "p1",
      onBid: vi.fn(),
      now: () => 0,
      tickMs: 1000,
    };
    const view = render(<AuctionLot auction={{ ...base, lastResult: null }} {...props} />);
    view.rerender(<AuctionLot auction={{ ...base, lastResult: result }} {...props} />);
  }

  it("keeps the same place and shows the sash and the sale in words for screen readers", () => {
    showThenResult("p2");
    const stage = screen.getByRole("region", { name: "Current Lot" });
    expect(within(stage).getByRole("heading", { name: "Fixture Cricketer 9" })).toBeTruthy();
    expect(within(stage).getByText("Sold for")).toBeTruthy();
    expect(within(stage).getByText("₹7 crore")).toBeTruthy();
    expect(stage.getAttribute("data-mode")).toBe("sold");
    expect(stage.querySelector(".sash")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("shows no sale as unsold, in the same place", () => {
    showThenResult(null);
    const stage = screen.getByRole("region", { name: "Current Lot" });
    expect(stage.getAttribute("data-mode")).toBe("unsold");
    expect(within(stage).getByText("No sale")).toBeTruthy();
  });

  it("goes back to the live Lot after the hold", () => {
    vi.useFakeTimers();
    showThenResult("p2");
    act(() => vi.advanceTimersByTime(3000));
    vi.useRealTimers();
    expect(screen.getByRole("region", { name: "Current Lot" }).getAttribute("data-mode")).toBe(
      "live",
    );
  });
});

describe("an open drawer", () => {
  it("stays non-modal while a Lot's result is shown, so focus and announcements carry on", () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    const base = { lot: LOT, lotsDone: 1, lotsTotal: 24, finished: false, upcoming: [] };
    const props = {
      serverNow: 5000,
      participants: PEOPLE,
      youId: "p1",
      onBid: vi.fn(),
      now: () => 0,
      tickMs: 1000,
    };
    const view = render(<AuctionLot auction={{ ...base, lastResult: null }} {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Sold/ }));
    const result = {
      lot: 1,
      cricketerName: LOT.cricketer.name,
      cricketer: LOT.cricketer,
      winnerId: "p2",
      amountLakh: 700,
    };
    view.rerender(<AuctionLot auction={{ ...base, lastResult: result }} {...props} />);
    expect(screen.getByRole("region", { name: "Current Lot" }).getAttribute("data-mode")).toBe(
      "sold",
    );
    expect(showModal).not.toHaveBeenCalled();
    showModal.mockRestore();
  });
});

describe("the clock bar", () => {
  it("starts full when an Accelerated round Lot opens with its whole, shorter clock", () => {
    show({ lot: { set: "Accelerated round", opensAt: 0, endsAt: 10_000 } });
    const bar = document.querySelector<HTMLElement>(".stage-edge-fill");
    expect(bar?.style.getPropertyValue("--frac")).toBe("1");
  });
});

describe("a new top bid", () => {
  /**
   * Shows a Lot, then raises its top bid one step at a time.
   *
   * @param bids - How many top bids land.
   * @returns The sweep element after each bid, and the stage.
   */
  function bidding(bids: number) {
    const props = {
      serverNow: 5000,
      participants: PEOPLE,
      youId: "p1",
      onBid: vi.fn(),
      now: () => 0,
      tickMs: 1000,
    };
    const base = { lotsDone: 1, lotsTotal: 24, finished: false, upcoming: [], lastResult: null };
    const view = render(<AuctionLot auction={{ ...base, lot: LOT }} {...props} />);
    const sweeps = Array.from(Array(bids).keys(), (step) => {
      const lot = { ...LOT, currentBidLakh: 200 + step * 25, leaderId: "p2" };
      view.rerender(<AuctionLot auction={{ ...base, lot }} {...props} />);
      return document.querySelector(".stage-pulse");
    });
    return { sweeps, stage: screen.getByRole("region", { name: "Current Lot" }) };
  }

  it("sends a fresh sweep across the stage each time", () => {
    const { sweeps } = bidding(2);
    expect(sweeps[0]).toBeTruthy();
    expect(sweeps[1]).toBeTruthy();
    expect(sweeps[1]).not.toBe(sweeps[0]);
  });

  it("becomes a bid war on the fourth top bid for the same Lot", () => {
    expect(bidding(3).stage.hasAttribute("data-war")).toBe(false);
    cleanup();
    expect(bidding(4).stage.hasAttribute("data-war")).toBe(true);
  });
});

describe("the end of the Auction", () => {
  it("fills the same stage with the totals and who the Lobby is waiting for", () => {
    show({ finished: true, people: [{ ...PEOPLE[0], squad: [BOUGHT] }, PEOPLE[1]] });
    const stage = screen.getByRole("region", { name: "Auction complete" });
    expect(stage.getAttribute("data-mode")).toBe("done");
    expect(within(stage).getByRole("heading", { name: "Auction Complete" })).toBeTruthy();
    expect(within(stage).getByText(/Waiting for Hari \(Admin\)/)).toBeTruthy();
  });
});

describe("a Participant who is out", () => {
  const full = Array.from({ length: 15 }, (_, place) => ({
    ...BOUGHT,
    cricketer: { ...BOUGHT.cricketer, id: `c-${place}` },
  }));

  it("sees the reason as a picture, spoken only to screen readers, and no Bid button", () => {
    show({ people: [{ ...PEOPLE[0], squad: full }, PEOPLE[1]] });
    expect(screen.queryByRole("button", { name: /^Bid/ })).toBeNull();
    expect(screen.getByText(/You are out of this Auction/)).toBeTruthy();
    expect(screen.getByText(/Your Squad is full: 15 of 15/)).toBeTruthy();
    expect(screen.queryByText(/^Out: /)).toBeNull();
  });

  it("explains an empty Purse the same way", () => {
    show({ people: [{ ...PEOPLE[0], purseLakh: 5 }, PEOPLE[1]] });
    expect(screen.getByText(/Your Purse is empty/)).toBeTruthy();
  });

  it("marks the plaque for the Participant who is out, in words for screen readers", () => {
    show({ people: [PEOPLE[0], { ...PEOPLE[1], squad: full }] });
    expect(
      screen.getByRole("button", { name: /Ann.*out of the Auction: Squad full/ }),
    ).toBeTruthy();
  });
});

describe("the Participants rail", () => {
  it("shows every Participant with their Franchise, Purse and Squad, and marks You and the top bid in words", () => {
    show({ lot: { currentBidLakh: 200, leaderId: "p2", nextBidLakh: 225 } });
    const rail = screen.getByRole("list", { name: "Franchises in the Auction" });
    const plaques = within(rail).getAllByRole("button");
    expect(plaques).toHaveLength(2);
    expect(plaques[0].textContent).toMatch(/Chennai Super Kings/);
    expect(plaques[0].textContent).toMatch(/\(You\)/);
    expect(plaques[1].textContent).toMatch(/top bid/);
  });

  it("opens a Participant's Squad by Role with the price paid", () => {
    show({ people: [PEOPLE[0], { ...PEOPLE[1], squad: [BOUGHT] }] });
    fireEvent.click(screen.getByRole("button", { name: /Mumbai Indians/ }));
    const drawer = screen.getByRole("dialog", { name: "Mumbai Indians" });
    expect(within(drawer).getByText(", Bowler")).toBeTruthy();
    expect(within(drawer).getByText("Bought Bowler")).toBeTruthy();
    expect(within(drawer).getByText("₹4.5 crore")).toBeTruthy();
  });

  it("closes the drawer with Close and returns focus to the plaque", () => {
    show();
    const plaque = screen.getByRole("button", { name: /Mumbai Indians/ });
    plaque.focus();
    fireEvent.click(plaque);
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Mumbai Indians" })).getByRole("button", {
        name: "Close",
      }),
    );
    expect(document.activeElement).toBe(plaque);
  });
});

describe("the score bug", () => {
  it("counts sold, unsold and left Lots", () => {
    show({ lotsDone: 3, people: [{ ...PEOPLE[0], squad: [BOUGHT] }, PEOPLE[1]] });
    const bug = screen.getByRole("list", { name: "Auction status" });
    expect(within(bug).getByRole("button", { name: /1 Sold/ })).toBeTruthy();
    expect(bug.textContent).toMatch(/2\s*Unsold/);
    expect(within(bug).getByRole("button", { name: /21 Left/ })).toBeTruthy();
  });

  it("lists the sold Cricketers with their buyer and price in the Sold drawer", () => {
    show({ people: [{ ...PEOPLE[0], squad: [BOUGHT] }, PEOPLE[1]] });
    fireEvent.click(screen.getByRole("button", { name: /Sold/ }));
    const drawer = screen.getByRole("dialog", { name: "Sold" });
    expect(within(drawer).getByText("Bought Bowler")).toBeTruthy();
    expect(within(drawer).getByText("CSK")).toBeTruthy();
    expect(within(drawer).getByText("₹4.5 crore")).toBeTruthy();
  });
});
