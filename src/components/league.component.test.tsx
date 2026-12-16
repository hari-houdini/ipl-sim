// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { LeagueMatchView, Snapshot } from "../server/protocol/protocol.schema";
import League from "./league.component";

afterEach(cleanup);

/**
 * Builds a finished match in which the home side wins by the given runs.
 *
 * @param number - Its place in the season.
 * @param home - Home Franchise code.
 * @param away - Away Franchise code.
 * @returns The match.
 */
function match(number: number, home: string, away: string): LeagueMatchView {
  return {
    number,
    home,
    away,
    venue: `${home} Ground`,
    pitchHint: "Expect a true pitch with plenty of runs.",
    toss: { winner: "home", decision: "bat" },
    innings: [
      { batting: "home", runs: 180, wickets: 5, legalBalls: 120 },
      { batting: "away", runs: 150, wickets: 9, legalBalls: 120 },
    ],
    winner: "home",
    margin: { kind: "runs", value: 30 },
    superOverRounds: 0,
    decidedByCoin: false,
    manOfTheMatch: "Star Player",
  };
}

/**
 * Builds a Participant for tests.
 *
 * @param id - Their id.
 * @param name - Their name.
 * @param franchise - Their Franchise code.
 * @returns The Participant.
 */
function person(id: string, name: string, franchise: string): Snapshot["participants"][number] {
  return {
    id,
    name,
    franchise,
    locked: true,
    isAdmin: false,
    isBot: false,
    purseLakh: 0,
    squad: [],
    xiLocked: true,
  };
}

const PEOPLE = [person("p1", "Hari", "CSK"), person("p2", "Ann", "MI"), person("p3", "Bo", "RCB")];
const CODES = ["CSK", "MI", "RCB"];

/**
 * Shows the League for Hari (CSK).
 *
 * @param revealed - The matches revealed so far.
 */
function show(revealed: LeagueMatchView[]) {
  render(
    <League
      league={{ matchesTotal: 70, revealed }}
      participants={PEOPLE}
      youId="p1"
      franchiseCodes={CODES}
    />,
  );
}

describe("the League screen", () => {
  it("says how many matches have been played", () => {
    show([match(1, "CSK", "MI")]);
    expect(screen.getByText(/1 of 70 matches played/)).toBeTruthy();
  });

  it("shows a result card with every field, newest first", () => {
    show([match(1, "CSK", "MI"), match(2, "RCB", "MI")]);
    const cards = Array.from(screen.getByRole("list", { name: "Result cards" }).children);
    expect(cards).toHaveLength(2);
    expect(cards[0].textContent).toMatch(/Match 2/);
    expect(cards[1].textContent).toContain("CSK won the toss and chose to bat.");
    expect(cards[1].textContent).toContain("CSK 180/5 (20 overs)");
    expect(cards[1].textContent).toContain("MI 150/9 (20 overs)");
    expect(cards[1].textContent).toContain("CSK won by 30 runs.");
    expect(cards[1].textContent).toContain("Man of the Match: Star Player");
    expect(cards[1].textContent).toContain("CSK Ground");
    expect(cards[1].textContent).toContain("Expect a true pitch");
  });

  it("marks your own Franchise's matches in words, not just colour", () => {
    show([match(1, "CSK", "MI"), match(2, "RCB", "MI")]);
    const cards = Array.from(screen.getByRole("list", { name: "Result cards" }).children);
    expect(cards[1].textContent).toMatch(/Your match/);
    expect(cards[0].textContent).not.toMatch(/Your match/);
  });

  it("shows the League table with points, Net Run Rate and form, and marks your Franchise", () => {
    show([match(1, "CSK", "MI")]);
    const table = screen.getByRole("table", { name: "League table" });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(4);
    expect(rows[1].textContent).toContain("CSK");
    expect(rows[1].textContent).toContain("Hari");
    expect(rows[1].textContent).toContain("2");
    expect(rows[1].textContent).toContain("+");
    expect(rows[1].textContent).toContain("W");
    expect(rows[1].textContent).toMatch(/You/);
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual(expect.arrayContaining(["Pts", "NRR", "Form"]));
  });

  it("shows an empty table before any match", () => {
    show([]);
    expect(screen.getByText(/0 of 70 matches played/)).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Result cards" })).toBeNull();
    expect(
      within(screen.getByRole("table", { name: "League table" })).getAllByRole("row"),
    ).toHaveLength(4);
  });
});
