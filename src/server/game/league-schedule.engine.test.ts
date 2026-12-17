import { describe, expect, it } from "vitest";
import { FRANCHISE_CODES } from "../protocol/franchise.const";
import { LEAGUE_MATCHES, LEAGUE_MATCHES_PER_FRANCHISE } from "./league-schedule.const";
import { leagueSchedule } from "./league-schedule.engine";

describe("the league schedule", () => {
  const fixtures = leagueSchedule(FRANCHISE_CODES, "ABC234");

  it("has seventy matches and fourteen for every Franchise", () => {
    expect(fixtures).toHaveLength(LEAGUE_MATCHES);
    for (const code of FRANCHISE_CODES) {
      const played = fixtures.filter((fixture) => fixture.home === code || fixture.away === code);
      expect(played).toHaveLength(LEAGUE_MATCHES_PER_FRANCHISE);
    }
  });

  it("balances home and away: seven of each for every Franchise", () => {
    for (const code of FRANCHISE_CODES) {
      expect(fixtures.filter((fixture) => fixture.home === code)).toHaveLength(7);
      expect(fixtures.filter((fixture) => fixture.away === code)).toHaveLength(7);
    }
  });

  it("has every pair of Franchises meet once or twice, and never itself", () => {
    const meetings = new Map<string, number>();
    for (const { home, away } of fixtures) {
      expect(home).not.toBe(away);
      const key = [home, away].sort().join("-");
      meetings.set(key, (meetings.get(key) ?? 0) + 1);
    }
    expect(meetings.size).toBe(45);
    for (const count of meetings.values()) expect([1, 2]).toContain(count);
  });

  it("is the same for the same Lobby and different for another", () => {
    expect(leagueSchedule(FRANCHISE_CODES, "ABC234")).toEqual(fixtures);
    expect(leagueSchedule(FRANCHISE_CODES, "XYZ789")).not.toEqual(fixtures);
  });

  it("refuses anything but ten Franchises", () => {
    expect(() => leagueSchedule(FRANCHISE_CODES.slice(0, 8), "ABC234")).toThrow(RangeError);
  });
});
