// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COUNTDOWN_MS } from "../server/protocol/auction-rules.const";
import type { LotResult, ParticipantView, SquadEntry } from "../server/protocol/protocol.schema";
import {
  clockFractions,
  outReasonOf,
  purseFractionOf,
  RESULT_HOLD_MS,
  soldEntries,
  stageModeOf,
  useClockAnchor,
  useHeldResult,
} from "./auction-stage.service";

/** A Cricketer for the tests. */
const CRICKETER = {
  id: "c-1",
  name: "Fixture One",
  role: "Batter",
  country: "India",
  capped: true,
  basePriceLakh: 200,
  overall: 90,
} as const;

/**
 * Builds a Squad of the given size.
 *
 * @param size - How many Cricketers.
 * @param priceLakh - What each cost.
 * @returns The entries.
 */
function squadOf(size: number, priceLakh = 100): SquadEntry[] {
  return Array.from({ length: size }, (_, place) => ({
    cricketer: { ...CRICKETER, id: `c-${place}`, name: `Fixture ${place}` },
    priceLakh,
    autoFilled: false,
  }));
}

/**
 * Builds a Participant.
 *
 * @param overrides - What to change.
 * @returns The Participant.
 */
function person(overrides: Partial<ParticipantView> = {}): ParticipantView {
  return {
    id: "p1",
    name: "Hari",
    franchise: "MI",
    locked: true,
    isAdmin: false,
    isBot: false,
    purseLakh: 5000,
    squad: [],
    xiLocked: false,
    ...overrides,
  };
}

/** A sold result. */
const SOLD: LotResult = {
  lot: 1,
  cricketerName: "Fixture One",
  cricketer: CRICKETER,
  winnerId: "p1",
  amountLakh: 700,
};

describe("who is out of the Auction", () => {
  it("is out with a full Squad", () => {
    expect(outReasonOf(person({ squad: squadOf(15) }))).toBe("Squad full");
  });

  it("is out when the Purse is below the cheapest Base Price", () => {
    expect(outReasonOf(person({ purseLakh: 10 }))).toBe("Purse empty");
  });

  it("is still in otherwise, even with a small Purse that can pay the cheapest Base Price", () => {
    expect(outReasonOf(person({ purseLakh: 20 }))).toBeNull();
  });

  it("says the Squad is full when both are true", () => {
    expect(outReasonOf(person({ squad: squadOf(15), purseLakh: 0 }))).toBe("Squad full");
  });
});

describe("the Purse meter", () => {
  it("is the share of the starting Purse left, never below 0 or above 1", () => {
    expect(purseFractionOf(10_000)).toBe(1);
    expect(purseFractionOf(5000)).toBe(0.5);
    expect(purseFractionOf(-5)).toBe(0);
    expect(purseFractionOf(99_999)).toBe(1);
  });
});

describe("the draining bar", () => {
  it("starts as full as the time left is of a whole Lot clock", () => {
    expect(clockFractions(COUNTDOWN_MS)).toEqual({ remainMs: COUNTDOWN_MS, frac: 1 });
    expect(clockFractions(COUNTDOWN_MS / 2).frac).toBe(0.5);
  });

  it("never goes past full or below empty", () => {
    expect(clockFractions(COUNTDOWN_MS * 2).frac).toBe(1);
    expect(clockFractions(-40)).toEqual({ remainMs: 0, frac: 0 });
  });
});

describe("the sold list", () => {
  it("lists every bought Cricketer with the buyer's Franchise, dearest first, leaving out auto-fills", () => {
    const buyer = person({
      squad: [...squadOf(1, 300), { ...squadOf(1, 900)[0], autoFilled: true }],
    });
    const other = person({ id: "p2", name: "Ann", franchise: "CSK", squad: squadOf(1, 700) });
    const entries = soldEntries([buyer, other]);
    expect(entries.map((entry) => [entry.buyerCode, entry.priceLakh])).toEqual([
      ["CSK", 700],
      ["MI", 300],
    ]);
  });

  it("skips Participants who have no Franchise yet", () => {
    expect(soldEntries([person({ franchise: null, squad: squadOf(1) })])).toEqual([]);
  });
});

describe("what the stage is showing", () => {
  it("is live while a Lot is on the block with no held result", () => {
    expect(stageModeOf({ hasLot: true, finished: false, held: null })).toBe("live");
  });

  it("shows a held sale as sold and a held no-sale as unsold, even if the next Lot is already open", () => {
    expect(stageModeOf({ hasLot: true, finished: false, held: SOLD })).toBe("sold");
    expect(
      stageModeOf({
        hasLot: true,
        finished: false,
        held: { ...SOLD, winnerId: null, amountLakh: null },
      }),
    ).toBe("unsold");
  });

  it("is done once the Auction has finished and nothing is held", () => {
    expect(stageModeOf({ hasLot: false, finished: true, held: null })).toBe("done");
  });

  it("is waiting between Lots when there is no Lot yet", () => {
    expect(stageModeOf({ hasLot: false, finished: false, held: null })).toBe("waiting");
  });
});

describe("holding the last result on the stage", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("shows nothing for a result that was already there when the screen opened", () => {
    const { result } = renderHook(() => useHeldResult(SOLD));
    expect(result.current).toBeNull();
  });

  it("holds a new result for a moment and then lets it go", () => {
    const { result, rerender } = renderHook(({ last }) => useHeldResult(last), {
      initialProps: { last: null as LotResult | null },
    });
    rerender({ last: SOLD });
    expect(result.current).toEqual(SOLD);
    act(() => vi.advanceTimersByTime(RESULT_HOLD_MS));
    expect(result.current).toBeNull();
  });

  it("still lets go on time when a fresh copy of the same result arrives", () => {
    const { result, rerender } = renderHook(({ last }) => useHeldResult(last), {
      initialProps: { last: null as LotResult | null },
    });
    rerender({ last: SOLD });
    act(() => vi.advanceTimersByTime(RESULT_HOLD_MS - 100));
    rerender({ last: { ...SOLD } });
    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toBeNull();
  });

  it("holds the next result afresh and does not clear it early", () => {
    const next: LotResult = { ...SOLD, lot: 2 };
    const { result, rerender } = renderHook(({ last }) => useHeldResult(last), {
      initialProps: { last: null as LotResult | null },
    });
    rerender({ last: SOLD });
    act(() => vi.advanceTimersByTime(RESULT_HOLD_MS - 100));
    rerender({ last: next });
    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toEqual(next);
  });
});

describe("the clock anchor", () => {
  it("keeps its starting numbers until the key changes, while the fill right now keeps moving", () => {
    const { result, rerender } = renderHook(
      ({ key, remaining }) => useClockAnchor(key, remaining),
      { initialProps: { key: "a", remaining: 15_000 } },
    );
    expect(result.current.frac).toBe(1);
    rerender({ key: "a", remaining: 7500 });
    expect(result.current.frac).toBe(1);
    expect(result.current.nowFrac).toBe(0.5);
    rerender({ key: "b", remaining: 7500 });
    expect(result.current.frac).toBe(0.5);
    expect(result.current.remainMs).toBe(7500);
  });
});
