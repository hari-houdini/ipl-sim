// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  EliminatorMatchView,
  EliminatorsView,
  Snapshot,
} from "../server/protocol/protocol.schema";
import Eliminators from "./eliminators.component";

afterEach(cleanup);

/**
 * Builds a Participant for tests.
 *
 * @param id - Their public id.
 * @param name - Their name.
 * @param franchise - Their Franchise code.
 * @param isBot - Whether a Bot runs the Franchise.
 * @returns The Participant.
 */
function person(
  id: string,
  name: string,
  franchise: string,
  isBot = false,
): Snapshot["participants"][number] {
  return {
    id,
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

const PEOPLE = [
  person("p1", "Hari", "CSK"),
  person("p2", "Ann", "MI"),
  person("p3", "Bo Bot", "RCB", true),
];

/**
 * Builds one Eliminators match, live unless a result is given.
 *
 * @param overrides - Anything to change.
 * @returns The match.
 */
function match(overrides: Partial<EliminatorMatchView> = {}): EliminatorMatchView {
  return {
    number: 1,
    stage: "qualifier-1",
    home: "CSK",
    away: "MI",
    events: [],
    result: null,
    skipVotes: [],
    ...overrides,
  };
}

/**
 * Shows the Eliminators for Hari (CSK).
 *
 * @param matches - The matches so far.
 * @param onVoteSkip - Called when Hari votes to skip.
 * @param youId - Who is looking.
 */
function show(matches: EliminatorMatchView[], onVoteSkip = () => {}, youId = "p1") {
  const eliminators: EliminatorsView = { matches };
  render(
    <Eliminators
      eliminators={eliminators}
      seeds={SEEDS}
      participants={PEOPLE}
      youId={youId}
      onVoteSkip={onVoteSkip}
    />,
  );
}

const SEEDS = ["CSK", "MI", "RCB", "KKR"];

const MILESTONE = {
  kind: "milestone" as const,
  innings: 1,
  over: 8,
  team: "CSK",
  name: "Star Bat",
  runs: 50,
  balls: 31,
};

describe("a live Eliminators match", () => {
  it("shows the stage, who plays and the events so far, newest first", () => {
    const wicket = {
      kind: "wicket" as const,
      innings: 1,
      over: 9,
      team: "CSK",
      name: "Star Bat",
      dismissal: "bowled" as const,
      bowler: "Fast Arm",
      teamRuns: 80,
      teamWickets: 2,
    };
    show([match({ events: [MILESTONE, wicket] })]);
    expect(screen.getByRole("heading", { name: "Qualifier 1: CSK against MI" })).toBeTruthy();
    const events = within(screen.getByRole("list", { name: "Events" }));
    const items = events.getAllByRole("listitem").map((item) => item.textContent);
    expect(items[0]).toContain("Wicket! Star Bat is bowled by Fast Arm. CSK are 80/2.");
    expect(items[1]).toContain("Star Bat (CSK) reaches 50 off 31 balls.");
  });

  it("says it is under way until there is a result", () => {
    show([match()]);
    expect(screen.getByText("Live now.")).toBeTruthy();
  });
});

describe("a finished Eliminators match", () => {
  it("shows the result, and says so when it was settled without being shown", () => {
    show([
      match({ result: { winner: "CSK", margin: { kind: "runs", value: 12 } } }),
      match({
        number: 2,
        stage: "eliminator",
        home: "RCB",
        away: "KKR",
        result: { winner: "KKR", margin: { kind: "wickets", value: 3 } },
      }),
    ]);
    const matches = within(screen.getByRole("list", { name: "Matches" }));
    expect(matches.getByText(/CSK won by 12 runs\./)).toBeTruthy();
    expect(matches.getAllByText(/Settled without being shown\./)).toHaveLength(2);
  });

  it("shows the newest match first", () => {
    show([match(), match({ number: 2, stage: "eliminator", home: "RCB", away: "KKR" })]);
    const headings = screen
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    expect(headings[0]).toBe("Eliminator: RCB against KKR");
  });
});

describe("skipping a match", () => {
  it("lets a human in the match vote and shows who the match is waiting for", () => {
    const onVoteSkip = vi.fn();
    show([match()], onVoteSkip);
    expect(screen.getByText("Skipping needs every human in this match to agree.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Vote to skip this match" }));
    expect(onVoteSkip).toHaveBeenCalledOnce();
  });

  it("shows a voter that they have voted and names who is still to vote", () => {
    show([match({ skipVotes: ["p1"] })]);
    const button = screen.getByRole("button", { name: "You voted to skip" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("status").textContent).toBe("Waiting for Ann to vote to skip.");
  });

  it("does not offer the button to someone whose Franchise is not in the match", () => {
    show([match({ home: "RCB", away: "KKR" })]);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("You are watching this one.")).toBeTruthy();
  });

  it("does not offer the button once the match is over", () => {
    show([match({ result: { winner: "CSK", margin: { kind: "runs", value: 1 } } })]);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("does not wait for a Bot", () => {
    show([match({ home: "CSK", away: "RCB", skipVotes: ["p1"] })]);
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("the whole list", () => {
  it("lists every match, with a heading for each", () => {
    show([match(), match({ number: 2, stage: "eliminator", home: "RCB", away: "KKR" })]);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(2);
  });
});

/**
 * Builds a finished match for tests.
 *
 * @param number - Which match (1 to 4).
 * @param stage - Its stage.
 * @param home - The home Franchise.
 * @param away - The away Franchise.
 * @param winner - Who won.
 * @returns The match.
 */
function done(
  number: EliminatorMatchView["number"],
  stage: EliminatorMatchView["stage"],
  home: string,
  away: string,
  winner: string,
): EliminatorMatchView {
  return match({
    number,
    stage,
    home,
    away,
    result: { winner, margin: { kind: "runs", value: 5 } },
  });
}

describe("the bracket", () => {
  it("lists the four matches and says who is still to be decided", () => {
    show([match()]);
    const bracket = within(screen.getByRole("list", { name: "Bracket" }));
    const items = bracket.getAllByRole("listitem").map((item) => item.textContent ?? "");
    expect(items).toHaveLength(4);
    expect(items[0]).toContain("Qualifier 1: CSK (You) against MI (Ann)");
    expect(items[0]).toContain("Live now.");
    expect(items[1]).toContain("Eliminator: RCB against KKR");
    expect(items[1]).toContain("Still to play.");
    expect(items[2]).toContain(
      "Qualifier 2: loser of Qualifier 1 against winner of the Eliminator",
    );
    expect(items[3]).toContain("Final: winner of Qualifier 1 against winner of Qualifier 2");
  });

  it("shows results and marks Franchises that are out in words", () => {
    show([done(1, "qualifier-1", "CSK", "MI", "CSK"), done(2, "eliminator", "RCB", "KKR", "RCB")]);
    const items = within(screen.getByRole("list", { name: "Bracket" }))
      .getAllByRole("listitem")
      .map((item) => item.textContent ?? "");
    expect(items[0]).toContain("CSK won by 5 runs.");
    expect(items[1]).toContain("KKR (out)");
    expect(items[2]).toContain("Qualifier 2: MI (Ann) against RCB");
  });

  it("marks your own Franchise as out in words when you are knocked out", () => {
    show([done(3, "qualifier-2", "CSK", "MI", "MI")]);
    const items = within(screen.getByRole("list", { name: "Bracket" }))
      .getAllByRole("listitem")
      .map((item) => item.textContent ?? "");
    expect(items[2]).toContain("CSK (You, out)");
  });

  it("still shows every result when the bracket was settled without being shown", () => {
    show([
      done(1, "qualifier-1", "CSK", "MI", "CSK"),
      done(2, "eliminator", "RCB", "KKR", "RCB"),
      done(3, "qualifier-2", "MI", "RCB", "MI"),
      done(4, "final", "CSK", "MI", "MI"),
    ]);
    const bracket = screen.getByRole("list", { name: "Bracket" });
    expect(within(bracket).getAllByText(/won by 5 runs\./)).toHaveLength(4);
  });
});

describe("the Eliminators ended screen", () => {
  it("is not shown while a match is still to be played", () => {
    show([done(1, "qualifier-1", "CSK", "MI", "CSK")]);
    expect(screen.queryByRole("heading", { name: "The Eliminators are over" })).toBeNull();
  });

  it("names the champion and says the Admin moves on to the Awards", () => {
    show([
      done(1, "qualifier-1", "CSK", "MI", "CSK"),
      done(2, "eliminator", "RCB", "KKR", "RCB"),
      done(3, "qualifier-2", "MI", "RCB", "MI"),
      done(4, "final", "CSK", "MI", "MI"),
    ]);
    expect(screen.getByRole("heading", { name: "The Eliminators are over" })).toBeTruthy();
    expect(screen.getByText(/MI \(Ann\) are the champions\./)).toBeTruthy();
    expect(screen.getByText("The Admin moves everyone on to the Awards.")).toBeTruthy();
  });
});
