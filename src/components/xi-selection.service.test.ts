import { describe, expect, it } from "vitest";
import { squadEntry } from "./squad.harness";
import {
  addRefusal,
  EMPTY_DRAFT,
  impactRefusal,
  moveTo,
  tidy,
  toggleCricketer,
  wearArmband,
  xiProblem,
} from "./xi-selection.service";

/** A made-up Indian and Overseas Cricketer. */
const indian = squadEntry("home").cricketer;
const overseas = squadEntry("away", { country: "England" }).cricketer;
/** A second Overseas Cricketer, to stand as Impact Player. */
const visitor = squadEntry("visitor", { country: "England" }).cricketer;

/** Fifteen Cricketers: c1 to c11 Indian, c12 to c15 Overseas. */
const SQUAD = Array.from({ length: 15 }, (_, index) => ({
  ...indian,
  id: `c${index + 1}`,
  country: index < 11 ? "India" : "England",
}));
/** The first eleven ids. */
const ELEVEN = SQUAD.slice(0, 11).map((cricketer) => cricketer.id);
/** A finished set of picks. */
const DONE = { xi: ELEVEN, impactPlayer: "c12", captain: "c1", viceCaptain: "c2" };

describe("changing the picks", () => {
  it("adds and removes a Cricketer, keeping the order chosen, and stops at eleven", () => {
    expect(toggleCricketer(["c1", "c2"], "c3")).toEqual(["c1", "c2", "c3"]);
    expect(toggleCricketer(["c1", "c2", "c3"], "c2")).toEqual(["c1", "c3"]);
    expect(toggleCricketer(ELEVEN, "c12")).toEqual(ELEVEN);
  });

  it("moves a Cricketer to a batting place, and not past either end", () => {
    expect(moveTo(["a", "b", "c"], "c", 0)).toEqual(["c", "a", "b"]);
    expect(moveTo(["a", "b", "c"], "a", -1)).toEqual(["a", "b", "c"]);
    expect(moveTo(["a", "b", "c"], "a", 3)).toEqual(["a", "b", "c"]);
  });

  it("takes armbands from anyone who leaves the XI, and the Impact Player out of it", () => {
    expect(tidy({ ...DONE, xi: ELEVEN.slice(1) }).captain).toBeNull();
    expect(tidy({ ...DONE, impactPlayer: "c3" }).impactPlayer).toBeNull();
    expect(tidy(DONE)).toEqual(DONE);
  });

  it("gives an armband, takes it back, and swaps the two", () => {
    expect(wearArmband(EMPTY_DRAFT, "c1", "captain").captain).toBe("c1");
    expect(wearArmband(DONE, "c1", "captain").captain).toBeNull();
    expect(wearArmband(DONE, "c2", "captain")).toMatchObject({
      captain: "c2",
      viceCaptain: "c1",
    });
    expect(wearArmband(DONE, "c1", "viceCaptain")).toMatchObject({
      captain: "c2",
      viceCaptain: "c1",
    });
  });
});

describe("why a Cricketer cannot be chosen", () => {
  it("allows an ordinary add and names each thing that blocks one", () => {
    expect(addRefusal([], indian, null, null)).toBeNull();
    expect(addRefusal([], indian, null, "Unlock first")).toBe("Unlock first");
    expect(addRefusal(Array(11).fill(indian), indian, null, null)).toMatch(/full/);
    expect(addRefusal(Array(4).fill(overseas), overseas, null, null)).toMatch(/Overseas/);
    expect(addRefusal(Array(4).fill(overseas), indian, null, null)).toBeNull();
  });

  it("counts the Impact Player towards the Overseas limit", () => {
    const three = Array(3).fill(overseas);
    expect(addRefusal(three, overseas, visitor, null)).toMatch(/Overseas/);
    expect(addRefusal(three, visitor, visitor, null)).toBeNull();
    expect(impactRefusal(three, visitor, null)).toBeNull();
    expect(impactRefusal(Array(4).fill(overseas), visitor, null)).toMatch(/Overseas/);
    expect(impactRefusal([], indian, "Unlock first")).toBe("Unlock first");
  });
});

describe("what stops a Lock", () => {
  it("names the first thing missing, using only what everyone can see", () => {
    expect(xiProblem(SQUAD, { ...DONE, xi: ELEVEN.slice(0, 9) })).toBe(
      "Choose 2 more Cricketers for the XI (9 of 11).",
    );
    expect(xiProblem(SQUAD, { ...DONE, xi: ELEVEN.slice(0, 10) })).toBe(
      "Choose 1 more Cricketer for the XI (10 of 11).",
    );
    expect(xiProblem(SQUAD, { ...DONE, impactPlayer: null })).toBe(
      "Choose an Impact Player from the bench.",
    );
    expect(xiProblem(SQUAD, { ...DONE, captain: null })).toBe("Choose a captain.");
    expect(xiProblem(SQUAD, { ...DONE, viceCaptain: null })).toBe("Choose a vice captain.");
    expect(xiProblem(SQUAD, DONE)).toBeNull();
  });

  it("refuses a fifth Overseas Cricketer among the twelve", () => {
    const xi = [...ELEVEN.slice(0, 7), "c12", "c13", "c14", "c15"];
    const squad = [...SQUAD, { ...indian, id: "c16", country: "England" }];
    expect(xiProblem(squad, { ...DONE, xi, impactPlayer: "c16" })).toBe(
      "Your XI and Impact Player have 5 Overseas Cricketers, but at most 4 are allowed.",
    );
  });
});
