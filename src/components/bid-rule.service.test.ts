import { describe, expect, it } from "vitest";
import { type BidSituation, bidBlockReason } from "./bid-rule.service";

/** A situation where the viewer may bid; each test changes one thing. */
const OPEN: BidSituation = {
  previewing: false,
  closed: false,
  leading: false,
  nextBidLakh: 200,
  purseLakh: 10_000,
  squadSize: 0,
};

describe("why the Bid button says wait", () => {
  it("is silent when the viewer may bid", () => {
    expect(bidBlockReason(OPEN)).toBeNull();
  });

  it("names each reason", () => {
    expect(bidBlockReason({ ...OPEN, previewing: true })).toMatch(/preview/);
    expect(bidBlockReason({ ...OPEN, closed: true })).toMatch(/next Lot/);
    expect(bidBlockReason({ ...OPEN, leading: true })).toMatch(/top bid/);
    expect(bidBlockReason({ ...OPEN, nextBidLakh: 20_000 })).toMatch(/enough Purse/);
    expect(bidBlockReason({ ...OPEN, squadSize: 15 })).toMatch(/Squad is full/);
  });

  it("puts a full Squad before the Purse, as the server does", () => {
    expect(bidBlockReason({ ...OPEN, squadSize: 15, nextBidLakh: 20_000 })).toMatch(
      /Squad is full/,
    );
  });
});
