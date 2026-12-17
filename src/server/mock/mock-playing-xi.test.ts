import { describe, expect, it } from "vitest";
import { autoPickXi } from "../game/xi-rules.engine";
import { BOWLING_OPTION_MIN } from "../match/match.const";
import type { Snapshot } from "../protocol/protocol.schema";
import { FakeClock, MockLobby } from "./mock-lobby.adapter";
import { hiddenRatingsOf } from "./mock-pool.const";

/** How often the test visits the Lobby while time passes, in milliseconds. */
const VISIT_MS = 5000;
/** The Playing XI Deadline on Standard timing, in milliseconds. */
const XI_DEADLINE_MS = 180_000;

/**
 * Reads what a viewer would see.
 *
 * @param lobby - The Lobby.
 * @param viewer - The session ID.
 * @returns The snapshot.
 */
function seen(lobby: MockLobby, viewer = "a"): Snapshot {
  const view = lobby.connect(viewer);
  if (view.kind !== "snapshot") throw new Error(`expected snapshot, got ${view.kind}`);
  return view.snapshot;
}

/**
 * Lets time pass in small steps, with both humans still present.
 *
 * @param clock - The clock.
 * @param lobby - The Lobby.
 * @param ms - How long.
 */
function pass(clock: FakeClock, lobby: MockLobby, ms: number) {
  for (let spent = 0; spent < ms; spent += VISIT_MS) {
    clock.advance(VISIT_MS);
    lobby.connect("a");
    lobby.connect("b");
  }
}

/**
 * Plays an Auction with nobody bidding until it ends (so everyone's Squad is auto-filled), then moves to the Playing XI.
 *
 * @returns The clock and the Lobby at the start of the Playing XI.
 */
function inPlayingXi() {
  const clock = new FakeClock();
  const lobby = new MockLobby(clock, "ABC234", "standard", () => 0);
  lobby.send("a", { type: "join", name: "Hari" });
  lobby.send("b", { type: "join", name: "Ann" });
  lobby.send("a", { type: "advance" });
  lobby.send("a", { type: "lock", franchise: "CSK" });
  lobby.send("b", { type: "lock", franchise: "MI" });
  lobby.send("a", { type: "advance" });
  expect(lobby.send("a", { type: "advance" })).toEqual({ ok: false, error: "not_ready" });
  while (!seen(lobby).auction?.finished) pass(clock, lobby, 60_000);
  expect(lobby.send("b", { type: "advance" })).toEqual({ ok: false, error: "not_admin" });
  expect(lobby.send("a", { type: "advance" }).ok).toBe(true);
  return { clock, lobby };
}

/**
 * Reads Ann's Squad ids and her auto-picked legal XI, to use as a starting point.
 *
 * @param lobby - The Lobby.
 * @returns The Squad's ids, best first.
 */
function squadOf(lobby: MockLobby, name: string) {
  const person = seen(lobby).participants.find((other) => other.name === name);
  if (!person) throw new Error(`no ${name}`);
  return person.squad.map((entry) => entry.cricketer);
}

