import { describe, expect, it } from "vitest";
import {
  BID_RESET_MS,
  COUNTDOWN_MS,
  canBid,
  deadlineAfterBid,
  lotDeadline,
  msUntil,
  PREVIEW_MS,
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

  it("never reports a negative wait", () => {
    expect(msUntil(5000, 1000)).toBe(4000);
    expect(msUntil(5000, 9000)).toBe(0);
  });
});
