import { describe, expect, it } from "vitest";
import { runLobbyContract } from "../protocol/lobby-contract.harness";
import { RECONNECT_GRACE_MS } from "../protocol/lobby-limits.const";
import { FakeClock, MockLobby, RealClock } from "./mock-lobby.adapter";

/** How often the pretend browsers poll while time passes (well inside the grace period). */
const POLL_STEP_MS = 30_000;

/**
 * Lets time pass while some viewers stay connected, as their polling would, so they are not replaced by Bots.
 *
 * @param clock - The clock.
 * @param lobby - The Lobby.
 * @param viewers - Who stays connected.
 * @param ms - How long to run.
 */
function stayConnected(clock: FakeClock, lobby: MockLobby, viewers: string[], ms: number) {
  for (let waited = 0; waited < ms; waited += POLL_STEP_MS) {
    clock.advance(Math.min(POLL_STEP_MS, ms - waited));
    for (const viewer of viewers) lobby.connect(viewer);
  }
}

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
      const lobby = new MockLobby(clock, "MOCK22", "standard", () => 0);
      lobby.send("a", { type: "join", name: "Hari" });
      clock.advance(1000);
      lobby.send("b", { type: "join", name: "Ann" });
      clock.advance(1000);
      lobby.send("a", { type: "advance" });
      clock.advance(500);
      lobby.send("b", { type: "lock", franchise: "MI" });
      lobby.send("a", { type: "lock", franchise: "CSK" });
      lobby.send("b", { type: "unlock" });
      // b has not Locked, so the Admin may only move on once the 90 s Deadline has passed (and b is then given a Franchise).
      stayConnected(clock, lobby, ["a", "b"], 90_000);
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
      participant: {
        id: "p1",
        name: "Hari",
        franchise: null,
        locked: false,
        isAdmin: true,
        isBot: false,
        purseLakh: 10_000,
        squad: [],
        xiLocked: false,
      },
    });
    expect(first.deltas.map((delta) => [delta.seq, delta.at, delta.type])).toEqual([
      [1, 0, "joined"],
      [2, 1000, "joined"],
      [3, 2000, "phase"],
      [4, 2500, "locked"],
      [5, 2500, "locked"],
      [6, 2500, "unlocked"],
      // The Deadline passes: Ann is given a random free Franchise, then eight Bots claim the rest.
      [7, 92_500, "locked"],
      ...[8, 9, 10, 11, 12, 13, 14, 15].map((seq) => [seq, 92_500, "joined"]),
      [16, 92_500, "phase"],
      [17, 92_500, "lotOpened"],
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

describe("Deadlines", () => {
  /**
   * Starts a Lobby in Franchise selection with two people, one of whom has Locked.
   *
   * @param timing - Standard or Relaxed.
   * @returns The clock and the Lobby.
   */
  function inSelection(timing: "standard" | "relaxed") {
    const clock = new FakeClock();
    clock.advance(5_000);
    const lobby = new MockLobby(clock, "ABC234", timing);
    lobby.send("a", { type: "join", name: "Hari" });
    lobby.send("b", { type: "join", name: "Ann" });
    lobby.send("a", { type: "advance" });
    lobby.send("a", { type: "lock", franchise: "MI" });
    return { clock, lobby };
  }

  /**
   * Reads the snapshot a viewer would get.
   *
   * @param lobby - The Lobby.
   * @returns The snapshot.
   */
  function snapshotOf(lobby: MockLobby) {
    const view = lobby.connect("a");
    if (view.kind !== "snapshot") throw new Error("expected snapshot");
    return view.snapshot;
  }

  it("lasts 90 seconds on Standard and 180 on Relaxed, counted from entering the stage", () => {
    expect(snapshotOf(inSelection("standard").lobby)).toMatchObject({
      deadlineAt: 95_000,
      serverNow: 5_000,
    });
    expect(snapshotOf(inSelection("relaxed").lobby).deadlineAt).toBe(185_000);
  });

  it("never moves the Lobby on by itself, however late it gets", () => {
    const { clock, lobby } = inSelection("standard");
    stayConnected(clock, lobby, ["a", "b"], 3_000_000);
    expect(snapshotOf(lobby).phase).toBe("franchise-selection");
  });

  it("lets the Admin move on after the Deadline even when someone has not Locked", () => {
    const { clock, lobby } = inSelection("standard");
    expect(lobby.send("a", { type: "advance" })).toEqual({ ok: false, error: "not_ready" });
    stayConnected(clock, lobby, ["a", "b"], 90_000);
    expect(lobby.send("a", { type: "advance" }).ok).toBe(true);
    expect(snapshotOf(lobby)).toMatchObject({ phase: "auction", deadlineAt: null });
  });

  it("reads the real time when given the real clock", () => {
    expect(Math.abs(new RealClock().now() - Date.now())).toBeLessThan(1000);
  });
});

describe("Presence", () => {
  const grace = RECONNECT_GRACE_MS;

  /**
   * Starts a started game (Franchise selection) with Hari (Admin), Ann and Bo.
   *
   * @returns The clock and the Lobby.
   */
  function started() {
    const clock = new FakeClock();
    const lobby = new MockLobby(clock, "ABC234");
    lobby.send("a", { type: "join", name: "Hari" });
    lobby.send("b", { type: "join", name: "Ann" });
    lobby.send("c", { type: "join", name: "Bo" });
    lobby.send("a", { type: "advance" });
    return { clock, lobby };
  }

  /**
   * Reads the snapshot a viewer would get.
   *
   * @param lobby - The Lobby.
   * @param viewer - The session ID.
   * @returns The snapshot.
   */
  function seen(lobby: MockLobby, viewer: string) {
    const view = lobby.connect(viewer);
    if (view.kind !== "snapshot") throw new Error(`expected snapshot, got ${view.kind}`);
    return view.snapshot;
  }

  it("a refresh or brief drop within the grace period restores the same Participant and state", () => {
    const { clock, lobby } = started();
    lobby.send("b", { type: "lock", franchise: "MI" });
    const before = seen(lobby, "b");
    clock.advance(grace - 1);
    const after = seen(lobby, "b");
    expect(after.you).toBe(before.you);
    expect(after.participants.find((person) => person.id === after.you)).toMatchObject({
      name: "Ann",
      franchise: "MI",
      locked: true,
      isBot: false,
    });
  });

  it("after the grace period a Bot takes over their place and they cannot come back", () => {
    const { clock, lobby } = started();
    lobby.send("b", { type: "lock", franchise: "MI" });
    stayConnected(clock, lobby, ["a", "c"], grace + POLL_STEP_MS);
    const view = seen(lobby, "a");
    expect(view.participants.find((person) => person.name === "Ann")).toMatchObject({
      isBot: true,
      franchise: "MI",
      locked: true,
    });
    expect(lobby.connect("b")).toEqual({ kind: "replaced" });
    expect(lobby.send("b", { type: "unlock" })).toEqual({ ok: false, error: "replaced" });
    expect(lobby.send("b", { type: "join", name: "Ann" })).toEqual({
      ok: false,
      error: "replaced",
    });
    const resume = lobby.connect("a", 4);
    expect(resume.kind === "deltas" && resume.deltas.map((delta) => delta.type)).toContain(
      "botTookOver",
    );
  });

  it("an explicit Leave after the game starts hands their place to a Bot straight away", () => {
    const { lobby } = started();
    expect(lobby.send("c", { type: "leave" }).ok).toBe(true);
    expect(seen(lobby, "a").participants.find((person) => person.name === "Bo")?.isBot).toBe(true);
    expect(lobby.connect("c")).toEqual({ kind: "replaced" });
  });

  it("before the game starts, leaving or dropping just frees the place, and people may rejoin", () => {
    const clock = new FakeClock();
    const lobby = new MockLobby(clock, "ABC234");
    lobby.send("a", { type: "join", name: "Hari" });
    lobby.send("b", { type: "join", name: "Ann" });
    stayConnected(clock, lobby, ["a"], grace + POLL_STEP_MS);
    expect(seen(lobby, "a").participants.map((person) => person.name)).toEqual(["Hari"]);
    expect(lobby.send("b", { type: "join", name: "Ann" }).ok).toBe(true);
  });

  it("passes the Admin role to another human, never to a Bot, and says so", () => {
    const { lobby } = started();
    lobby.send("a", { type: "leave" });
    const view = seen(lobby, "b");
    expect(view.participants.find((person) => person.isAdmin)?.name).toBe("Ann");
    expect(view.participants.filter((person) => person.isAdmin)).toHaveLength(1);
    lobby.send("b", { type: "leave" });
    expect(seen(lobby, "c").participants.find((person) => person.isAdmin)?.name).toBe("Bo");
  });

  it("does not make the Admin wait for Bots to Lock", () => {
    const { lobby } = started();
    lobby.send("a", { type: "lock", franchise: "MI" });
    lobby.send("b", { type: "leave" });
    lobby.send("c", { type: "leave" });
    // Both leavers are Bots now and have not Locked; the one human has.
    expect(lobby.send("a", { type: "advance" }).ok).toBe(true);
  });

  it("ends the Lobby when no humans remain, but still tells each leaver a Bot took over", () => {
    const { lobby } = started();
    lobby.send("b", { type: "leave" });
    lobby.send("c", { type: "leave" });
    expect(lobby.send("a", { type: "leave" }).ok).toBe(true);
    expect(lobby.connect("a")).toEqual({ kind: "replaced" });
    expect(lobby.connect("stranger")).toEqual({ kind: "ended" });
    expect(lobby.send("stranger", { type: "join", name: "Zed" })).toEqual({
      ok: false,
      error: "lobby_ended",
    });
  });

  it("ends the Lobby when every human has been away for longer than the grace period", () => {
    const { clock, lobby } = started();
    clock.advance(grace + 1);
    // Coming back this late is too late: everyone has already been replaced by Bots.
    expect(lobby.connect("stranger")).toEqual({ kind: "ended" });
  });
});

describe("Franchise selection", () => {
  /**
   * Starts Franchise selection with Hari (Admin), Ann and Bo.
   *
   * @param random - Picks the random Franchise for anyone who misses the Deadline (a number from 0 up to but not including 1).
   * @returns The clock and the Lobby.
   */
  function selecting(random: () => number = () => 0) {
    const clock = new FakeClock();
    const lobby = new MockLobby(clock, "ABC234", "standard", random);
    lobby.send("a", { type: "join", name: "Hari" });
    lobby.send("b", { type: "join", name: "Ann" });
    lobby.send("c", { type: "join", name: "Bo" });
    lobby.send("a", { type: "advance" });
    return { clock, lobby };
  }

  /**
   * Reads the snapshot a viewer would get.
   *
   * @param lobby - The Lobby.
   * @returns The snapshot as seen by Hari.
   */
  function hariSees(lobby: MockLobby) {
    const view = lobby.connect("a");
    if (view.kind !== "snapshot") throw new Error("expected snapshot");
    return view.snapshot;
  }

  it("refuses a Franchise that is not one of the ten", () => {
    const { lobby } = selecting();
    expect(lobby.send("a", { type: "lock", franchise: "ZZZ" })).toEqual({
      ok: false,
      error: "invalid_command",
    });
  });

  it("gives anyone who missed the Deadline a random free Franchise", () => {
    const first = selecting(() => 0);
    first.lobby.send("a", { type: "lock", franchise: "CSK" });
    stayConnected(first.clock, first.lobby, ["a", "b", "c"], 91_000);
    const byName = (name: string) =>
      hariSees(first.lobby).participants.find((person) => person.name === name);
    expect(byName("Hari")).toMatchObject({ franchise: "CSK", locked: true });
    // With the first free choice, Ann gets the first free one (MI) and Bo the next (RCB).
    expect(byName("Ann")).toMatchObject({ franchise: "MI", locked: true });
    expect(byName("Bo")).toMatchObject({ franchise: "RCB", locked: true });

    const last = selecting(() => 0.999);
    last.lobby.send("a", { type: "lock", franchise: "CSK" });
    stayConnected(last.clock, last.lobby, ["a", "b", "c"], 91_000);
    const names = hariSees(last.lobby).participants.map((person) => [
      person.name,
      person.franchise,
    ]);
    expect(names).toContainEqual(["Ann", "LSG"]);
    expect(names).toContainEqual(["Bo", "GT"]);
  });

  it("lets Bots claim the rest only after every human has Locked, so there are always ten", () => {
    const { clock, lobby } = selecting();
    stayConnected(clock, lobby, ["a", "b", "c"], 91_000);
    const view = hariSees(lobby);
    expect(view.participants).toHaveLength(10);
    expect(new Set(view.participants.map((person) => person.franchise)).size).toBe(10);
    const bots = view.participants.filter((person) => person.isBot);
    expect(bots).toHaveLength(7);
    expect(bots.every((bot) => bot.locked && bot.franchise !== null)).toBe(true);
    expect(bots[0].name).toMatch(/Bot/);
    // Humans were settled first, then Bots.
    const order = view.participants.map((person) => person.isBot);
    expect(order.indexOf(true)).toBe(3);
    expect(view.phase).toBe("franchise-selection");
  });

  it("also fills the Bots when the Admin moves on early because every human has Locked", () => {
    const { lobby } = selecting();
    lobby.send("a", { type: "lock", franchise: "CSK" });
    lobby.send("b", { type: "lock", franchise: "MI" });
    lobby.send("c", { type: "lock", franchise: "RCB" });
    expect(lobby.send("a", { type: "advance" }).ok).toBe(true);
    const view = hariSees(lobby);
    expect(view.phase).toBe("auction");
    expect(view.participants).toHaveLength(10);
    expect(view.participants.filter((person) => person.isBot)).toHaveLength(7);
  });

  it("gives a Bot that took over before Locking a Franchise too", () => {
    const { clock, lobby } = selecting();
    lobby.send("c", { type: "leave" });
    stayConnected(clock, lobby, ["a", "b"], 91_000);
    const view = hariSees(lobby);
    expect(view.participants.find((person) => person.name === "Bo")).toMatchObject({
      isBot: true,
      locked: true,
    });
    expect(new Set(view.participants.map((person) => person.franchise)).size).toBe(10);
  });

  it("makes Franchises final after the Deadline", () => {
    const { clock, lobby } = selecting();
    lobby.send("a", { type: "lock", franchise: "CSK" });
    stayConnected(clock, lobby, ["a", "b", "c"], 91_000);
    expect(lobby.send("a", { type: "unlock" })).toEqual({ ok: false, error: "too_late" });
    expect(lobby.send("a", { type: "lock", franchise: "MI" })).toEqual({
      ok: false,
      error: "too_late",
    });
  });

  it("does not hand out Franchises before the Deadline", () => {
    const { clock, lobby } = selecting();
    stayConnected(clock, lobby, ["a", "b", "c"], 60_000);
    expect(hariSees(lobby).participants.filter((person) => person.locked)).toHaveLength(0);
  });
});
