import { describe, expect, it } from "vitest";
import { MAX_REVEAL_GAP_MS, MIN_REVEAL_GAP_MS } from "./league-schedule.const";
import { revealedCount, revealTimes } from "./tournament-clock.engine";

describe("the tournament clock", () => {
  const times = revealTimes(70, "ABC234");

  it("reveals each match two to three seconds after the last, starting after the first gap", () => {
    expect(times).toHaveLength(70);
    times.forEach((time, index) => {
      const gap = time - (times[index - 1] ?? 0);
      expect(gap).toBeGreaterThanOrEqual(MIN_REVEAL_GAP_MS);
      expect(gap).toBeLessThanOrEqual(MAX_REVEAL_GAP_MS);
    });
  });

  it("is the same for everyone in a Lobby and different between Lobbies", () => {
    expect(revealTimes(70, "ABC234")).toEqual(times);
    expect(revealTimes(70, "XYZ789")).not.toEqual(times);
  });

  it("counts how many matches are out after some time has passed", () => {
    expect(revealedCount(times, 0)).toBe(0);
    expect(revealedCount(times, times[0] - 1)).toBe(0);
    expect(revealedCount(times, times[0])).toBe(1);
    expect(revealedCount(times, times[9])).toBe(10);
    expect(revealedCount(times, 10 * 60_000)).toBe(70);
  });
});
