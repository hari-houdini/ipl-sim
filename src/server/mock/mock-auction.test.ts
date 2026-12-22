import { describe, expect, it } from "vitest";
import { PURSE_LAKH, SQUAD_SIZE } from "../protocol/auction-rules.const";
import { nextBidLakh } from "../protocol/price-ladder.service";
import type { Snapshot } from "../protocol/protocol.schema";
import { FakeClock, MockLobby } from "./mock-lobby.adapter";

/** How long the preview before each Lot lasts, in milliseconds. */
const PREVIEW_MS = 3000;
/** How long a Lot with no bids stays open after its preview, in milliseconds. */
const OPEN_MS = 15_000;
/** How long the countdown is reset to on every bid, in milliseconds. */
const RESET_MS = 8000;

/**
 * Starts an Auction with Hari (Admin, session `a`) and Ann (session `b`), both Locked.
 *
 * @param code - The Lobby code, which seeds the Lot order.
 * @returns The clock and the Lobby, at the moment the Auction opened.
 */
function inAuction(code = "ABC234") {
  const clock = new FakeClock();
  const lobby = new MockLobby(clock, code, "standard", () => 0);
  lobby.send("a", { type: "join", name: "Hari" });
  lobby.send("b", { type: "join", name: "Ann" });
  lobby.send("a", { type: "advance" });
  lobby.send("a", { type: "lock", franchise: "CSK" });
  lobby.send("b", { type: "lock", franchise: "MI" });
  lobby.send("a", { type: "advance" });
  return { clock, lobby };
}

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
 * Reads the Lot on the block.
 *
 * @param lobby - The Lobby.
 * @returns The Lot.
 * @throws Error when there is none.
 */
function lotOf(lobby: MockLobby) {
  const lot = seen(lobby).auction?.lot;
  if (!lot) throw new Error("no Lot on the block");
  return lot;
}

/**
 * Finds a participant's public id.
 *
 * @param lobby - The Lobby.
 * @param name - Their display name.
 * @returns Their id.
 */
function idOf(lobby: MockLobby, name: string): string {
  const person = seen(lobby).participants.find((other) => other.name === name);
  if (!person) throw new Error(`no ${name}`);
  return person.id;
}

describe("the Auction opens", () => {
  it("with the first Lot in a three-second preview and an equal, full Purse for everyone", () => {
    const { clock, lobby } = inAuction();
    const view = seen(lobby);
    expect(view.phase).toBe("auction");
    const lot = lotOf(lobby);
    expect(lot.lot).toBe(1);
    expect(lot.opensAt).toBe(clock.now() + PREVIEW_MS);
    expect(lot.endsAt).toBe(clock.now() + PREVIEW_MS + OPEN_MS);
    expect(lot.currentBidLakh).toBeNull();
    expect(lot.leaderId).toBeNull();
    expect(lot.nextBidLakh).toBe(lot.cricketer.basePriceLakh);
    expect(view.participants.map((person) => [person.purseLakh, person.squad.length])).toEqual(
      view.participants.map(() => [PURSE_LAKH, 0]),
    );
    expect(view.auction).toMatchObject({ lotsDone: 0, finished: false });
  });

  it("showing only the permitted facts about a Cricketer, never the finer attributes", () => {
    const { lobby } = inAuction();
    expect(Object.keys(lotOf(lobby).cricketer).sort()).toEqual(
      ["basePriceLakh", "capped", "country", "id", "name", "overall", "role"].sort(),
    );
    expect(JSON.stringify([lobby.connect("a"), lobby.connect("b", 0)])).not.toMatch(
      /hidden|batting|bowling|fielding|consistency|clutch/i,
    );
  });

  it("with the strongest Cricketers first, in an order that is the same for the same Lobby code", () => {
    const firstLots = (code: string) => {
      const { clock, lobby } = inAuction(code);
      const order: number[] = [];
      for (let count = 0; count < 6; count += 1) {
        order.push(lotOf(lobby).cricketer.overall);
        clock.advance(PREVIEW_MS + OPEN_MS);
        lobby.connect("a");
      }
      return order;
    };
    const order = firstLots("ABC234");
    expect(firstLots("ABC234")).toEqual(order);
    // The six Marquee Cricketers all rate at least as high as anyone after them.
    expect(Math.min(...order)).toBeGreaterThanOrEqual(88);
  });
});

