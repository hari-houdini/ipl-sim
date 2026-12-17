import { describe, expect, it } from "vitest";
import type { LeagueMatchView, Snapshot } from "../server/protocol/protocol.schema";
import { advanceBlockReason, stageIsOver } from "./advance-rule.service";

/**
 * Builds a Lobby snapshot for tests.
 *
 * @param phase - The stage.
 * @param locked - Which of Hari, Ann and Bo have Locked.
 * @returns The snapshot.
 */
function lobby(phase: Snapshot["phase"], locked: string[]): Snapshot {
  return {
    v: 1,
    seq: 1,
    code: "ABC234",
    timing: "standard",
    capacity: 10,
    deadlineAt: null,
    serverNow: 0,
    auction: null,
    yourXi: null,
    league: null,
    eliminators: null,
    awards: null,
    you: "p1",
    phase,
    participants: ["Hari", "Ann", "Bo"].map((name, index) => ({
      id: `p${index + 1}`,
      name,
      franchise: locked.includes(name) ? "MI" : null,
      locked: locked.includes(name),
      isAdmin: index === 0,
      isBot: false,
      purseLakh: 10_000,
      squad: [],
      xiLocked: false,
    })),
  };
}

describe("when the Admin must wait", () => {
  it("names the one person who has not Locked", () => {
    expect(advanceBlockReason(lobby("franchise-selection", ["Hari", "Bo"]), false)).toBe(
      "Waiting for Ann to Lock a Franchise, or for the Deadline to pass.",
    );
  });

  it("names several people in plain words", () => {
    expect(advanceBlockReason(lobby("franchise-selection", ["Hari"]), false)).toMatch(
      /Waiting for Ann and Bo to Lock/,
    );
    expect(advanceBlockReason(lobby("franchise-selection", []), false)).toMatch(
      /Waiting for Hari, Ann and Bo to Lock/,
    );
  });

  it("does not wait for Bots", () => {
    const view = lobby("franchise-selection", ["Hari"]);
    view.participants = view.participants.map((person) => ({
      ...person,
      isBot: person.name !== "Hari",
    }));
    expect(advanceBlockReason(view, false)).toBeNull();
  });

  it("lets the Admin go once everyone has Locked", () => {
    expect(
      advanceBlockReason(lobby("franchise-selection", ["Hari", "Ann", "Bo"]), false),
    ).toBeNull();
  });

  it("lets the Admin go once the Deadline has passed", () => {
    expect(advanceBlockReason(lobby("franchise-selection", []), true)).toBeNull();
  });

  it("has no waiting rule in other stages", () => {
    expect(advanceBlockReason(lobby("lobby", []), false)).toBeNull();
    expect(advanceBlockReason(lobby("auction", []), false)).toBeNull();
  });

  it("says the Auction is still under way until its last Lot is done", () => {
    const running = {
      ...lobby("auction", []),
      auction: {
        lot: null,
        lotsDone: 0,
        lotsTotal: 24,
        finished: false,
        lastResult: null,
        upcoming: [],
      },
    };
    expect(advanceBlockReason(running, false)).toBe("The Auction is still under way.");
    expect(
      advanceBlockReason({ ...running, auction: { ...running.auction, finished: true } }, false),
    ).toBeNull();
  });
});

describe("when a stage is over for someone", () => {
  it("is over for the Playing XI once you have Locked or time is up, not before", () => {
    const open = lobby("playing-xi", []);
    expect(stageIsOver(open, false)).toBe(false);
    expect(stageIsOver(open, true)).toBe(true);
    const mine = {
      ...open,
      participants: open.participants.map((person) => ({
        ...person,
        xiLocked: person.id === "p1",
      })),
    };
    expect(stageIsOver(mine, false)).toBe(true);
  });

  it("follows the last Lot in the Auction and is always over elsewhere", () => {
    expect(stageIsOver(lobby("auction", []), false)).toBe(false);
    expect(stageIsOver(lobby("franchise-selection", []), false)).toBe(true);
  });
});

describe("when the Admin must wait for Playing XIs", () => {
  it("names who has not Locked a Playing XI, unless the Deadline has passed", () => {
    expect(advanceBlockReason(lobby("playing-xi", []), false)).toBe(
      "Waiting for Hari, Ann and Bo to Lock a Playing XI, or for the Deadline to pass.",
    );
    expect(advanceBlockReason(lobby("playing-xi", []), true)).toBeNull();
    const everyone = lobby("playing-xi", []);
    const locked = {
      ...everyone,
      participants: everyone.participants.map((person) => ({ ...person, xiLocked: true })),
    };
    expect(advanceBlockReason(locked, false)).toBeNull();
  });
});

describe("when the Admin must wait for the League", () => {
  /**
   * A Lobby in the League Phase with some matches played.
   *
   * @param revealed - How many matches have been revealed.
   * @param total - How many there are.
   * @returns The snapshot.
   */
  function inLeague(revealed: number, total: number): Snapshot {
    return {
      ...lobby("league", []),
      league: {
        matchesTotal: total,
        revealed: Array.from({ length: revealed }) as LeagueMatchView[],
        skipVotes: [],
      },
    };
  }

  it("says the League is still under way until its last match is revealed", () => {
    expect(advanceBlockReason(inLeague(69, 70), false)).toBe(
      "The League Phase is still under way.",
    );
    expect(advanceBlockReason(inLeague(70, 70), false)).toBeNull();
  });

  it("is over for everyone once the last match is revealed", () => {
    expect(stageIsOver(inLeague(69, 70), false)).toBe(false);
    expect(stageIsOver(inLeague(70, 70), false)).toBe(true);
  });
});

describe("when the Admin must wait for the Eliminators", () => {
  /**
   * A Lobby in the Eliminators with the Final either won or still to play.
   *
   * @param finalWon - Whether the Final has a result.
   * @returns The snapshot.
   */
  function inEliminators(finalWon: boolean): Snapshot {
    return {
      ...lobby("eliminators", []),
      eliminators: {
        matches: [
          {
            number: 4,
            stage: "final",
            home: "MI",
            away: "RR",
            events: [],
            result: finalWon ? { winner: "MI", margin: { kind: "runs", value: 3 } } : null,
            skipVotes: [],
          },
        ],
      },
    };
  }

  it("says the Eliminators are still under way until the Final is won", () => {
    expect(advanceBlockReason(inEliminators(false), false)).toBe(
      "The Eliminators are still under way.",
    );
    expect(advanceBlockReason(inEliminators(true), false)).toBeNull();
  });

  it("is over for everyone once the Final is won", () => {
    expect(stageIsOver(inEliminators(false), false)).toBe(false);
    expect(stageIsOver(inEliminators(true), false)).toBe(true);
  });
});
