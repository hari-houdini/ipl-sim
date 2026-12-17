import { describe, expect, it } from "vitest";
import { FRANCHISE_CODES } from "../protocol/franchise.const";
import { leagueTable, qualifiersOf } from "../protocol/league-table.service";
import type { MockLobby } from "./mock-lobby.adapter";
import { inLeague, pass, seen, WHOLE_LEAGUE_MS } from "./mock-lobby.harness";

/** How long the four Eliminators matches take if nobody skips, in milliseconds. */
const WHOLE_ELIMINATORS_MS = 4 * 20_000 + 5000;
/** How long the Lobby stays readable after the Awards, in milliseconds. */
const READ_ONLY_MS = 30 * 60_000;
/** A Lobby code where Hari (CSK) and Ann (MI) both finish outside the top four, so the bracket is settled silently. */
const NOBODY_QUALIFIES = "WNCD6E";

/**
 * Plays the League and the Eliminators to their end.
 *
 * @param code - The Lobby code.
 * @returns The clock and the Lobby with the Final won, still in the Eliminators.
 */
function afterEliminators(code = "ABC234") {
  const { clock, lobby } = inLeague(["CSK", "MI"], code);
  pass(clock, lobby, WHOLE_LEAGUE_MS);
  expect(lobby.send("a", { type: "advance" }).ok).toBe(true);
  pass(clock, lobby, WHOLE_ELIMINATORS_MS);
  return { clock, lobby };
}

/**
 * Plays everything up to the Awards.
 *
 * @param code - The Lobby code.
 * @returns The clock and the Lobby at the start of the Awards.
 */
function inAwards(code = "ABC234") {
  const { clock, lobby } = afterEliminators(code);
  expect(lobby.send("a", { type: "advance" }).ok).toBe(true);
  return { clock, lobby };
}

/**
 * Says who won the Final.
 *
 * @param lobby - The Lobby.
 * @returns The champion's Franchise code.
 */
function finalWinner(lobby: MockLobby): string | undefined {
  return seen(lobby).eliminators?.matches.find((match) => match.stage === "final")?.result?.winner;
}

describe("moving on to the Awards", () => {
  it("is refused while the Eliminators are still being played", () => {
    const { clock, lobby } = inLeague();
    pass(clock, lobby, WHOLE_LEAGUE_MS);
    lobby.send("a", { type: "advance" });
    pass(clock, lobby, 20_000);
    expect(lobby.send("a", { type: "advance" })).toEqual({ ok: false, error: "not_ready" });
  });

  it("is open to the Admin once the Final is won, and shows no Awards before", () => {
    const { lobby } = afterEliminators();
    expect(seen(lobby).awards).toBeNull();
    expect(lobby.send("b", { type: "advance" })).toEqual({ ok: false, error: "not_admin" });
    expect(lobby.send("a", { type: "advance" }).ok).toBe(true);
    expect(seen(lobby).phase).toBe("awards");
  });

  it("works the same when nobody qualified and the bracket was settled silently", () => {
    const { clock, lobby } = inLeague(["CSK", "MI"], NOBODY_QUALIFIES);
    pass(clock, lobby, WHOLE_LEAGUE_MS);
    expect(lobby.send("a", { type: "advance" }).ok).toBe(true);
    expect(lobby.send("a", { type: "advance" }).ok).toBe(true);
    expect(seen(lobby).awards?.champion).toBe(finalWinner(lobby));
  });

  it("has nothing after the Awards", () => {
    const { lobby } = inAwards();
    expect(lobby.send("a", { type: "advance" })).toEqual({ ok: false, error: "wrong_phase" });
  });
});

describe("the Awards", () => {
  it("name the champion, who won the Final", () => {
    const { lobby } = inAwards();
    const { awards } = seen(lobby);
    expect(awards?.champion).toBe(finalWinner(lobby));
    const table = leagueTable(FRANCHISE_CODES, seen(lobby).league?.revealed ?? []);
    expect(qualifiersOf(table)).toContain(awards?.champion);
  });

  it("are identical for every Participant", () => {
    const { lobby } = inAwards();
    expect(seen(lobby, "b").awards).toEqual(seen(lobby, "a").awards);
  });

  it("give each Cricketer Award a name, a Franchise and supporting figures", () => {
    const { awards } = seen(inAwards().lobby);
    for (const winner of [
      awards?.orangeCap,
      awards?.purpleCap,
      awards?.mostValuable,
      awards?.emerging,
      awards?.bestBuy,
    ]) {
      expect(winner?.name).toMatch(/\S/);
      expect(FRANCHISE_CODES).toContain(winner?.franchise);
      expect(Number.isFinite(winner?.value)).toBe(true);
    }
    expect(awards?.orangeCap?.value).toBe(awards?.orangeCap?.runs);
    expect(awards?.purpleCap?.value).toBe(awards?.purpleCap?.wickets);
    expect(awards?.orangeCap?.runs ?? 0).toBeGreaterThan(0);
    expect(awards?.purpleCap?.wickets ?? 0).toBeGreaterThan(0);
  });

  it("give the Lobby award to a Franchise with its value for money", () => {
    const { awards } = seen(inAwards().lobby);
    expect(FRANCHISE_CODES).toContain(awards?.squadValue?.franchise);
    expect(Number.isFinite(awards?.squadValue?.value)).toBe(true);
  });

  it("never show an id or a hidden rating", () => {
    const text = JSON.stringify(seen(inAwards().lobby).awards);
    expect(text).not.toMatch(/playerId|batting"|bowling"|fielding|consistency|clutch/);
  });

  it("only crown a real Emerging Cricketer: an Uncapped Indian", () => {
    const { lobby } = inAwards();
    const view = seen(lobby);
    const squads = view.participants.flatMap((person) =>
      person.squad.map((entry) => entry.cricketer),
    );
    const emerging = squads.find((cricketer) => cricketer.name === view.awards?.emerging?.name);
    expect(emerging).toMatchObject({ capped: false, country: "India" });
  });
});

describe("the read-only period after the Awards", () => {
  it("counts down thirty minutes on the Deadline", () => {
    const { clock, lobby } = inAwards();
    expect(seen(lobby).deadlineAt).toBe(clock.now() + READ_ONLY_MS);
  });

  it("keeps the Lobby readable until the thirty minutes are up, then ends it for everyone", () => {
    const { clock, lobby } = inAwards();
    pass(clock, lobby, READ_ONLY_MS - 10_000);
    expect(lobby.connect("a").kind).toBe("snapshot");
    clock.advance(20_000);
    expect(lobby.connect("a").kind).toBe("ended");
    expect(lobby.connect("b").kind).toBe("ended");
  });
});
