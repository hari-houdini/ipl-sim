import { describe, expect, it } from "vitest";
import { BOWLING_OPTION_MIN } from "../match/match.const";
import type { CricketerView } from "../protocol/protocol.schema";
import { autoPickXi, checkXi } from "./xi-rules.engine";

/** How good a bowling option the test Cricketers are when they are one. */
const GOOD_BOWLING = BOWLING_OPTION_MIN + 20;

/**
 * Builds a Cricketer.
 *
 * @param id - Their id.
 * @param role - Their Role.
 * @param country - Where they are from.
 * @returns The Cricketer.
 */
function cricketer(id: string, role: CricketerView["role"], country = "India"): CricketerView {
  return { id, name: id, role, country, capped: true, basePriceLakh: 20, overall: 60 };
}

/** A legal Squad of fifteen: six Bowlers, three Batters, two Wicketkeepers, two All-rounders and two Overseas Batters. */
const SQUAD: CricketerView[] = [
  ...["b1", "b2", "b3", "b4", "b5", "b6"].map((id) => cricketer(id, "Bowler")),
  ...["t1", "t2", "t3"].map((id) => cricketer(id, "Batter")),
  ...["k1", "k2"].map((id) => cricketer(id, "Wicketkeeper")),
  ...["a1", "a2"].map((id) => cricketer(id, "All-rounder")),
  ...["o1", "o2"].map((id) => cricketer(id, "Batter", "England")),
];

/**
 * The bowling rating of a test Cricketer: Bowlers and All-rounders are bowling options, others are not.
 *
 * @param id - The Cricketer's id.
 * @returns Their bowling rating.
 */
function bowlingOf(id: string): number {
  return /^(b|a|ob)/.test(id) ? GOOD_BOWLING : 0;
}

/** A legal XI: five Bowlers, two Batters, one Wicketkeeper, one All-rounder and the rest from the Squad. */
const XI = ["t1", "t2", "k1", "b1", "b2", "b3", "b4", "b5", "a1", "o1", "t3"];

describe("which Playing XIs are legal", () => {
  it("accepts a legal XI with an Impact Player from the bench", () => {
    expect(checkXi(SQUAD, XI, "b6", bowlingOf)).toBeNull();
  });

  it("refuses someone who is not in the Squad, or the same Cricketer twice", () => {
    expect(checkXi(SQUAD, [...XI.slice(0, 10), "ghost"], "b6", bowlingOf)).toBe("xi_not_in_squad");
    expect(checkXi(SQUAD, [...XI.slice(0, 10), "t1"], "b6", bowlingOf)).toBe("xi_duplicate");
  });

  it("refuses an Impact Player who is in the XI or not in the Squad", () => {
    expect(checkXi(SQUAD, XI, "t1", bowlingOf)).toBe("impact_invalid");
    expect(checkXi(SQUAD, XI, "ghost", bowlingOf)).toBe("impact_invalid");
  });

  it("refuses more than four Overseas Cricketers", () => {
    const squad = [...SQUAD, ...["o3", "o4", "o5"].map((id) => cricketer(id, "Batter", "England"))];
    const xi = ["o1", "o2", "o3", "o4", "o5", "b1", "b2", "b3", "b4", "b5", "k1"];
    expect(checkXi(squad, xi, "b6", bowlingOf)).toBe("xi_overseas");
  });

  it("refuses fewer than five bowling options", () => {
    const xi = ["t1", "t2", "t3", "k1", "k2", "o1", "o2", "b1", "b2", "b3", "b4"];
    expect(checkXi(SQUAD, xi, "b6", bowlingOf)).toBe("xi_bowling_options");
  });

  it("refuses an Impact Player who could never swap in without breaking a rule", () => {
    // Four Overseas Bowlers and one Indian Bowler are the only bowling options, and the XI already has four Overseas.
    const squad = [
      cricketer("k1", "Wicketkeeper"),
      ...["ob1", "ob2", "ob3", "ob4"].map((id) => cricketer(id, "Bowler", "England")),
      cricketer("b1", "Bowler"),
      ...["t1", "t2", "t3", "t4", "t5"].map((id) => cricketer(id, "Batter")),
      cricketer("oi", "Batter", "England"),
    ];
    const xi = ["k1", "ob1", "ob2", "ob3", "ob4", "b1", "t1", "t2", "t3", "t4", "t5"];
    expect(checkXi(squad, xi, "oi", bowlingOf)).toBe("impact_swap");
    // An Indian Impact Player can take a Batter's place.
    expect(checkXi([...squad, cricketer("t6", "Batter")], xi, "t6", bowlingOf)).toBeNull();
  });
});

describe("the automatic Playing XI", () => {
  it("is legal, in batting order, with an Impact Player from the bench", () => {
    const ratings = (id: string) => ({
      batting: id.startsWith("t") ? 80 : 30,
      bowling: bowlingOf(id),
    });
    const pick = autoPickXi(SQUAD, ratings);
    expect(pick).not.toBeNull();
    if (!pick) return;
    expect(pick.xi).toHaveLength(11);
    expect(checkXi(SQUAD, pick.xi, pick.impactPlayer ?? "", bowlingOf)).toBeNull();
    expect(pick.xi.slice(0, 3).every((id) => id.startsWith("t"))).toBe(true);
  });

  it("keeps to four Overseas even when the best Cricketers are all Overseas", () => {
    const squad = [...SQUAD, ...["o3", "o4", "o5"].map((id) => cricketer(id, "Batter", "England"))];
    const ratings = (id: string) => ({
      batting: id.startsWith("o") ? 99 : 30,
      bowling: bowlingOf(id),
    });
    const pick = autoPickXi(squad, ratings);
    const overseas = pick?.xi.filter((id) => id.startsWith("o")).length ?? 0;
    expect(overseas).toBeLessThanOrEqual(4);
  });

  it("gives nothing for a Squad too small to field eleven", () => {
    const mostlyOverseas = Array.from({ length: 12 }, (_, index) =>
      cricketer(`x${index}`, "Batter", index < 4 ? "India" : "England"),
    );
    expect(autoPickXi(mostlyOverseas, () => ({ batting: 1, bowling: GOOD_BOWLING }))).toBeNull();
    expect(autoPickXi(SQUAD.slice(0, 10), () => ({ batting: 1, bowling: 1 }))).toBeNull();
  });
});
