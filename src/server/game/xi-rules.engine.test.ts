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
/** Two members of that XI who wear the armbands. */
const BANDS = { captain: "t1", viceCaptain: "b1" };

describe("which Playing XIs are legal", () => {
  it("accepts a legal XI with an Impact Player from the bench", () => {
    expect(checkXi(SQUAD, { xi: XI, impactPlayer: "b6", ...BANDS }, bowlingOf)).toBeNull();
  });

  it("refuses someone who is not in the Squad, or the same Cricketer twice", () => {
    expect(
      checkXi(
        SQUAD,
        { xi: [...XI.slice(0, 10), "ghost"], impactPlayer: "b6", ...BANDS },
        bowlingOf,
      ),
    ).toBe("xi_not_in_squad");
    expect(
      checkXi(SQUAD, { xi: [...XI.slice(0, 10), "t1"], impactPlayer: "b6", ...BANDS }, bowlingOf),
    ).toBe("xi_duplicate");
  });

  it("refuses an Impact Player who is in the XI or not in the Squad", () => {
    expect(checkXi(SQUAD, { xi: XI, impactPlayer: "t1", ...BANDS }, bowlingOf)).toBe(
      "impact_invalid",
    );
    expect(checkXi(SQUAD, { xi: XI, impactPlayer: "ghost", ...BANDS }, bowlingOf)).toBe(
      "impact_invalid",
    );
  });

  it("refuses more than four Overseas Cricketers", () => {
    const squad = [...SQUAD, ...["o3", "o4", "o5"].map((id) => cricketer(id, "Batter", "England"))];
    const xi = ["o1", "o2", "o3", "o4", "o5", "b1", "b2", "b3", "b4", "b5", "k1"];
    expect(checkXi(squad, { xi: xi, impactPlayer: "b6", ...BANDS }, bowlingOf)).toBe("xi_overseas");
  });

  it("counts the Impact Player towards the four Overseas", () => {
    const squad = [...SQUAD, ...["o3", "o4", "o5"].map((id) => cricketer(id, "Batter", "England"))];
    const xi = ["o1", "o2", "o3", "o4", "t1", "b1", "b2", "b3", "b4", "b5", "k1"];
    expect(checkXi(squad, { xi, impactPlayer: "o5", ...BANDS }, bowlingOf)).toBe("xi_overseas");
    expect(checkXi(squad, { xi, impactPlayer: "b6", ...BANDS }, bowlingOf)).toBeNull();
  });

  it("refuses a captain or vice captain outside the XI, or one Cricketer wearing both", () => {
    const legal = { xi: XI, impactPlayer: "b6", ...BANDS };
    expect(checkXi(SQUAD, { ...legal, captain: "b6" }, bowlingOf)).toBe("captain_invalid");
    expect(checkXi(SQUAD, { ...legal, viceCaptain: "ghost" }, bowlingOf)).toBe("captain_invalid");
    expect(checkXi(SQUAD, { ...legal, viceCaptain: "t1" }, bowlingOf)).toBe("captain_invalid");
  });

  it("refuses fewer than five bowling options", () => {
    const xi = ["t1", "t2", "t3", "k1", "k2", "o1", "o2", "b1", "b2", "b3", "b4"];
    expect(checkXi(SQUAD, { xi: xi, impactPlayer: "b6", ...BANDS }, bowlingOf)).toBe(
      "xi_bowling_options",
    );
  });

  it("refuses an Impact Player who could never swap in without breaking a rule", () => {
    // Six Wicketkeepers cannot be replaced, and the other five are the only bowling options.
    const squad = [
      ...["k1", "k2", "k3", "k4", "k5", "k6"].map((id) => cricketer(id, "Wicketkeeper")),
      ...["b1", "b2", "b3", "b4", "b5"].map((id) => cricketer(id, "Bowler")),
      cricketer("t1", "Batter"),
      cricketer("b6", "Bowler"),
    ];
    const xi = ["k1", "k2", "k3", "k4", "k5", "k6", "b1", "b2", "b3", "b4", "b5"];
    const picks = { xi, captain: "k1", viceCaptain: "b1" };
    expect(checkXi(squad, { ...picks, impactPlayer: "t1" }, bowlingOf)).toBe("impact_swap");
    // An Impact Player who bowls can take a Bowler's place.
    expect(checkXi(squad, { ...picks, impactPlayer: "b6" }, bowlingOf)).toBeNull();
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
    expect(checkXi(SQUAD, pick, bowlingOf)).toBeNull();
    expect(pick.xi.slice(0, 3).every((id) => id.startsWith("t"))).toBe(true);
  });

  it("gives the armbands to the two strongest of the XI", () => {
    const pick = autoPickXi(SQUAD, (id) => ({
      batting: id === "t3" ? 95 : id === "t2" ? 90 : 30,
      bowling: bowlingOf(id),
    }));
    expect([pick?.captain, pick?.viceCaptain]).toEqual(["t3", "t2"]);
  });

  it("keeps the Impact Player Indian when the XI already has four Overseas", () => {
    const squad = [
      ...SQUAD,
      ...["o3", "o4", "o5", "o6"].map((id) => cricketer(id, "Batter", "England")),
    ];
    const pick = autoPickXi(squad, (id) => ({
      batting: id.startsWith("o") ? 99 : 30,
      bowling: bowlingOf(id),
    }));
    const twelve = [...(pick?.xi ?? []), pick?.impactPlayer ?? ""];
    expect(twelve.filter((id) => id.startsWith("o"))).toHaveLength(4);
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
