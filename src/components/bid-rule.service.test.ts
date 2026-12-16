import { describe, expect, it } from "vitest";
import type { CricketerView } from "../server/protocol/protocol.schema";
import { type BidSituation, bidBlockReason } from "./bid-rule.service";

/**
 * Builds a Cricketer.
 *
 * @param role - Their Role.
 * @param country - Where they are from.
 * @returns A Cricketer.
 */
function cricketer(role: CricketerView["role"] = "Batter", country = "India"): CricketerView {
  return { id: "c", name: "Test", role, country, capped: true, basePriceLakh: 200, overall: 70 };
}

/** A situation where the viewer may bid; each test changes one thing. */
const OPEN: BidSituation = {
  previewing: false,
  closed: false,
  leading: false,
  nextBidLakh: 200,
  purseLakh: 10_000,
  squad: [],
  cricketer: cricketer(),
};

describe("why the Bid button says wait", () => {
  it("is silent when the viewer may bid", () => {
    expect(bidBlockReason(OPEN)).toBeNull();
  });

  it("names each reason about the Lot", () => {
    expect(bidBlockReason({ ...OPEN, previewing: true })).toMatch(/preview/);
    expect(bidBlockReason({ ...OPEN, closed: true })).toMatch(/next Lot/);
    expect(bidBlockReason({ ...OPEN, leading: true })).toMatch(/top bid/);
  });

  it("explains exactly which Squad rule blocks the bid, with the numbers", () => {
    expect(bidBlockReason({ ...OPEN, nextBidLakh: 20_000 })).toBe(
      "You do not have enough Purse for that bid.",
    );
    expect(
      bidBlockReason({ ...OPEN, squad: Array.from({ length: 15 }, () => cricketer("Bowler")) }),
    ).toBe("Your Squad is full (15 of 15).");
    expect(
      bidBlockReason({ ...OPEN, squad: Array.from({ length: 7 }, () => cricketer("Batter")) }),
    ).toBe("You already have 7 Batters, the most a Squad may hold.");
    expect(
      bidBlockReason({
        ...OPEN,
        squad: Array.from({ length: 6 }, () => cricketer("Bowler", "England")),
        cricketer: cricketer("Batter", "Australia"),
      }),
    ).toBe("You already have 6 Overseas Cricketers, the most a Squad may hold.");
    expect(bidBlockReason({ ...OPEN, purseLakh: 1000, nextBidLakh: 900 })).toMatch(
      /^That bid would leave ₹1 crore, too little to still reach the Squad minimums \(10 more Cricketers at ₹20 lakh or more each\)\.$/,
    );
  });

  it("explains when too few places are left for the minimums", () => {
    const squad = [
      ...Array.from({ length: 2 }, () => cricketer("Batter", "England")),
      ...Array.from({ length: 4 }, () => cricketer("Batter")),
      ...Array.from({ length: 5 }, () => cricketer("Bowler")),
    ];
    expect(bidBlockReason({ ...OPEN, squad })).toMatch(
      /places for the \d+ Cricketers you still need/,
    );
  });

  it("puts the Squad rules before the state of the Lot, as the server does", () => {
    expect(
      bidBlockReason({
        ...OPEN,
        previewing: true,
        squad: Array.from({ length: 15 }, () => cricketer()),
      }),
    ).toMatch(/Squad is full/);
  });
});
