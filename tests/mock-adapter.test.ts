import { describe, expect, it } from "vitest";
import { FakeClock, MockLobby } from "../src/server/mock/mock-adapter";
import { runLobbyContract } from "./contract/lobby-contract";

runLobbyContract("mock adapter", () => new MockLobby(new FakeClock()));

describe("golden scenario", () => {
  it("replays identically on a fake clock", () => {
    const play = () => {
      const clock = new FakeClock();
      const l = new MockLobby(clock);
      l.send("a", { type: "join", name: "Hari" });
      clock.advance(1000);
      l.send("b", { type: "join", name: "Ann" });
      clock.advance(1000);
      l.send("a", { type: "advance" });
      clock.advance(500);
      l.send("b", { type: "lock", franchise: "MI" });
      l.send("a", { type: "lock", franchise: "CSK" });
      l.send("b", { type: "unlock" });
      l.send("a", { type: "advance" });
      return l.connect("a", 0);
    };
    const first = play();
    expect(play()).toEqual(first);
    if (first.kind !== "deltas") throw new Error("expected deltas");
    expect(first.deltas.map((d) => [d.seq, d.at, d.type])).toEqual([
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
