import { describe, expect, it } from "vitest";
import type { Delta, Snapshot } from "../server/protocol/protocol.schema";
import { applyDeltas, describeChanges } from "./lobby-view.service";

/** A Lobby with an Admin and one friend, as the friend would see it. */
const base: Snapshot = {
  v: 1,
  seq: 2,
  code: "ABC234",
  timing: "standard",
  capacity: 10,
  deadlineAt: null,
  serverNow: 0,
  auction: null,
  you: "ann",
  phase: "lobby",
  participants: [
    {
      id: "host",
      name: "Hari",
      franchise: null,
      locked: false,
      isAdmin: true,
      isBot: false,
      purseLakh: 10_000,
      squadSize: 0,
    },
    {
      id: "ann",
      name: "Ann",
      franchise: null,
      locked: false,
      isAdmin: false,
      isBot: false,
      purseLakh: 10_000,
      squadSize: 0,
    },
  ],
};

/**
 * Builds a delta for tests.
 *
 * @param seq - Its sequence number.
 * @param rest - The rest of the delta.
 * @returns The delta.
 */
const delta = (seq: number, rest: Record<string, unknown>) => ({ seq, at: 0, ...rest }) as Delta;

describe("Franchise announcements", () => {
  it("says who locked and unlocked", () => {
    expect(
      describeChanges(base, [
        delta(3, { type: "locked", id: "ann", franchise: "MI" }),
        delta(4, { type: "unlocked", id: "ann" }),
      ]),
    ).toBe("Ann locked MI. Ann unlocked.");
  });

  it("sums up the Bots joining in one sentence, not one per Bot", () => {
    const bot = (id: string, franchise: string) =>
      delta(3, {
        type: "joined",
        participant: {
          id,
          name: `${franchise} Bot`,
          franchise,
          locked: true,
          isAdmin: false,
          isBot: true,
          purseLakh: 10_000,
          squadSize: 0,
        },
      });
    expect(describeChanges(base, [bot("p3", "DC"), bot("p4", "GT"), bot("p5", "RR")])).toBe(
      "3 Bots took the remaining Franchises.",
    );
    expect(describeChanges(base, [bot("p3", "DC")])).toBe("1 Bot took the remaining Franchises.");
  });
});

describe("presence changes", () => {
  it("marks a Participant as a Bot when one takes over, and says so", () => {
    const deltas = [delta(3, { type: "botTookOver", id: "ann" })];
    const next = applyDeltas(base, deltas);
    expect(next?.participants.find((person) => person.id === "ann")?.isBot).toBe(true);
    expect(next?.participants.find((person) => person.id === "host")?.isBot).toBe(false);
    expect(describeChanges(base, deltas)).toBe("Ann left, and a Bot took over their Franchise.");
  });

  it("announces who the new Admin is after a handover", () => {
    expect(describeChanges(base, [delta(3, { type: "adminChanged", id: "ann" })])).toBe(
      "Ann is now the Admin.",
    );
  });
});

describe("applying deltas to a snapshot", () => {
  it("adds a Participant who joined", () => {
    const next = applyDeltas(base, [
      delta(3, {
        type: "joined",
        participant: {
          id: "bo",
          name: "Bo",
          franchise: null,
          locked: false,
          isAdmin: false,
          isBot: false,
          purseLakh: 10_000,
          squadSize: 0,
        },
      }),
    ]);
    expect(next?.participants.map((person) => person.name)).toEqual(["Hari", "Ann", "Bo"]);
    expect(next?.seq).toBe(3);
  });

  it("drops a Participant who left or was removed, and passes on the Admin role", () => {
    const next = applyDeltas(base, [
      delta(3, { type: "left", id: "host" }),
      delta(4, { type: "adminChanged", id: "ann" }),
    ]);
    expect(next?.participants).toMatchObject([{ id: "ann", isAdmin: true }]);
    const removed = applyDeltas(base, [delta(3, { type: "removed", id: "ann" })]);
    expect(removed?.participants.map((person) => person.id)).toEqual(["host"]);
  });

  it("follows Locks, Unlocks and Phase changes", () => {
    const next = applyDeltas(base, [
      {
        ...delta(3, { type: "phase", phase: "franchise-selection", deadlineAt: 90_000 }),
        at: 5_000,
      },
      delta(4, { type: "locked", id: "ann", franchise: "MI" }),
      delta(5, { type: "unlocked", id: "ann" }),
      delta(6, { type: "locked", id: "host", franchise: "CSK" }),
    ]);
    expect(next?.phase).toBe("franchise-selection");
    expect(next?.deadlineAt).toBe(90_000);
    // The countdown must start from when the Phase changed, not from the older snapshot.
    expect(next?.serverNow).toBe(5_000);
    expect(next?.participants).toMatchObject([
      { id: "host", franchise: "CSK", locked: true },
      { id: "ann", franchise: null, locked: false },
    ]);
  });

  it("ignores events it has already seen", () => {
    expect(applyDeltas(base, [delta(2, { type: "left", id: "host" })])).toEqual(base);
  });

  it("asks for a fresh snapshot (null) when an event is missing", () => {
    expect(applyDeltas(base, [delta(4, { type: "left", id: "host" })])).toBeNull();
  });
});

describe("describing changes for a screen reader", () => {
  it("names who joined, left or was removed, using names from before the change", () => {
    const deltas = [
      delta(3, {
        type: "joined",
        participant: {
          id: "bo",
          name: "Bo",
          franchise: null,
          locked: false,
          isAdmin: false,
          isBot: false,
          purseLakh: 10_000,
          squadSize: 0,
        },
      }),
      delta(4, { type: "removed", id: "ann" }),
      delta(5, { type: "left", id: "host" }),
      delta(6, { type: "adminChanged", id: "bo" }),
    ];
    expect(describeChanges(base, deltas)).toBe(
      "Bo joined. Ann was removed by the Admin. Hari left. Bo is now the Admin.",
    );
  });

  it("says nothing for changes it does not announce", () => {
    expect(
      describeChanges(base, [
        delta(3, { type: "phase", phase: "franchise-selection", deadlineAt: 90_000 }),
      ]),
    ).toBe("");
  });
});
