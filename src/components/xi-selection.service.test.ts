import { describe, expect, it } from "vitest";
import type { CricketerView } from "../server/protocol/protocol.schema";
import { bowlingHint, moveItem, toggleCricketer, xiProblem } from "./xi-selection.service";

/**
 * Builds a Cricketer.
 *
 * @param id - Their id.
 * @param country - Where they are from.
 * @param role - Their Role.
 * @returns The Cricketer.
 */
function cricketer(
  id: string,
  country = "India",
  role: CricketerView["role"] = "Batter",
): CricketerView {
  return { id, name: `Name ${id}`, role, country, capped: true, basePriceLakh: 20, overall: 60 };
}

/** Fifteen Cricketers: c1 to c11 Indian, c12 to c15 Overseas. */
const SQUAD = Array.from({ length: 15 }, (_, index) =>
  cricketer(`c${index + 1}`, index < 11 ? "India" : "England"),
);
/**
 * Picks the ids of a slice of the test Squad.
 *
 * @param from - First position.
 * @param to - Position to stop before.
 * @returns The ids.
 */
const ids = (from: number, to: number) => SQUAD.slice(from, to).map((cricketer) => cricketer.id);

describe("choosing a Playing XI on screen", () => {
  it("adds and removes a Cricketer, keeping the order they were chosen in, and stops at eleven", () => {
    expect(toggleCricketer(["c1", "c2"], "c3")).toEqual(["c1", "c2", "c3"]);
    expect(toggleCricketer(["c1", "c2", "c3"], "c2")).toEqual(["c1", "c3"]);
    expect(toggleCricketer(ids(0, 11), "c12")).toEqual(ids(0, 11));
  });

  it("moves a Cricketer up or down the batting order, and not past either end", () => {
    expect(moveItem(["a", "b", "c"], 1, -1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], 1, 1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b", "c"], 0, -1)).toEqual(["a", "b", "c"]);
    expect(moveItem(["a", "b", "c"], 2, 1)).toEqual(["a", "b", "c"]);
  });

  it("names the first thing stopping a Lock, using only what everyone can see", () => {
    expect(xiProblem(SQUAD, ids(0, 9), null)).toBe(
      "Choose 2 more Cricketers for the XI (9 of 11).",
    );
    expect(xiProblem(SQUAD, ids(0, 10), null)).toBe(
      "Choose 1 more Cricketer for the XI (10 of 11).",
    );
    expect(xiProblem(SQUAD, ids(0, 11), null)).toBe(
      "Choose an Impact Player from the four on the bench.",
    );
    expect(xiProblem(SQUAD, ids(0, 11), "c1")).toBe(
      "Choose an Impact Player from the four on the bench.",
    );
    expect(xiProblem(SQUAD, ids(0, 11), "c12")).toBeNull();
  });

  it("refuses a fifth Overseas Cricketer", () => {
    const squad = [...SQUAD, cricketer("c16", "England")];
    expect(xiProblem(squad, [...ids(0, 6), ...ids(11, 15), "c16"], "c7")).toBe(
      "Your XI has 5 Overseas Cricketers, but at most 4 may play.",
    );
  });

  it("counts Bowlers and All-rounders as the usual bowling options", () => {
    const squad = [
      cricketer("a", "India", "Bowler"),
      cricketer("b", "India", "All-rounder"),
      cricketer("c"),
    ];
    expect(bowlingHint(squad, ["a", "b", "c"])).toBe(
      "2 of your XI are Bowlers or All-rounders. You need at least 5 bowling options; the game checks this when you Lock.",
    );
  });
});
