import { describe, expect, it } from "vitest";
import { nextRandom, seedFromText } from "./seeded-random.engine";

/**
 * Draws `count` numbers in a row from a starting state.
 *
 * @param state - The state to start from.
 * @param count - How many numbers to draw.
 * @returns The numbers drawn and the state left over.
 */
function draw(state: number, count: number) {
  const values: number[] = [];
  for (let i = 0; i < count; i++) {
    const r = nextRandom(state);
    values.push(r.value);
    state = r.state;
  }
  return { values, state };
}

describe("seeded random numbers", () => {
  it("gives the same numbers for the same seed", () => {
    expect(draw(42, 5).values).toEqual(draw(42, 5).values);
  });

  it("gives different numbers for different seeds", () => {
    expect(draw(1, 5).values).not.toEqual(draw(2, 5).values);
  });

  it("keeps every number in [0, 1)", () => {
    for (const v of draw(7, 200).values) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("carries on exactly where it left off when the saved state is reloaded", () => {
    const straight = draw(99, 10).values;
    const first = draw(99, 4);
    const resumed = draw(first.state, 6);
    expect([...first.values, ...resumed.values]).toEqual(straight);
  });
});

describe("seeding from a Lobby code", () => {
  it("turns the same text into the same seed and different text into different seeds", () => {
    expect(seedFromText("ABC123")).toBe(seedFromText("ABC123"));
    expect(seedFromText("ABC123")).not.toBe(seedFromText("ABC124"));
  });

  it("gives a whole 32-bit number", () => {
    const seed = seedFromText("QWERTY");
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThan(2 ** 32);
  });
});