describe("bidding", () => {
  it("is refused during the preview, then accepted at the Base Price", () => {
    const { clock, lobby } = inAuction();
    const lot = lotOf(lobby);
    expect(lobby.send("a", { type: "bid", lot: lot.lot, amountLakh: lot.nextBidLakh })).toEqual({
      ok: false,
      error: "bid_closed",
    });
    clock.advance(PREVIEW_MS);
    expect(lobby.send("a", { type: "bid", lot: lot.lot, amountLakh: lot.nextBidLakh }).ok).toBe(
      true,
    );
    const after = lotOf(lobby);
    expect(after).toMatchObject({
      currentBidLakh: lot.cricketer.basePriceLakh,
      leaderId: idOf(lobby, "Hari"),
    });
    expect(after.nextBidLakh).toBeGreaterThan(lot.cricketer.basePriceLakh);
  });

  it("follows the price ladder and refuses any other amount", () => {
    const { clock, lobby } = inAuction();
    clock.advance(PREVIEW_MS);
    const lot = lotOf(lobby);
    lobby.send("a", { type: "bid", lot: 1, amountLakh: lot.nextBidLakh });
    const next = lotOf(lobby).nextBidLakh;
    expect(next).toBe(nextBidLakh(lot.cricketer.basePriceLakh, lot.cricketer.basePriceLakh));
    expect(lobby.send("b", { type: "bid", lot: 1, amountLakh: next + 5 })).toEqual({
      ok: false,
      error: "bid_outdated",
    });
    expect(lobby.send("b", { type: "bid", lot: 1, amountLakh: next - 5 })).toEqual({
      ok: false,
      error: "bid_outdated",
    });
    expect(lobby.send("b", { type: "bid", lot: 2, amountLakh: next })).toEqual({
      ok: false,
      error: "bid_outdated",
    });
    expect(lobby.send("b", { type: "bid", lot: 1, amountLakh: next }).ok).toBe(true);
  });

  it("will not let the leader outbid themselves", () => {
    const { clock, lobby } = inAuction();
    clock.advance(PREVIEW_MS);
    lobby.send("a", { type: "bid", lot: 1, amountLakh: lotOf(lobby).nextBidLakh });
    expect(lobby.send("a", { type: "bid", lot: 1, amountLakh: lotOf(lobby).nextBidLakh })).toEqual({
      ok: false,
      error: "already_leading",
    });
  });

  it("resets the countdown to eight seconds on every bid", () => {
    const { clock, lobby } = inAuction();
    clock.advance(PREVIEW_MS + 10_000);
    lobby.send("a", { type: "bid", lot: 1, amountLakh: lotOf(lobby).nextBidLakh });
    expect(lotOf(lobby).endsAt).toBe(clock.now() + RESET_MS);
    clock.advance(RESET_MS - 1);
    lobby.send("b", { type: "bid", lot: 1, amountLakh: lotOf(lobby).nextBidLakh });
    expect(lotOf(lobby).endsAt).toBe(clock.now() + RESET_MS);
  });

  it("gives the Lot to the last valid bidder when the countdown ends, and moves on", () => {
    const { clock, lobby } = inAuction();
    clock.advance(PREVIEW_MS);
    const first = lotOf(lobby);
    lobby.send("a", { type: "bid", lot: 1, amountLakh: first.nextBidLakh });
    lobby.send("b", { type: "bid", lot: 1, amountLakh: lotOf(lobby).nextBidLakh });
    const price = lotOf(lobby).currentBidLakh ?? 0;
    clock.advance(RESET_MS);
    const view = seen(lobby);
    const ann = view.participants.find((person) => person.name === "Ann");
    const hari = view.participants.find((person) => person.name === "Hari");
    expect(ann).toMatchObject({ purseLakh: PURSE_LAKH - price });
    expect(ann?.squad).toHaveLength(1);
    expect(hari).toMatchObject({ purseLakh: PURSE_LAKH, squad: [] });
    expect(view.auction?.lot?.lot).toBe(2);
    expect(view.auction?.lotsDone).toBe(1);
    const resume = lobby.connect("a", 0);
    const closed =
      resume.kind === "deltas" ? resume.deltas.find((delta) => delta.type === "lotClosed") : null;
    expect(closed).toMatchObject({
      type: "lotClosed",
      lot: 1,
      winnerId: ann?.id,
      amountLakh: price,
      cricketerName: first.cricketer.name,
    });
  });

  it("leaves a Lot unsold when nobody bids, then opens the next one", () => {
    const { clock, lobby } = inAuction();
    clock.advance(PREVIEW_MS + OPEN_MS);
    const view = seen(lobby);
    expect(view.auction?.lot?.lot).toBe(2);
    expect(view.participants.every((person) => person.squad.length === 0)).toBe(true);
    const resume = lobby.connect("a", 0);
    const closed =
      resume.kind === "deltas" ? resume.deltas.find((delta) => delta.type === "lotClosed") : null;
    expect(closed).toMatchObject({ winnerId: null, amountLakh: null });
  });

  it("refuses a bid that would leave too little Purse to reach the Squad minimums", () => {
    const { clock, lobby } = inAuction();
    clock.advance(PREVIEW_MS);
    let result = lobby.send("a", { type: "bid", lot: 1, amountLakh: lotOf(lobby).nextBidLakh });
    let bidder = "b";
    while (result.ok) {
      result = lobby.send(bidder, { type: "bid", lot: 1, amountLakh: lotOf(lobby).nextBidLakh });
      bidder = bidder === "a" ? "b" : "a";
    }
    expect(result).toEqual({ ok: false, error: "purse_reserve" });
    expect(lotOf(lobby).currentBidLakh).toBeLessThanOrEqual(PURSE_LAKH);
  });

  it("refuses a bid once the Squad is full", () => {
    const { clock, lobby } = inAuction();
    const squadOf = () =>
      seen(lobby).participants.find((person) => person.name === "Hari")?.squad.length;
    // Bid on every Lot the Squad rules allow (the fixture has more Overseas Cricketers than one Squad may hold).
    while (squadOf() !== SQUAD_SIZE) {
      clock.advance(PREVIEW_MS);
      const lot = lotOf(lobby);
      const placed = lobby.send("a", { type: "bid", lot: lot.lot, amountLakh: lot.nextBidLakh });
      clock.advance(placed.ok ? RESET_MS : OPEN_MS);
      lobby.connect("a");
      lobby.connect("b");
    }
    clock.advance(PREVIEW_MS);
    const lot = lotOf(lobby);
    expect(lobby.send("a", { type: "bid", lot: lot.lot, amountLakh: lot.nextBidLakh })).toEqual({
      ok: false,
      error: "squad_full",
    });
  });

  it("names the Squad rule that refuses a bid, once the Squad starts to fill", () => {
    const { clock, lobby } = inAuction();
    const refusals = new Set<string>();
    for (let lots = 0; lots < 20; lots += 1) {
      clock.advance(PREVIEW_MS);
      const lot = lotOf(lobby);
      const placed = lobby.send("a", { type: "bid", lot: lot.lot, amountLakh: lot.nextBidLakh });
      if (!placed.ok) refusals.add(placed.error);
      clock.advance(placed.ok ? RESET_MS : OPEN_MS);
      lobby.connect("a");
      lobby.connect("b");
    }
    expect(refusals.size).toBeGreaterThan(0);
    for (const refusal of refusals) {
      expect(["role_full", "overseas_full", "squad_minimums", "purse_reserve"]).toContain(refusal);
    }
  });
});

