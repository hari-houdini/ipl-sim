import { describe, expect, it } from "vitest";
import type { Snapshot } from "../server/protocol/protocol.schema";
import { advanceBlockReason } from "./advance-rule.service";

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
