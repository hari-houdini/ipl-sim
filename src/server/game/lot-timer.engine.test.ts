import { describe, expect, it } from "vitest";
import { ACCELERATED_COUNTDOWN_MS, COUNTDOWN_MS } from "../protocol/auction-rules.const";
import {
  ACCELERATED_PREVIEW_MS,
  ACCELERATED_RESET_MS,
  BID_RESET_MS,
  bidDelta,
  canBid,
  deadlineAfterBid,
  lotDeadline,
  lotEndedDelta,
  lotOpenedDelta,
  openAcceleratedLot,
  openLot,
  PREVIEW_MS,
  placeBid,
} from "./lot-timer.engine";

describe("Auction Lot timer", () => {
  it("opens with a three-second preview then a fifteen-second countdown", () => {
    expect([PREVIEW_MS, COUNTDOWN_MS]).toEqual([3000, 15000]);
    expect(lotDeadline(1000)).toBe(1000 + 18000);
  });

  it("resets the countdown to eight seconds on every bid, even from fifteen", () => {
    expect(BID_RESET_MS).toBe(8000);
    const opened = 0;
    const deadline = lotDeadline(opened);
    // First bid right as the countdown starts: 15 s drops to 8 s.
    const afterFirst = deadlineAfterBid(PREVIEW_MS);
    expect(afterFirst).toBe(PREVIEW_MS + 8000);
    expect(afterFirst).toBeLessThan(deadline);
    // A bid with 2 s left puts it back up to 8 s.
    expect(deadlineAfterBid(afterFirst - 2000)).toBe(afterFirst - 2000 + 8000);
  });

  it("refuses bids during the preview and after the deadline, accepts them in between", () => {
    const openedAt = 10_000;
    const deadline = lotDeadline(openedAt);
    expect(canBid({ openedAt, deadline }, openedAt + PREVIEW_MS - 1)).toBe(false);
    expect(canBid({ openedAt, deadline }, openedAt + PREVIEW_MS)).toBe(true);
    expect(canBid({ openedAt, deadline }, deadline - 1)).toBe(true);
    expect(canBid({ openedAt, deadline }, deadline)).toBe(false);
  });

  it("opens a Lot with no bids and the full preview-plus-countdown clock", () => {
    expect(openLot(3, 1000)).toEqual({
      lot: 3,
      openedAt: 1000,
      deadline: 19_000,
      leader: null,
      amount: 0,
    });
  });

  it("takes a higher bid after the preview and puts the clock back to eight seconds", () => {
    const lot = openLot(1, 0);
    const result = placeBid(lot, "A", 100, PREVIEW_MS);
    expect(result).toEqual({
      ok: true,
      lot: { ...lot, leader: "A", amount: 100, deadline: PREVIEW_MS + BID_RESET_MS },
    });
  });

  it("refuses a bid in the preview, after the deadline, or not above the top bid, and says why", () => {
    const lot = openLot(1, 0);
    expect(placeBid(lot, "A", 100, 10)).toEqual({ ok: false, reason: "closed" });
    expect(placeBid(lot, "A", 100, lot.deadline)).toEqual({ ok: false, reason: "closed" });
    const first = placeBid(lot, "A", 100, PREVIEW_MS);
    if (!first.ok) throw new Error("first bid should be accepted");
    expect(placeBid(first.lot, "B", 100, PREVIEW_MS + 1)).toEqual({ ok: false, reason: "too low" });
    expect(placeBid(first.lot, "B", 95, PREVIEW_MS + 1)).toEqual({ ok: false, reason: "too low" });
  });

  it("describes each step of a Lot as a delta body", () => {
    const lot = openLot(2, 0);
    expect(lotOpenedDelta(lot)).toEqual({
      type: "lotOpened",
      lot: 2,
      openedAt: 0,
      deadline: 18_000,
    });
    const bid = placeBid(lot, "A", 50, PREVIEW_MS);
    if (!bid.ok) throw new Error("bid should be accepted");
    expect(bidDelta(bid.lot)).toEqual({
      type: "bid",
      lot: 2,
      bidder: "A",
      amount: 50,
      deadline: PREVIEW_MS + BID_RESET_MS,
    });
    expect(lotEndedDelta(bid.lot, 0.25)).toEqual({
      type: "lotEnded",
      lot: 2,
      winner: "A",
      amount: 50,
      roll: 0.25,
    });
    expect(lotEndedDelta(lot, 0.5)).toMatchObject({ winner: null, amount: 0 });
  });
});

describe("the accelerated round", () => {
  it("has a short preview and a short countdown", () => {
    const lot = openAcceleratedLot(1, 0);
    expect(lot.deadline).toBe(ACCELERATED_PREVIEW_MS + ACCELERATED_COUNTDOWN_MS);
    expect(canBid(lot, ACCELERATED_PREVIEW_MS - 1)).toBe(false);
    expect(canBid(lot, ACCELERATED_PREVIEW_MS)).toBe(true);
  });

  it("resets to its own short time on every bid", () => {
    const placed = placeBid(openAcceleratedLot(1, 0), "a", 100, ACCELERATED_PREVIEW_MS);
    expect(placed.ok && placed.lot.deadline).toBe(ACCELERATED_PREVIEW_MS + ACCELERATED_RESET_MS);
  });
});