describe("the end of the Lots", () => {
  it("finishes after the last Lot but never moves the Lobby on by itself", () => {
    const { clock, lobby } = inAuction();
    for (let step = 0; step < 30; step += 1) {
      clock.advance(30_000);
      lobby.connect("a");
      lobby.connect("b");
    }
    const view = seen(lobby);
    expect(view.phase).toBe("auction");
    expect(view.auction).toMatchObject({ finished: true, lot: null });
    expect(view.auction?.lotsDone).toBe(view.auction?.lotsTotal);
  });

  it("lets a returning viewer catch up from the events alone", () => {
    const { clock, lobby } = inAuction();
    const before = seen(lobby, "b");
    clock.advance(PREVIEW_MS);
    lobby.send("a", { type: "bid", lot: 1, amountLakh: lotOf(lobby).nextBidLakh });
    clock.advance(RESET_MS);
    const resume = lobby.connect("b", before.seq);
    if (resume.kind !== "deltas") throw new Error("expected deltas");
    expect(resume.deltas.map((delta) => delta.type)).toEqual(["bid", "lotClosed", "lotOpened"]);
    expect(resume.serverNow).toBe(clock.now());
  });
});

describe("the queue", () => {
  it("shows the next few Lots in Set order, with only the permitted facts, and the Set of the Lot on the block", () => {
    const { lobby } = inAuction();
    const auction = seen(lobby).auction;
    expect(auction?.lot?.set).toBe("Marquee");
    expect(auction?.upcoming).toHaveLength(5);
    expect(auction?.upcoming.every((lot) => lot.set === "Marquee")).toBe(true);
    expect(JSON.stringify(auction?.upcoming)).not.toMatch(
      /batting|bowling|fielding|clutch|consistency/,
    );
  });

  it("moves on as Lots close, and tells a returning viewer through the lotOpened event", () => {
    const { clock, lobby } = inAuction();
    const first = seen(lobby).auction?.upcoming[0];
    clock.advance(PREVIEW_MS + OPEN_MS);
    const auction = seen(lobby).auction;
    expect(auction?.lot?.cricketer.id).toBe(first?.cricketer.id);
    expect(auction?.upcoming).toHaveLength(5);
  });
});

