import { describe, expect, it } from "vitest";
import { nextBidLakh } from "../game/price-ladder.engine";
import { PURSE_LAKH, SQUAD_SIZE } from "../protocol/auction-rules.const";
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
    expect(view.participants.map((person) => [person.purseLakh, person.squadSize])).toEqual(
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
    expect(ann).toMatchObject({ purseLakh: PURSE_LAKH - price, squadSize: 1 });
    expect(hari).toMatchObject({ purseLakh: PURSE_LAKH, squadSize: 0 });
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
    expect(view.participants.every((person) => person.squadSize === 0)).toBe(true);
    const resume = lobby.connect("a", 0);
    const closed =
      resume.kind === "deltas" ? resume.deltas.find((delta) => delta.type === "lotClosed") : null;
    expect(closed).toMatchObject({ winnerId: null, amountLakh: null });
  });

  it("refuses a bid that is more than the Purse", () => {
    const { clock, lobby } = inAuction();
    clock.advance(PREVIEW_MS);
    let result = lobby.send("a", { type: "bid", lot: 1, amountLakh: lotOf(lobby).nextBidLakh });
    let bidder = "b";
    while (result.ok) {
      result = lobby.send(bidder, { type: "bid", lot: 1, amountLakh: lotOf(lobby).nextBidLakh });
      bidder = bidder === "a" ? "b" : "a";
    }
    expect(result).toEqual({ ok: false, error: "not_enough_purse" });
    expect(lotOf(lobby).currentBidLakh).toBeLessThanOrEqual(PURSE_LAKH);
  });

  it("refuses a bid once the Squad is full", () => {
    const { clock, lobby } = inAuction();
    for (let won = 0; won < SQUAD_SIZE; won += 1) {
      clock.advance(PREVIEW_MS);
      const lot = lotOf(lobby);
      expect(lobby.send("a", { type: "bid", lot: lot.lot, amountLakh: lot.nextBidLakh }).ok).toBe(
        true,
      );
      clock.advance(RESET_MS);
      lobby.connect("a");
    }
    expect(seen(lobby).participants.find((person) => person.name === "Hari")?.squadSize).toBe(
      SQUAD_SIZE,
    );
    clock.advance(PREVIEW_MS);
    const lot = lotOf(lobby);
    expect(lobby.send("a", { type: "bid", lot: lot.lot, amountLakh: lot.nextBidLakh })).toEqual({
      ok: false,
      error: "squad_full",
    });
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