describe("the Playing XI Phase", () => {
  it("starts with a three-minute Deadline, Bots already Locked and humans not", () => {
    const { clock, lobby } = inPlayingXi();
    const view = seen(lobby);
    expect(view.phase).toBe("playing-xi");
    expect(view.deadlineAt).toBe(clock.now() + XI_DEADLINE_MS);
    for (const person of view.participants) expect(person.xiLocked).toBe(person.isBot);
    expect(view.yourXi).toBeNull();
  });

  it("fills every Squad to fifteen with reserve Cricketers when the Auction ends short", () => {
    const { lobby } = inPlayingXi();
    for (const person of seen(lobby).participants) expect(person.squad).toHaveLength(15);
  });

  it("Locks a legal XI, keeps it private, and tells everyone only that it is Locked", () => {
    const { lobby } = inPlayingXi();
    const pick = autoPickXi(squadOf(lobby, "Hari"), hiddenRatingsOf);
    if (!pick?.impactPlayer) throw new Error("no legal XI to lock");
    expect(
      lobby.send("a", { type: "setXI", xi: pick.xi, impactPlayer: pick.impactPlayer }).ok,
    ).toBe(true);
    expect(seen(lobby, "a").yourXi).toEqual({
      xi: pick.xi,
      impactPlayer: pick.impactPlayer,
      locked: true,
    });
    const others = seen(lobby, "b");
    expect(others.yourXi).toBeNull();
    expect(others.participants.find((person) => person.name === "Hari")?.xiLocked).toBe(true);
    expect(JSON.stringify(others)).not.toContain(`${pick.impactPlayer}","locked"`);
  });

  it("lets someone Unlock, change the order, and Lock again before the Deadline", () => {
    const { lobby } = inPlayingXi();
    const pick = autoPickXi(squadOf(lobby, "Hari"), hiddenRatingsOf);
    if (!pick?.impactPlayer) throw new Error("no legal XI to lock");
    lobby.send("a", { type: "setXI", xi: pick.xi, impactPlayer: pick.impactPlayer });
    expect(
      lobby.send("a", { type: "setXI", xi: pick.xi, impactPlayer: pick.impactPlayer }),
    ).toEqual({
      ok: false,
      error: "already_locked",
    });
    expect(lobby.send("a", { type: "unlock" }).ok).toBe(true);
    expect(seen(lobby, "a").yourXi).toMatchObject({ locked: false, xi: pick.xi });
    expect(seen(lobby, "b").participants.find((person) => person.name === "Hari")?.xiLocked).toBe(
      false,
    );
    const reordered = [...pick.xi].reverse();
    expect(
      lobby.send("a", { type: "setXI", xi: reordered, impactPlayer: pick.impactPlayer }).ok,
    ).toBe(true);
    expect(seen(lobby, "a").yourXi?.xi).toEqual(reordered);
  });

  it("refuses an XI that is not legal, naming the rule", () => {
    const { lobby } = inPlayingXi();
    const squad = squadOf(lobby, "Hari");
    const ids = squad.map((member) => member.id);
    expect(
      lobby.send("a", { type: "setXI", xi: [...ids.slice(0, 10), "ghost"], impactPlayer: ids[11] }),
    ).toEqual({
      ok: false,
      error: "xi_not_in_squad",
    });
    expect(
      lobby.send("a", { type: "setXI", xi: [...ids.slice(0, 10), ids[0]], impactPlayer: ids[11] }),
    ).toEqual({
      ok: false,
      error: "xi_duplicate",
    });
    expect(lobby.send("a", { type: "setXI", xi: ids.slice(0, 11), impactPlayer: ids[0] })).toEqual({
      ok: false,
      error: "impact_invalid",
    });
  });

  it("refuses too many Overseas and too few bowling options", () => {
    const { lobby } = inPlayingXi();
    const squad = squadOf(lobby, "Hari");
    const overseas = squad
      .filter((member) => member.country !== "India")
      .map((member) => member.id);
    const indians = squad.filter((member) => member.country === "India").map((member) => member.id);
    if (overseas.length >= 5) {
      const xi = [...overseas.slice(0, 5), ...indians].slice(0, 11);
      const impact = squad.map((member) => member.id).find((id) => !xi.includes(id)) ?? "";
      expect(lobby.send("a", { type: "setXI", xi, impactPlayer: impact })).toEqual({
        ok: false,
        error: "xi_overseas",
      });
    }
    const nonBowlers = squad
      .filter((member) => hiddenRatingsOf(member.id).bowling < BOWLING_OPTION_MIN)
      .map((member) => member.id);
    if (nonBowlers.length >= 11) {
      const xi = nonBowlers.slice(0, 11);
      const impact = squad.map((member) => member.id).find((id) => !xi.includes(id)) ?? "";
      expect(lobby.send("a", { type: "setXI", xi, impactPlayer: impact })).toEqual({
        ok: false,
        error: "xi_bowling_options",
      });
    }
  });

  it("refuses Unlock when nothing is Locked, and after the Deadline", () => {
    const { clock, lobby } = inPlayingXi();
    expect(lobby.send("a", { type: "unlock" })).toEqual({ ok: false, error: "not_locked" });
    pass(clock, lobby, XI_DEADLINE_MS);
    expect(lobby.send("a", { type: "unlock" })).toEqual({ ok: false, error: "too_late" });
  });

  it("at the Deadline auto-picks a legal XI for anyone who has not Locked, and says so to them", () => {
    const { clock, lobby } = inPlayingXi();
    pass(clock, lobby, XI_DEADLINE_MS + VISIT_MS);
    const view = seen(lobby, "a");
    expect(view.participants.every((person) => person.xiLocked)).toBe(true);
    expect(view.yourXi?.locked).toBe(true);
    expect(view.yourXi?.xi).toHaveLength(11);
    expect(view.yourXi?.impactPlayer).not.toBeNull();
    const resume = lobby.connect("b", 0);
    if (resume.kind !== "deltas") throw new Error("expected deltas");
    expect(
      resume.deltas.filter((delta) => delta.type === "xiLocked" && delta.auto).length,
    ).toBeGreaterThanOrEqual(2);
  });

  it("refuses a late Lock and a second Lock", () => {
    const { clock, lobby } = inPlayingXi();
    pass(clock, lobby, XI_DEADLINE_MS + VISIT_MS);
    const mine = seen(lobby, "a").yourXi;
    expect(
      lobby.send("a", {
        type: "setXI",
        xi: mine?.xi ?? [],
        impactPlayer: mine?.impactPlayer ?? "x",
      }),
    ).toEqual({
      ok: false,
      error: "too_late",
    });
  });

  it("refuses setXI outside the Playing XI Phase", () => {
    const clock = new FakeClock();
    const lobby = new MockLobby(clock, "ABC234", "standard", () => 0);
    lobby.send("a", { type: "join", name: "Hari" });
    expect(
      lobby.send("a", {
        type: "setXI",
        xi: Array.from({ length: 11 }, (_, index) => `c${index}`),
        impactPlayer: "c11",
      }),
    ).toEqual({ ok: false, error: "wrong_phase" });
  });
});

