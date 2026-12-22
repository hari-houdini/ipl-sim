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
  yourXi: null,
  league: null,
  eliminators: null,
  awards: null,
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
      squad: [],
      xiLocked: false,
    },
    {
      id: "ann",
      name: "Ann",
      franchise: null,
      locked: false,
      isAdmin: false,
      isBot: false,
      purseLakh: 10_000,
      squad: [],
      xiLocked: false,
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
          squad: [],
          xiLocked: false,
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
          squad: [],
          xiLocked: false,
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
          squad: [],
          xiLocked: false,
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

/** A Cricketer for the Auction tests. */
const batter = {
  id: "c-1",
  name: "Fixture Cricketer 1",
  role: "Batter" as const,
  country: "India",
  capped: true,
  basePriceLakh: 200,
  overall: 95,
};

/** A Lobby in the Auction, with the Lot on the block. */
const inAuction: Snapshot = {
  ...base,
  phase: "auction",
  auction: {
    lot: null,
    lotsDone: 0,
    lotsTotal: 24,
    finished: false,
    lastResult: null,
    upcoming: [],
  },
};

describe("the Auction as it unfolds", () => {
  it("shows the next Lots in the queue when a Lot opens", () => {
    const upcoming = [{ cricketer: { ...batter, id: "c-2" }, set: "Capped" as const }];
    const lot = {
      lot: 1,
      cricketer: batter,
      set: "Marquee" as const,
      opensAt: 3000,
      endsAt: 18_000,
      currentBidLakh: null,
      leaderId: null,
      nextBidLakh: 200,
    };
    const next = applyDeltas(inAuction, [delta(3, { type: "lotOpened", lot, upcoming })]);
    expect(next?.auction?.lot?.set).toBe("Marquee");
    expect(next?.auction?.upcoming).toEqual(upcoming);
  });

  it("puts a sold Cricketer in the winner's Squad and takes the price from their Purse", () => {
    const next = applyDeltas(inAuction, [
      delta(3, {
        type: "lotClosed",
        lot: 1,
        cricketerName: batter.name,
        cricketer: batter,
        winnerId: "ann",
        amountLakh: 250,
      }),
    ]);
    const ann = next?.participants.find((person) => person.id === "ann");
    expect(ann).toMatchObject({ purseLakh: 9750 });
    expect(ann?.squad).toHaveLength(1);
    expect(ann?.squad).toEqual([{ cricketer: batter, priceLakh: 250, autoFilled: false }]);
    expect(next?.auction?.lastResult).toMatchObject({ winnerId: "ann", amountLakh: 250 });
  });

  it("marks Cricketers the server handed out at the end as auto-filled", () => {
    const next = applyDeltas(inAuction, [
      delta(3, { type: "autoFilled", participantId: "host", cricketer: batter, priceLakh: 200 }),
    ]);
    const host = next?.participants.find((person) => person.id === "host");
    expect(host).toMatchObject({ purseLakh: 9800 });
    expect(host?.squad[0].autoFilled).toBe(true);
  });

  it("sums up an auto-fill in one sentence", () => {
    const fill = (seq: number, id: string) =>
      delta(seq, { type: "autoFilled", participantId: id, cricketer: batter, priceLakh: 200 });
    expect(describeChanges(inAuction, [fill(3, "host"), fill(4, "ann"), fill(5, "ann")])).toBe(
      "3 Squad places were filled from unsold Cricketers.",
    );
  });

  it("names the Set when a Lot opens", () => {
    const lot = {
      lot: 25,
      cricketer: batter,
      set: "Accelerated round" as const,
      opensAt: 0,
      endsAt: 0,
      currentBidLakh: null,
      leaderId: null,
      nextBidLakh: 200,
    };
    expect(describeChanges(inAuction, [delta(3, { type: "lotOpened", lot, upcoming: [] })])).toBe(
      "Now on the block (Accelerated round): Fixture Cricketer 1, Batter, base price ₹2 crore.",
    );
  });
});

describe("the Playing XI as it is Locked", () => {
  const inXi: Snapshot = { ...base, phase: "playing-xi" };

  it("marks a Participant as Locked or Unlocked", () => {
    const locked = applyDeltas(inXi, [delta(3, { type: "xiLocked", id: "host", auto: false })]);
    expect(locked?.participants.find((person) => person.id === "host")?.xiLocked).toBe(true);
    const unlocked = applyDeltas(locked ?? inXi, [delta(4, { type: "xiUnlocked", id: "host" })]);
    expect(unlocked?.participants.find((person) => person.id === "host")?.xiLocked).toBe(false);
  });

  it("asks for a fresh snapshot when your own XI is Locked, because the contents are private", () => {
    expect(applyDeltas(inXi, [delta(3, { type: "xiLocked", id: "ann", auto: true })])).toBeNull();
  });

  it("marks your own XI as Unlocked but keeps what you had chosen", () => {
    const mine = { xi: ["c1"], impactPlayer: "c2", captain: "c1", viceCaptain: "c3", locked: true };
    const next = applyDeltas({ ...inXi, yourXi: mine }, [
      delta(3, { type: "xiUnlocked", id: "ann" }),
    ]);
    expect(next?.yourXi).toEqual({ ...mine, locked: false });
  });

  it("announces other people's Locks and Unlocks, and sums up the automatic picks", () => {
    expect(describeChanges(inXi, [delta(3, { type: "xiLocked", id: "host", auto: false })])).toBe(
      "Hari locked their Playing XI.",
    );
    expect(describeChanges(inXi, [delta(3, { type: "xiUnlocked", id: "host" })])).toBe(
      "Hari unlocked their Playing XI.",
    );
    expect(
      describeChanges(inXi, [
        delta(3, { type: "xiLocked", id: "host", auto: true }),
        delta(4, { type: "xiLocked", id: "ann", auto: true }),
      ]),
    ).toBe("2 Playing XIs were picked automatically at the Deadline.");
  });
});

describe("the League Phase as cards are revealed", () => {
  const card = {
    number: 1,
    home: "CSK",
    away: "MI",
    venue: "Ground",
    pitchHint: "Flat.",
    toss: { winner: "home" as const, decision: "bat" as const },
    innings: [],
    winner: "away" as const,
    margin: { kind: "runs" as const, value: 3 },
    superOverRounds: 0,
    decidedByCoin: false,
    manOfTheMatch: "Star",
    scorecard: { innings: [] },
  };
  const inLeague: Snapshot = {
    ...base,
    phase: "league",
    league: { matchesTotal: 70, revealed: [], skipVotes: [] },
  };

  it("adds each card to the League and announces the winner", () => {
    const deltas = [delta(3, { type: "matchRevealed", match: card })];
    const next = applyDeltas(inLeague, deltas);
    expect(next?.league?.revealed).toEqual([card]);
    expect(next?.league?.matchesTotal).toBe(70);
    expect(describeChanges(inLeague, deltas)).toBe(
      "Match 1: MI won by 3 runs. Man of the Match: Star.",
    );
  });

  it("starts a League from the first card when none was known", () => {
    const next = applyDeltas({ ...base, phase: "league" }, [
      delta(3, { type: "matchRevealed", match: card }),
    ]);
    expect(next?.league?.revealed).toHaveLength(1);
  });

  it("records a skip vote and announces it", () => {
    const deltas = [delta(3, { type: "skipVoted", id: "p2" })];
    const next = applyDeltas(inLeague, deltas);
    expect(next?.league?.skipVotes).toEqual(["p2"]);
    expect(next?.league?.revealed).toEqual([]);
    expect(describeChanges(inLeague, deltas)).toContain("voted to skip");
  });

  it("sums up a long run of cards, such as after a skip, in one sentence", () => {
    const deltas = Array.from({ length: 20 }, (_, index) =>
      delta(3 + index, { type: "matchRevealed", match: { ...card, number: index + 1 } }),
    );
    expect(describeChanges(inLeague, deltas)).toBe("20 matches were played.");
  });
});

describe("the Eliminators", () => {
  const inEliminators: Snapshot = { ...base, phase: "eliminators" };
  const started = delta(3, {
    type: "eliminatorStarted",
    number: 1,
    stage: "qualifier-1",
    home: "MI",
    away: "RR",
  });

  it("opens a match from the first start announcement and announces it", () => {
    const next = applyDeltas(inEliminators, [started]);
    expect(next?.eliminators?.matches).toEqual([
      {
        number: 1,
        stage: "qualifier-1",
        home: "MI",
        away: "RR",
        events: [],
        result: null,
        skipVotes: [],
      },
    ]);
    expect(describeChanges(inEliminators, [started])).toBe("Qualifier 1 begins: MI against RR.");
  });

  it("adds each event to its match and reads it out", () => {
    const event = {
      kind: "milestone" as const,
      innings: 1,
      over: 8,
      team: "MI",
      name: "Ann Star",
      runs: 50,
      balls: 31,
    };
    const deltas = [started, delta(4, { type: "eliminatorEvent", number: 1, event })];
    expect(applyDeltas(inEliminators, deltas)?.eliminators?.matches[0].events).toEqual([event]);
    expect(describeChanges(inEliminators, deltas)).toContain(
      "Ann Star (MI) reaches 50 off 31 balls.",
    );
  });

  it("records the result and who voted to skip", () => {
    const result = { winner: "MI", margin: { kind: "runs" as const, value: 12 } };
    const deltas = [
      started,
      delta(4, { type: "eliminatorSkipVoted", number: 1, id: "ann" }),
      delta(5, { type: "eliminatorEnded", number: 1, result, silent: false }),
    ];
    const [match] = applyDeltas(inEliminators, deltas)?.eliminators?.matches ?? [];
    expect(match.skipVotes).toEqual(["ann"]);
    expect(match.result).toEqual(result);
    expect(describeChanges(inEliminators, deltas)).toContain("Ann voted to skip this match.");
  });

  it("sums up matches settled without being shown in one sentence", () => {
    const result = { winner: "MI", margin: { kind: "runs" as const, value: 12 } };
    const deltas = [1, 2, 3].flatMap((number) => [
      delta(number * 2 + 1, {
        type: "eliminatorStarted",
        number,
        stage: ["qualifier-1", "eliminator", "qualifier-2"][number - 1] as "qualifier-1",
        home: "MI",
        away: "RR",
      }),
      delta(number * 2 + 2, { type: "eliminatorEnded", number, result, silent: true }),
    ]);
    expect(describeChanges(inEliminators, deltas)).toBe(
      "3 matches were settled without being shown.",
    );
  });

  it("does not read a result out twice when the result event came in an earlier batch", () => {
    const result = { winner: "MI", margin: { kind: "runs" as const, value: 12 } };
    const earlier: Snapshot = {
      ...inEliminators,
      eliminators: {
        matches: [
          {
            number: 1,
            stage: "qualifier-1",
            home: "MI",
            away: "RR",
            events: [
              { kind: "result", winner: "MI", margin: result.margin, manOfTheMatch: "Ann Star" },
            ],
            result: null,
            skipVotes: [],
          },
        ],
      },
    };
    expect(
      describeChanges(earlier, [
        delta(3, { type: "eliminatorEnded", number: 1, result, silent: false }),
      ]),
    ).toBe("");
  });

  it("asks for a fresh snapshot when the Awards start, because they come with it", () => {
    expect(
      applyDeltas(inEliminators, [delta(3, { type: "phase", phase: "awards", deadlineAt: 1 })]),
    ).toBeNull();
  });
});
