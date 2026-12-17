import { describe, expect, it } from "vitest";
import { FRANCHISE_CODES } from "../protocol/franchise.const";
import { leagueTable } from "../protocol/league-table.service";
import type { FakeClock, MockLobby } from "./mock-lobby.adapter";
import { inLeague, pass, seen, WHOLE_LEAGUE_MS } from "./mock-lobby.harness";

/**
 * Lets the whole League play out.
 *
 * @param clock - The clock.
 * @param lobby - The Lobby.
 * @returns The top four Franchise codes, best first.
 */
function finishLeague(clock: FakeClock, lobby: MockLobby): string[] {
  pass(clock, lobby, WHOLE_LEAGUE_MS);
  const { league } = seen(lobby);
  return leagueTable(FRANCHISE_CODES, league?.revealed ?? [])
    .slice(0, 4)
    .map((row) => row.code);
}

/**
 * Plays the League to its end and has the Admin start the Eliminators.
 *
 * @param franchises - The Franchise codes the two humans (Hari, then Ann) Lock.
 * @param code - The Lobby code. The League is seeded from it, so a code fixes where each human finishes.
 * @returns The clock, the Lobby and the four Franchises that qualified, best first.
 */
function inEliminators(franchises: readonly [string, string] = ["CSK", "MI"], code = "ABC234") {
  const { clock, lobby } = inLeague(franchises, code);
  const topFour = finishLeague(clock, lobby);
  expect(lobby.send("a", { type: "advance" }).ok).toBe(true);
  return { clock, lobby, topFour };
}

describe("starting the Eliminators", () => {
  it("is refused while League matches are still to come", () => {
    const { lobby } = inLeague();
    expect(lobby.send("a", { type: "advance" })).toEqual({ ok: false, error: "not_ready" });
  });

  it("opens Qualifier 1 between the top two, with nothing played yet", () => {
    const { lobby, topFour } = inEliminators();
    const view = seen(lobby);
    expect(view.phase).toBe("eliminators");
    expect(view.eliminators?.matches).toEqual([
      {
        number: 1,
        stage: "qualifier-1",
        home: topFour[0],
        away: topFour[1],
        events: [],
        result: null,
        skipVotes: [],
      },
    ]);
  });
});

describe("a live Eliminators match", () => {
  it("reveals condensed events as the twenty seconds go by, the same for everyone", () => {
    const { clock, lobby } = inEliminators();
    pass(clock, lobby, 10_000);
    const [half] = seen(lobby, "a").eliminators?.matches ?? [];
    expect(half.events.length).toBeGreaterThan(0);
    expect(half.result).toBeNull();
    expect(seen(lobby, "b").eliminators?.matches[0].events).toEqual(half.events);
    pass(clock, lobby, 5000);
    const [later] = seen(lobby).eliminators?.matches ?? [];
    expect(later.events.length).toBeGreaterThan(half.events.length);
  });

  it("ends after about twenty seconds with twelve to twenty events and the result last", () => {
    const { clock, lobby } = inEliminators();
    pass(clock, lobby, 20_000);
    const [match] = seen(lobby).eliminators?.matches ?? [];
    expect(match.events.length).toBeGreaterThanOrEqual(12);
    expect(match.events.length).toBeLessThanOrEqual(20);
    expect(match.events.at(-1)).toMatchObject({ kind: "result", winner: match.result?.winner });
    expect([match.home, match.away]).toContain(match.result?.winner);
  });

  it("names Cricketers and never shows an id or a rating", () => {
    const { clock, lobby } = inEliminators();
    pass(clock, lobby, 20_000);
    const [match] = seen(lobby).eliminators?.matches ?? [];
    const text = JSON.stringify(match.events);
    expect(text).not.toMatch(/playerId|bowlerId|batting|bowling|fielding/);
    expect(
      match.events.find((event) => event.kind === "milestone" || event.kind === "wicket"),
    ).toMatchObject({
      name: expect.stringMatching(/\S/),
    });
  });
});

