import { describe, expect, it } from "vitest";
import type { Snapshot, StandingRow } from "../server/protocol/protocol.schema";
import { leagueOutcome } from "./league-end.service";

/**
 * Builds a table row; only the Franchise code matters to the outcome.
 *
 * @param code - The Franchise code.
 * @returns The row.
 */
function row(code: string): StandingRow {
  return { code, played: 14, won: 7, lost: 7, points: 14, nrr: 0, form: [] };
}

/**
 * Builds a Participant.
 *
 * @param name - Their name.
 * @param franchise - Their Franchise code.
 * @param isBot - Whether a Bot runs the Franchise.
 * @returns The Participant.
 */
function person(name: string, franchise: string, isBot = false): Snapshot["participants"][number] {
  return {
    id: name,
    name,
    franchise,
    locked: true,
    isAdmin: false,
    isBot,
    purseLakh: 0,
    squad: [],
    xiLocked: true,
  };
}

const TABLE = ["CSK", "MI", "RCB", "KKR", "DC", "SRH"].map(row);

describe("who qualified for the Eliminators", () => {
  it("takes the top four Franchises of the final table", () => {
    expect(leagueOutcome(TABLE, []).qualified).toEqual(["CSK", "MI", "RCB", "KKR"]);
  });

  it("names the humans who qualified and ignores Bots", () => {
    const outcome = leagueOutcome(TABLE, [
      person("Hari", "CSK"),
      person("Bot", "MI", true),
      person("Ann", "SRH"),
    ]);
    expect(outcome.humansQualified).toEqual(["Hari"]);
    expect(outcome.nobodyQualified).toBe(false);
  });

  it("says nobody qualified when every human finished outside the top four", () => {
    const outcome = leagueOutcome(TABLE, [person("Ann", "SRH"), person("Bo", "DC")]);
    expect(outcome.humansQualified).toEqual([]);
    expect(outcome.nobodyQualified).toBe(true);
  });
});
