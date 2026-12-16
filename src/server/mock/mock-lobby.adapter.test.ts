import { describe, expect, it } from "vitest";
import { runLobbyContract } from "../protocol/lobby-contract.harness";
import { FakeClock, MockLobby } from "./mock-lobby.adapter";

runLobbyContract("mock adapter", () => new MockLobby(new FakeClock()));

describe("golden scenario", () => {
  it("replays identically on a fake clock", () => {
    /**
     * Plays the same short Lobby scenario on a fresh fake clock.
     *
     * @returns What Participant `a` would see on connecting.
     */
    const play = () => {
      const clock = new FakeClock();
      const lobby = new MockLobby(clock);
      lobby.send("a", { type: "join", name: "Hari" });
      clock.advance(1000);
      lobby.send("b", { type: "join", name: "Ann" });
      clock.advance(1000);
      lobby.send("a", { type: "advance" });
      clock.advance(500);
      lobby.send("b", { type: "lock", franchise: "MI" });
      lobby.send("a", { type: "lock", franchise: "CSK" });
      lobby.send("b", { type: "unlock" });
      lobby.send("a", { type: "advance" });
      return lobby.connect("a", 0);
    };
    const first = play();
    expect(play()).toEqual(first);
    if (first.kind !== "deltas") throw new Error("expected deltas");
    expect(first.deltas[3]).toEqual({
      seq: 4,
      at: 2500,
      type: "locked",
      id: "p2",
      franchise: "MI",
    });
    expect(first.deltas[0]).toEqual({
      seq: 1,
      at: 0,
      type: "joined",
      participant: { id: "p1", name: "Hari", franchise: null, locked: false, isAdmin: true },
    });
    expect(first.deltas.map((delta) => [delta.seq, delta.at, delta.type])).toEqual([
      [1, 0, "joined"],
      [2, 1000, "joined"],
      [3, 2000, "phase"],
      [4, 2500, "locked"],
      [5, 2500, "locked"],
      [6, 2500, "unlocked"],
      [7, 2500, "phase"],
    ]);
  });
});

describe("rejected commands", () => {
  /**
   * Makes a Lobby where Hari has already joined as Participant `a`.
   *
   * @returns The new Lobby.
   */
  const lobbyWithHari = () => {
    const lobby = new MockLobby(new FakeClock());
    lobby.send("a", { type: "join", name: "Hari" });
    return lobby;
  };

  it("rejects a second join by the same Participant", () => {
    expect(lobbyWithHari().send("a", { type: "join", name: "Hari2" })).toEqual({
      ok: false,
      error: "already_joined",
    });
  });

  it("rejects a name another Participant already uses, ignoring case", () => {
    expect(lobbyWithHari().send("b", { type: "join", name: "hari" })).toEqual({
      ok: false,
      error: "name_taken",
    });
  });

  it("rejects joining after the Lobby phase has ended", () => {
    const lobby = lobbyWithHari();
    lobby.send("a", { type: "advance" });
    expect(lobby.send("b", { type: "join", name: "Ann" })).toEqual({
      ok: false,
      error: "lobby_started",
    });
  });

  it("rejects commands that later phases will handle", () => {
    expect(lobbyWithHari().send("a", { type: "voteSkip" })).toEqual({
      ok: false,
      error: "wrong_phase",
    });
  });

  it("rejects a command with the wrong shape", () => {
    expect(lobbyWithHari().send("a", { type: "nonsense" })).toEqual({
      ok: false,
      error: "invalid_command",
    });
  });
});
