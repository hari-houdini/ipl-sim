// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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
    scorecard: {
      innings: [
        {
          innings: 1,
          batting: "home",
          runs: 180,
          wickets: 5,
          legalBalls: 120,
          extras: { wides: 4, noBalls: 1 },
          batters: [
            {
              name: "Opener One",
              runs: 82,
              balls: 50,
              fours: 8,
              sixes: 4,
              strikeRate: 164,
              out: { kind: "caught", bowler: "Bowler Two", fielder: "Fielder Three" },
            },
            {
              name: "Opener Two",
              runs: 7,
              balls: 5,
              fours: 1,
              sixes: 0,
              strikeRate: 140,
              out: null,
            },
          ],
          bowlers: [{ name: "Bowler Two", legalBalls: 24, runs: 31, wickets: 2, economy: 7.75 }],
          fallOfWickets: [{ wicket: 1, runs: 95, name: "Opener One" }],
          overs: [{ over: 1, runs: 9, wickets: 0, teamRuns: 9, teamWickets: 0 }],
        },
        {
          innings: 2,
          batting: "away",
          runs: 150,
          wickets: 9,
          legalBalls: 120,
          extras: { wides: 0, noBalls: 0 },
          batters: [
            {
              name: "Chaser One",
              runs: 40,
              balls: 30,
              fours: 3,
              sixes: 1,
              strikeRate: 133.33,
              out: { kind: "runOut", bowler: null, fielder: null },
            },
          ],
          bowlers: [],
          fallOfWickets: [],
          overs: [],
        },
      ],
    },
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

/** What a test can change about the League it shows. */
interface ShowOptions {
  /** How many matches the season has. */
  total?: number;
  /** Who has voted to skip. */
  skipVotes?: string[];
  /** Everyone in the Lobby. */
  people?: Snapshot["participants"];
  /** Every Franchise code. */
  codes?: string[];
  /** Called when the viewer votes to skip. */
  onVoteSkip?: () => void;
}

/**
 * Shows the League for Hari (CSK) unless the options say otherwise.
 *
 * @param revealed - The matches revealed so far.
 * @param options - What to change about the League.
 */
function show(revealed: LeagueMatchView[], options: ShowOptions = {}) {
  render(
    <League
      league={{
        matchesTotal: options.total ?? 70,
        revealed,
        skipVotes: options.skipVotes ?? [],
      }}
      participants={options.people ?? PEOPLE}
      youId="p1"
      franchiseCodes={options.codes ?? CODES}
      onVoteSkip={options.onVoteSkip ?? (() => {})}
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

  it("opens a scorecard from a result card and closes it again", () => {
    show([match(1, "CSK", "MI")]);
    expect(screen.queryByRole("table", { name: "CSK batting" })).toBeNull();
    const button = screen.getByRole("button", { name: "Show scorecard for match 1" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("table", { name: "CSK batting" })).toBeTruthy();
    fireEvent.click(button);
    expect(screen.queryByRole("table", { name: "CSK batting" })).toBeNull();
  });

  it("shows batting figures, how each batter was out, extras and fall of wickets", () => {
    show([match(1, "CSK", "MI")]);
    fireEvent.click(screen.getByRole("button", { name: "Show scorecard for match 1" }));
    const batting = within(screen.getByRole("table", { name: "CSK batting" }));
    expect(batting.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Batter",
      "How out",
      "R",
      "B",
      "4s",
      "6s",
      "SR",
    ]);
    const rows = batting.getAllByRole("row");
    expect(rows[1].textContent).toContain("Opener One");
    expect(rows[1].textContent).toContain("c Fielder Three b Bowler Two");
    expect(rows[1].textContent).toContain("82");
    expect(rows[1].textContent).toContain("164.00");
    expect(rows[2].textContent).toContain("not out");
    expect(screen.getByText("Extras: 5 (4 wides, 1 no-ball)")).toBeTruthy();
    expect(screen.getByText("Fall of wickets: 1-95 (Opener One)")).toBeTruthy();
    expect(screen.getByText("Innings 1: CSK 180/5 (20 overs)")).toBeTruthy();
    expect(screen.getByText("Innings 2: MI 150/9 (20 overs)")).toBeTruthy();
  });

  it("shows bowling figures, a run-out without a bowler, and the over-by-over progression", () => {
    show([match(1, "CSK", "MI")]);
    fireEvent.click(screen.getByRole("button", { name: "Show scorecard for match 1" }));
    const bowling = within(screen.getByRole("table", { name: "MI bowling" }));
    expect(bowling.getAllByRole("row")[1].textContent).toContain("Bowler Two");
    expect(bowling.getAllByRole("row")[1].textContent).toContain("4");
    expect(bowling.getAllByRole("row")[1].textContent).toContain("7.75");
    expect(screen.getByText("run out")).toBeTruthy();
    const overs = within(screen.getByRole("table", { name: "CSK over by over" }));
    expect(overs.getAllByRole("row")[1].textContent).toContain("9/0");
  });

  it("keeps wide tables scrollable and reachable by keyboard", () => {
    show([match(1, "CSK", "MI")]);
    fireEvent.click(screen.getByRole("button", { name: "Show scorecard for match 1" }));
    const region = screen.getByRole("region", { name: "CSK batting scroll area" });
    expect(region.getAttribute("tabindex")).toBe("0");
  });

  it("lets you vote to skip to the final table, and says what is needed", () => {
    let votes = 0;
    show([match(1, "CSK", "MI")], { onVoteSkip: () => (votes += 1) });
    expect(screen.getByText(/majority of the humans present/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Vote to skip to the final table" }));
    expect(votes).toBe(1);
  });

  it("shows how many have voted, and that you already have", () => {
    show([match(1, "CSK", "MI")], { skipVotes: ["p1", "p2"] });
    expect(screen.getByText("2 votes to skip so far.")).toBeTruthy();
    const button = screen.getByRole("button", { name: "You voted to skip" });
    expect(button.hasAttribute("disabled")).toBe(true);
  });

  it("says nothing about voting once the League is over, and shows the League-ended screen", () => {
    show([match(1, "CSK", "MI")], { total: 1 });
    expect(screen.queryByRole("button", { name: /skip/i })).toBeNull();
    expect(screen.getByRole("heading", { name: "The League Phase is over" })).toBeTruthy();
    expect(
      screen.getByText(/The Admin starts the Eliminators when everyone is ready/),
    ).toBeTruthy();
  });

  it("tells a qualified human their Franchise is through, naming the four", () => {
    show([match(1, "CSK", "MI")], {
      total: 1,
      codes: ["CSK", "MI", "RCB", "KKR", "DC", "SRH"],
    });
    expect(screen.getByText(/CSK, DC, KKR and RCB reach the Eliminators/)).toBeTruthy();
    expect(screen.getByText(/Hari/, { selector: "p" })).toBeTruthy();
  });

  it("explains when nobody qualified and that the bracket is played out without them", () => {
    show([match(1, "CSK", "MI")], {
      total: 1,
      codes: ["CSK", "MI", "RCB", "KKR", "DC", "SRH"],
      people: [person("p1", "Hari", "MI"), person("p2", "Ann", "SRH")],
    });
    expect(
      screen.getByRole("heading", { name: "Nobody qualified for the Eliminators" }),
    ).toBeTruthy();
    expect(screen.getByText(/resolved without you/)).toBeTruthy();
    expect(screen.getByText(/The Admin moves everyone on/)).toBeTruthy();
  });
});