describe("the four Eliminators matches", () => {
  it("play one after another in the IPL playoff shape and end with a Final", () => {
    const { clock, lobby, topFour } = inEliminators();
    pass(clock, lobby, 4 * 20_000);
    const matches = seen(lobby).eliminators?.matches ?? [];
    expect(matches.map((match) => match.stage)).toEqual([
      "qualifier-1",
      "eliminator",
      "qualifier-2",
      "final",
    ]);
    expect(matches.map((match) => match.number)).toEqual([1, 2, 3, 4]);
    for (const match of matches) expect(match.result).not.toBeNull();
    const [qualifier1, eliminator, qualifier2, final] = matches;
    expect([eliminator.home, eliminator.away]).toEqual([topFour[2], topFour[3]]);
    const qualifier1Loser =
      qualifier1.result?.winner === qualifier1.home ? qualifier1.away : qualifier1.home;
    expect([qualifier2.home, qualifier2.away]).toEqual([
      qualifier1Loser,
      eliminator.result?.winner,
    ]);
    expect([final.home, final.away]).toEqual([
      qualifier1.result?.winner,
      qualifier2.result?.winner,
    ]);
  });

  it("starts each match only when the one before it is over", () => {
    const { clock, lobby } = inEliminators();
    pass(clock, lobby, 15_000);
    expect(seen(lobby).eliminators?.matches).toHaveLength(1);
    pass(clock, lobby, 10_000);
    expect(seen(lobby).eliminators?.matches).toHaveLength(2);
  });

  it("gives someone who reconnects every event they missed, in order", () => {
    const { clock, lobby } = inEliminators();
    const before = seen(lobby).seq;
    pass(clock, lobby, 4 * 20_000);
    const resume = lobby.connect("a", before);
    if (resume.kind !== "deltas") throw new Error("expected deltas");
    const types = resume.deltas.map((delta) => delta.type);
    // The first match had already started when they last looked.
    expect(types.filter((type) => type === "eliminatorStarted")).toHaveLength(3);
    expect(types.filter((type) => type === "eliminatorEnded")).toHaveLength(4);
    const seqs = resume.deltas.map((delta) => delta.seq);
    expect(seqs).toEqual([...seqs].sort((first, second) => first - second));
  });
});

/** A Lobby code where Hari (CSK) finishes first and Ann (MI) second, so both play Qualifier 1. */
const BOTH_IN_QUALIFIER_1 = "8UCD4Y";
/** A Lobby code where Hari (CSK) finishes first and Ann (MI) ninth, so only Hari plays Qualifier 1. */
const ONLY_HARI_IN_QUALIFIER_1 = "QCCDLG";
/** A Lobby code where Hari (CSK) finishes third and loses the Eliminator, and Ann (MI) finishes outside the top four. */
const KNOCKED_OUT_IN_ELIMINATOR = "K9CD5P";
/** A Lobby code where Hari (CSK) and Ann (MI) both finish outside the top four. */
const NOBODY_QUALIFIES = "WNCD6E";