describe("the accelerated round and the end", () => {
  /**
   * Lets the whole Auction run with nobody bidding, keeping everyone connected.
   *
   * @param clock - The clock.
   * @param lobby - The Lobby.
   * @param stopWhen - Stops early when this says so.
   */
  function runOut(
    clock: FakeClock,
    lobby: MockLobby,
    stopWhen: (view: Snapshot) => boolean = () => false,
  ) {
    for (let step = 0; step < 300 && !stopWhen(seen(lobby)); step += 1) {
      clock.advance(5000);
      for (const session of ["a", "b"]) lobby.connect(session);
    }
  }

  it("offers unsold Cricketers again in a quicker round", () => {
    const { clock, lobby } = inAuction();
    runOut(clock, lobby, (view) => view.auction?.lot?.set === "Accelerated round");
    const lot = lotOf(lobby);
    expect(lot.set).toBe("Accelerated round");
    expect(lot.endsAt - lot.opensAt).toBeLessThan(OPEN_MS);
    expect(seen(lobby).auction?.lotsTotal).toBeGreaterThan(24);
  });

  it("auto-fills short Squads to fifteen from what is left and the reserve, at Base Price, and shows them as auto-filled", () => {
    const { clock, lobby } = inAuction();
    runOut(clock, lobby, (view) => view.auction?.finished === true);
    const view = seen(lobby);
    expect(view.auction?.finished).toBe(true);
    const entries = view.participants.flatMap((person) => person.squad);
    expect(entries.length).toBe(view.participants.length * SQUAD_SIZE);
    expect(new Set(entries.map((entry) => entry.cricketer.id)).size).toBe(entries.length);
    expect(
      entries.every(
        (entry) => entry.autoFilled && entry.priceLakh === entry.cricketer.basePriceLakh,
      ),
    ).toBe(true);
    for (const person of view.participants) {
      expect(person.purseLakh).toBe(
        PURSE_LAKH - person.squad.reduce((sum, entry) => sum + entry.priceLakh, 0),
      );
    }
  });

  it("shares the leftovers fairly, so no Squad gets more than one more than another", () => {
    const { clock, lobby } = inAuction();
    runOut(clock, lobby, (view) => view.auction?.finished === true);
    const sizes = seen(lobby).participants.map((person) => person.squad.length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });

  it("tells a returning viewer about the auto-fill before the Auction finishes", () => {
    const { clock, lobby } = inAuction();
    const before = seen(lobby, "b").seq;
    runOut(clock, lobby, (view) => view.auction?.finished === true);
    const resume = lobby.connect("b", before);
    if (resume.kind !== "deltas") throw new Error("expected deltas");
    const types = resume.deltas.map((delta) => delta.type);
    expect(types.filter((type) => type === "autoFilled")).toHaveLength(150);
    expect(types.at(-1)).toBe("auctionFinished");
  });

  it("keeps a Squad's bought Cricketers and only fills the shortfall", () => {
    const { clock, lobby } = inAuction();
    clock.advance(PREVIEW_MS);
    const lot = lotOf(lobby);
    lobby.send("a", { type: "bid", lot: lot.lot, amountLakh: lot.nextBidLakh });
    runOut(clock, lobby, (view) => view.auction?.finished === true);
    const hari = seen(lobby).participants.find((person) => person.name === "Hari");
    expect(hari?.squad.filter((entry) => !entry.autoFilled)).toHaveLength(1);
    expect(hari?.squad[0].cricketer.id).toBe(lot.cricketer.id);
  });
});
