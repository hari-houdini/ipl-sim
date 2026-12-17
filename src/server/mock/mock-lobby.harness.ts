import { expect } from "vitest";
import type { Snapshot } from "../protocol/protocol.schema";
import { FakeClock, MockLobby } from "./mock-lobby.adapter";

/** How often the test visits the Lobby while time passes, in milliseconds. */
export const VISIT_MS = 5000;
/** The Playing XI Deadline on Standard timing, in milliseconds. */
export const XI_DEADLINE_MS = 180_000;
/** How long the whole league takes to reveal, at the slowest, in milliseconds. */
export const WHOLE_LEAGUE_MS = 70 * 3000 + VISIT_MS;

/**
 * Reads what a viewer would see.
 *
 * @param lobby - The Lobby.
 * @param viewer - The session ID.
 * @returns The snapshot.
 */
export function seen(lobby: MockLobby, viewer = "a"): Snapshot {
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
export function pass(clock: FakeClock, lobby: MockLobby, ms: number) {
  for (let spent = 0; spent < ms; spent += VISIT_MS) {
    clock.advance(VISIT_MS);
    lobby.connect("a");
    lobby.connect("b");
  }
}

/**
 * Plays an Auction with nobody bidding until it ends (so everyone's Squad is auto-filled), then moves to the Playing XI.
 *
 * @param franchises - The Franchise codes the two humans (Hari, then Ann) Lock.
 * @param code - The Lobby code, which seeds the Auction and the matches.
 * @returns The clock and the Lobby at the start of the Playing XI.
 */
export function inPlayingXi(
  franchises: readonly [string, string] = ["CSK", "MI"],
  code = "ABC234",
) {
  const clock = new FakeClock();
  const lobby = new MockLobby(clock, code, "standard", () => 0);
  lobby.send("a", { type: "join", name: "Hari" });
  lobby.send("b", { type: "join", name: "Ann" });
  lobby.send("a", { type: "advance" });
  lobby.send("a", { type: "lock", franchise: franchises[0] });
  lobby.send("b", { type: "lock", franchise: franchises[1] });
  lobby.send("a", { type: "advance" });
  expect(lobby.send("a", { type: "advance" })).toEqual({ ok: false, error: "not_ready" });
  while (!seen(lobby).auction?.finished) pass(clock, lobby, 60_000);
  expect(lobby.send("b", { type: "advance" })).toEqual({ ok: false, error: "not_admin" });
  expect(lobby.send("a", { type: "advance" }).ok).toBe(true);
  return { clock, lobby };
}

/**
 * Lets everyone's XI be picked (the Deadline passes) and the Admin move on to the League Phase.
 *
 * @param franchises - The Franchise codes the two humans (Hari, then Ann) Lock.
 * @param code - The Lobby code, which seeds the Auction and the matches.
 * @returns The clock and the Lobby at the start of the League Phase.
 */
export function inLeague(franchises: readonly [string, string] = ["CSK", "MI"], code = "ABC234") {
  const { clock, lobby } = inPlayingXi(franchises, code);
  expect(lobby.send("a", { type: "advance" })).toEqual({ ok: false, error: "not_ready" });
  pass(clock, lobby, XI_DEADLINE_MS + VISIT_MS);
  expect(lobby.send("b", { type: "advance" })).toEqual({ ok: false, error: "not_admin" });
  expect(lobby.send("a", { type: "advance" }).ok).toBe(true);
  return { clock, lobby };
}