/** How long the whole league takes to reveal, at the slowest, in milliseconds. */
const WHOLE_LEAGUE_MS = 70 * 3000 + VISIT_MS;

/**
 * Lets everyone's XI be picked (the Deadline passes) and the Admin move on to the League Phase.
 *
 * @returns The clock and the Lobby at the start of the League Phase.
 */
function inLeague() {
  const { clock, lobby } = inPlayingXi();
  expect(lobby.send("a", { type: "advance" })).toEqual({ ok: false, error: "not_ready" });
  pass(clock, lobby, XI_DEADLINE_MS + VISIT_MS);
  expect(lobby.send("b", { type: "advance" })).toEqual({ ok: false, error: "not_admin" });
  expect(lobby.send("a", { type: "advance" }).ok).toBe(true);
  return { clock, lobby };
}

describe("the League Phase", () => {
  it("starts with nothing revealed and no Deadline, for seventy matches", () => {
    const { lobby } = inLeague();
    const view = seen(lobby);
    expect(view.phase).toBe("league");
    expect(view.deadlineAt).toBeNull();
    expect(view.league).toEqual({ matchesTotal: 70, revealed: [], skipVotes: [] });
  });

  it("reveals a match every two to three seconds, the same for everyone", () => {
    const { clock, lobby } = inLeague();
    pass(clock, lobby, 10_000);
    const first = seen(lobby, "a").league?.revealed ?? [];
    expect(first.length).toBeGreaterThanOrEqual(3);
    expect(first.length).toBeLessThanOrEqual(5);
    expect(seen(lobby, "b").league?.revealed).toEqual(first);
    expect(first.map((match) => match.number)).toEqual(first.map((_, index) => index + 1));
  });

  it("shows on each card the toss, both innings, the winner, the margin and the Man of the Match by name", () => {
    const { clock, lobby } = inLeague();
    pass(clock, lobby, 10_000);
    const [card] = seen(lobby).league?.revealed ?? [];
    expect(card.toss.decision).toMatch(/^(bat|field)$/);
    expect(card.innings).toHaveLength(2);
    expect(card.margin.value).toBeGreaterThan(0);
    expect(card.manOfTheMatch).not.toMatch(/^[a-z]-\d+$/);
    expect(card.venue.length).toBeGreaterThan(0);
    expect(card.pitchHint.length).toBeGreaterThan(0);
  });

  it("gives each card a scorecard that agrees with it, with names and no ratings", () => {
    const { clock, lobby } = inLeague();
    pass(clock, lobby, 10_000);
    const cards = seen(lobby).league?.revealed ?? [];
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect(
        card.scorecard.innings.map((innings) => ({
          batting: innings.batting,
          runs: innings.runs,
          wickets: innings.wickets,
          legalBalls: innings.legalBalls,
        })),
      ).toEqual(card.innings);
      for (const innings of card.scorecard.innings) {
        expect(innings.batters.length).toBeGreaterThan(1);
        expect(innings.overs.length).toBeGreaterThan(0);
        for (const line of innings.batters) expect(line.name).not.toMatch(/^[a-z]-\d+$/);
      }
    }
    expect(JSON.stringify(cards)).not.toMatch(/"(batting|bowling|fielding|consistency|clutch)":\d/);
  });

  it("plays fourteen matches for every Franchise, and then stops", () => {
    const { clock, lobby } = inLeague();
    pass(clock, lobby, WHOLE_LEAGUE_MS);
    const revealed = seen(lobby).league?.revealed ?? [];
    expect(revealed).toHaveLength(70);
    for (const code of new Set(revealed.map((match) => match.home))) {
      expect(revealed.filter((match) => match.home === code || match.away === code)).toHaveLength(
        14,
      );
    }
    pass(clock, lobby, 10_000);
    expect(seen(lobby).league?.revealed).toHaveLength(70);
  });

  it("lets someone who was away catch up on exactly the cards they missed, in order", () => {
    const { clock, lobby } = inLeague();
    const before = seen(lobby, "a").seq;
    pass(clock, lobby, 20_000);
    const resume = lobby.connect("a", before);
    if (resume.kind !== "deltas") throw new Error("expected deltas");
    const numbers = resume.deltas.flatMap((delta) =>
      delta.type === "matchRevealed" ? [delta.match.number] : [],
    );
    expect(numbers).toEqual(numbers.map((_, index) => index + 1));
    expect(numbers.length).toBe(seen(lobby, "a").league?.revealed.length);
  });

  it("skips to the final table for everyone once a majority of the humans present have voted", () => {
    const { lobby } = inLeague();
    expect(lobby.send("a", { type: "voteSkip" }).ok).toBe(true);
    expect(seen(lobby).league).toMatchObject({ skipVotes: ["p1"] });
    expect(seen(lobby).league?.revealed.length).toBeLessThan(70);
    expect(lobby.send("b", { type: "voteSkip" }).ok).toBe(true);
    for (const viewer of ["a", "b"]) expect(seen(lobby, viewer).league?.revealed).toHaveLength(70);
  });

  it("does not count Bots or absent humans, so one present human can decide alone", () => {
    const { clock, lobby } = inLeague();
    clock.advance(20_000);
    lobby.connect("a");
    expect(lobby.send("a", { type: "voteSkip" }).ok).toBe(true);
    expect(seen(lobby).league?.revealed).toHaveLength(70);
  });

  it("drops the vote of someone who has gone away", () => {
    const { clock, lobby } = inLeague();
    expect(lobby.send("b", { type: "voteSkip" }).ok).toBe(true);
    clock.advance(20_000);
    lobby.connect("a");
    expect(seen(lobby).league?.revealed.length).toBeLessThan(70);
    expect(lobby.send("a", { type: "voteSkip" }).ok).toBe(true);
    expect(seen(lobby).league?.revealed).toHaveLength(70);
  });

  it("lets someone vote twice without counting twice", () => {
    const { lobby } = inLeague();
    lobby.send("a", { type: "voteSkip" });
    expect(lobby.send("a", { type: "voteSkip" }).ok).toBe(true);
    expect(seen(lobby).league?.skipVotes).toEqual(["p1"]);
    expect(seen(lobby).league?.revealed.length).toBeLessThan(70);
  });

  it("refuses a skip vote outside the League Phase and once the League is over", () => {
    const early = inPlayingXi();
    expect(early.lobby.send("a", { type: "voteSkip" })).toEqual({
      ok: false,
      error: "wrong_phase",
    });
    const { clock, lobby } = inLeague();
    pass(clock, lobby, WHOLE_LEAGUE_MS);
    expect(lobby.send("a", { type: "voteSkip" })).toEqual({ ok: false, error: "wrong_phase" });
  });

  it("shows everyone who reconnects every card they missed, in order, after a skip", () => {
    const { lobby } = inLeague();
    const before = seen(lobby, "a").seq;
    lobby.send("a", { type: "voteSkip" });
    lobby.send("b", { type: "voteSkip" });
    const resume = lobby.connect("a", before);
    if (resume.kind !== "deltas") throw new Error("expected deltas");
    const numbers = resume.deltas.flatMap((delta) =>
      delta.type === "matchRevealed" ? [delta.match.number] : [],
    );
    expect(numbers).toEqual(Array.from({ length: 70 }, (_, index) => index + 1));
  });
});
