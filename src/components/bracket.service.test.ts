import { describe, expect, it } from "vitest";
import type { EliminatorMatchView } from "../server/protocol/protocol.schema";
import { bracketOf, championOf } from "./bracket.service";

const SEEDS = ["MI", "RR", "RCB", "SRH"];

/**
 * Builds a match for tests: finished with the home side winning when a winner is given, live otherwise.
 *
 * @param number - Which match (1 to 4).
 * @param stage - Its stage.
 * @param home - The home Franchise.
 * @param away - The away Franchise.
 * @param winner - Who won, or null while it is live.
 * @returns The match.
 */
function match(
  number: EliminatorMatchView["number"],
  stage: EliminatorMatchView["stage"],
  home: string,
  away: string,
  winner: string | null,
): EliminatorMatchView {
  return {
    number,
    stage,
    home,
    away,
    events: [],
    result: winner ? { winner, margin: { kind: "runs", value: 10 } } : null,
    skipVotes: [],
  };
}

describe("the bracket before any match has started", () => {
  const bracket = bracketOf(SEEDS, []);

  it("lists the four matches in order, with the first two already known from the League table", () => {
    expect(bracket.slots.map((slot) => [slot.stage, slot.home, slot.away, slot.status])).toEqual([
      ["qualifier-1", "MI", "RR", "to-play"],
      ["eliminator", "RCB", "SRH", "to-play"],
      ["qualifier-2", null, null, "to-play"],
      ["final", null, null, "to-play"],
    ]);
  });

  it("has everyone alive and no champion", () => {
    expect(bracket.alive).toEqual(SEEDS);
    expect(bracket.champion).toBeNull();
  });
});

describe("the bracket as matches end", () => {
  it("marks the match under way as live", () => {
    const bracket = bracketOf(SEEDS, [match(1, "qualifier-1", "MI", "RR", null)]);
    expect(bracket.slots[0].status).toBe("live");
    expect(bracket.slots[1].status).toBe("to-play");
  });

  it("sends the winner of Qualifier 1 to the Final and its loser to Qualifier 2", () => {
    const bracket = bracketOf(SEEDS, [match(1, "qualifier-1", "MI", "RR", "MI")]);
    expect(bracket.slots[0]).toMatchObject({ status: "done", result: { winner: "MI" } });
    expect(bracket.slots[2]).toMatchObject({ home: "RR", away: null });
    expect(bracket.slots[3]).toMatchObject({ home: "MI", away: null });
  });

  it("knocks out the loser of the Eliminator", () => {
    const bracket = bracketOf(SEEDS, [
      match(1, "qualifier-1", "MI", "RR", "MI"),
      match(2, "eliminator", "RCB", "SRH", "SRH"),
    ]);
    expect(bracket.alive).toEqual(["MI", "RR", "SRH"]);
    expect(bracket.slots[2]).toMatchObject({ home: "RR", away: "SRH" });
  });

  it("names the champion and leaves only them alive once the Final is won", () => {
    const bracket = bracketOf(SEEDS, [
      match(1, "qualifier-1", "MI", "RR", "RR"),
      match(2, "eliminator", "RCB", "SRH", "RCB"),
      match(3, "qualifier-2", "MI", "RCB", "MI"),
      match(4, "final", "RR", "MI", "MI"),
    ]);
    expect(bracket.champion).toBe("MI");
    expect(bracket.alive).toEqual(["MI"]);
    expect(bracket.slots.map((slot) => slot.status)).toEqual(["done", "done", "done", "done"]);
  });

  it("gives the same picture for a bracket that was settled silently", () => {
    const silent = [
      match(1, "qualifier-1", "MI", "RR", "MI"),
      match(2, "eliminator", "RCB", "SRH", "RCB"),
      match(3, "qualifier-2", "RR", "RCB", "RR"),
      match(4, "final", "MI", "RR", "RR"),
    ];
    expect(bracketOf(SEEDS, silent).champion).toBe("RR");
  });
});

describe("naming the champion from the matches alone", () => {
  it("is the winner of the Final once it is over, and nobody before", () => {
    expect(championOf([])).toBeNull();
    expect(championOf([match(4, "final", "RR", "MI", null)])).toBeNull();
    expect(championOf([match(4, "final", "RR", "MI", "MI")])).toBe("MI");
  });
});