describe("skipping a match", () => {
  it("needs every human in it to agree", () => {
    const { lobby } = inEliminators(["CSK", "MI"], BOTH_IN_QUALIFIER_1);
    expect(lobby.send("a", { type: "voteSkip" }).ok).toBe(true);
    const [live] = seen(lobby).eliminators?.matches ?? [];
    expect(live.skipVotes).toEqual(["p1"]);
    expect(live.result).toBeNull();
    expect(lobby.send("b", { type: "voteSkip" }).ok).toBe(true);
    const matches = seen(lobby).eliminators?.matches ?? [];
    expect(matches[0].result).not.toBeNull();
    expect(matches[1]).toMatchObject({ number: 2, stage: "eliminator", result: null });
  });

  it("collapses the match to its result for everyone at once", () => {
    const { lobby } = inEliminators(["CSK", "MI"], BOTH_IN_QUALIFIER_1);
    lobby.send("a", { type: "voteSkip" });
    lobby.send("b", { type: "voteSkip" });
    const first = seen(lobby, "a").eliminators?.matches[0];
    expect(seen(lobby, "b").eliminators?.matches[0]).toEqual(first);
    expect(first?.events.length ?? 0).toBeLessThan(12);
  });

  it("lets a lone human decide alone", () => {
    const { lobby } = inEliminators(["CSK", "MI"], ONLY_HARI_IN_QUALIFIER_1);
    expect(lobby.send("a", { type: "voteSkip" }).ok).toBe(true);
    expect(seen(lobby).eliminators?.matches[0].result).not.toBeNull();
  });

  it("refuses someone whose Franchise is not in the match", () => {
    const { lobby } = inEliminators(["CSK", "MI"], ONLY_HARI_IN_QUALIFIER_1);
    expect(lobby.send("b", { type: "voteSkip" })).toEqual({ ok: false, error: "not_in_match" });
  });

  it("applies only to the match that is under way, so the next one needs fresh votes", () => {
    const { lobby } = inEliminators(["CSK", "MI"], ONLY_HARI_IN_QUALIFIER_1);
    lobby.send("a", { type: "voteSkip" });
    const matches = seen(lobby).eliminators?.matches ?? [];
    expect(matches[1].skipVotes).toEqual([]);
    expect(matches[1].result).toBeNull();
  });

  it("counts one vote once", () => {
    const { lobby } = inEliminators(["CSK", "MI"], BOTH_IN_QUALIFIER_1);
    lobby.send("a", { type: "voteSkip" });
    expect(lobby.send("a", { type: "voteSkip" }).ok).toBe(true);
    expect(seen(lobby).eliminators?.matches[0].skipVotes).toEqual(["p1"]);
  });

  it("does not wait for a human whose place a Bot has taken", () => {
    const { lobby } = inEliminators(["CSK", "MI"], BOTH_IN_QUALIFIER_1);
    lobby.send("b", { type: "leave" });
    lobby.send("a", { type: "voteSkip" });
    expect(seen(lobby).eliminators?.matches[0].result).not.toBeNull();
  });
});

describe("when no human Franchise is left alive", () => {
  it("resolves the whole bracket silently if nobody qualified", () => {
    const { lobby } = inEliminators(["CSK", "MI"], NOBODY_QUALIFIES);
    const matches = seen(lobby).eliminators?.matches ?? [];
    expect(matches.map((match) => match.stage)).toEqual([
      "qualifier-1",
      "eliminator",
      "qualifier-2",
      "final",
    ]);
    for (const match of matches) {
      expect(match.result).not.toBeNull();
      expect(match.events).toEqual([]);
    }
  });

  it("announces silent matches as silent", () => {
    const { lobby } = inEliminators(["CSK", "MI"], NOBODY_QUALIFIES);
    const resume = lobby.connect("a", 0);
    if (resume.kind !== "deltas") throw new Error("expected deltas");
    const ended = resume.deltas.filter((delta) => delta.type === "eliminatorEnded");
    expect(ended).toHaveLength(4);
    for (const delta of ended) expect(delta).toMatchObject({ silent: true });
  });

  it("stops the live show once the last human is knocked out and settles the rest at once", () => {
    const { clock, lobby } = inEliminators(["CSK", "MI"], KNOCKED_OUT_IN_ELIMINATOR);
    pass(clock, lobby, 2 * 20_000);
    const matches = seen(lobby).eliminators?.matches ?? [];
    const [, eliminator, qualifier2, final] = matches;
    expect(eliminator.events.length).toBeGreaterThanOrEqual(12);
    expect(eliminator.result?.winner).not.toBe("CSK");
    for (const settled of [qualifier2, final]) {
      expect(settled.events).toEqual([]);
      expect(settled.result).not.toBeNull();
    }
  });

  it("stops a live match as soon as the last human Franchise is gone, and settles the rest", () => {
    const { lobby } = inEliminators(["CSK", "MI"], ONLY_HARI_IN_QUALIFIER_1);
    lobby.send("a", { type: "leave" });
    const matches = seen(lobby, "b").eliminators?.matches ?? [];
    expect(matches).toHaveLength(4);
    for (const match of matches) {
      expect(match.events).toEqual([]);
      expect(match.result).not.toBeNull();
    }
  });
});
