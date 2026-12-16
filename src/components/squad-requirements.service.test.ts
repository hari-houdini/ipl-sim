import { describe, expect, it } from "vitest";
import type { CricketerView } from "../server/protocol/protocol.schema";
import { squadRequirements } from "./squad-requirements.service";

/**
 * Builds a Cricketer.
 *
 * @param role - Their Role.
 * @param country - Where they are from.
 * @param capped - Whether they have played for India.
 * @returns A Cricketer.
 */
function cricketer(role: CricketerView["role"], country = "India", capped = true): CricketerView {
  return { id: "c", name: "Test", role, country, capped, basePriceLakh: 20, overall: 60 };
}

describe("Squad requirements", () => {
  it("lists every minimum, none met for an empty Squad", () => {
    const rows = squadRequirements([]);
    expect(rows.map((row) => [row.label, row.have, row.need, row.met])).toEqual([
      ["Batters", 0, 3, false],
      ["Wicketkeepers", 0, 2, false],
      ["All-rounders", 0, 2, false],
      ["Bowlers", 0, 4, false],
      ["Uncapped Indians", 0, 4, false],
      ["Overseas", 0, 4, false],
    ]);
  });

  it("marks a minimum as met once it is reached, and counts Overseas and Uncapped Indians separately from Roles", () => {
    const rows = squadRequirements([
      cricketer("Batter", "India", false),
      cricketer("Batter", "England"),
      cricketer("Batter"),
    ]);
    expect(rows.find((row) => row.label === "Batters")).toMatchObject({ have: 3, met: true });
    expect(rows.find((row) => row.label === "Uncapped Indians")).toMatchObject({
      have: 1,
      met: false,
    });
    expect(rows.find((row) => row.label === "Overseas")).toMatchObject({ have: 1, max: 6 });
  });
});
