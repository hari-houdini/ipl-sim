import { devPack } from "../data-pack/dev-pack.const";
import { type Lot, openLot, PREVIEW_MS, placeBid } from "../game/lot-timer.engine";
import { nextBidLakh } from "../game/price-ladder.engine";
import { nextRandom, seedFromText } from "../game/seeded-random.engine";
import type { AuctionView, CricketerView, Delta, ErrorCode } from "../protocol/protocol.schema";

/** Like `Omit`, but applied to each member of a union separately, so every event keeps its own fields. */
export type DistributiveOmit<Union, Key extends keyof Union> = Union extends unknown
  ? Omit<Union, Key>
  : never;

/** Something that happened in the Auction, with the moment it was due (which can be earlier than now, because the mock only catches up when asked). */
export interface AuctionEvent {
  /** When it happened, on the server's clock. */
  at: number;
  /** The change to record, without its number and time. */
  change: DistributiveOmit<Delta, "seq" | "at">;
}

/** How many of the strongest Cricketers form the Marquee Set in the small fixture pack (the real pack has thirty). */
const MOCK_MARQUEE_COUNT = 6;

/**
 * A scripted Auction for the mock: it lines up the Cricketers (Marquee, then Capped, then Uncapped, shuffled by the Lobby
 * code), runs each Lot's preview and countdown on the clock it is given, and decides every bid. The mock has no timer,
 * so it catches up whenever it is asked. It shows only the permitted facts about a Cricketer.
 */
export class MockAuction {
  private readonly queue: CricketerView[];
  private index = -1;
  private lot: Lot | null = null;
  private lotsDone = 0;
  private finished = false;

  /**
   * @param code - The Lobby code, which seeds the order of the Lots.
   */
  constructor(code: string) {
    const all: CricketerView[] = devPack.cricketers.map((cricketer) => ({
      id: cricketer.id,
      name: cricketer.name,
      ...cricketer.visible,
    }));
    const strongest = [...all].sort((first, second) => second.overall - first.overall);
    const marquee = strongest.slice(0, MOCK_MARQUEE_COUNT);
    const rest = strongest.slice(MOCK_MARQUEE_COUNT);
    let state = seedFromText(code);
    const shuffle = (group: CricketerView[]) => {
      const copy = [...group];
      for (let position = copy.length - 1; position > 0; position -= 1) {
        const draw = nextRandom(state);
        state = draw.state;
        const swap = Math.floor(draw.value * (position + 1));
        [copy[position], copy[swap]] = [copy[swap], copy[position]];
      }
      return copy;
    };
    this.queue = [
      ...shuffle(marquee),
      ...shuffle(rest.filter((cricketer) => cricketer.capped)),
      ...shuffle(rest.filter((cricketer) => !cricketer.capped)),
    ];
  }

  /**
   * The Cricketer on the block.
   *
   * @returns Their permitted facts, or null when no Lot is open.
   */
  private current(): CricketerView | null {
    return this.lot ? this.queue[this.index] : null;
  }

  /**
   * Opens the next Lot, or finishes the Auction when none are left.
   *
   * @param at - When it opens.
   * @returns What happened.
   */
  private openNext(at: number): AuctionEvent[] {
    this.index += 1;
    if (this.index >= this.queue.length) {
      this.lot = null;
      this.finished = true;
      return [{ at, change: { type: "auctionFinished" } }];
    }
    this.lot = openLot(this.index + 1, at);
    return [
      {
        at,
        change: {
          type: "lotOpened",
          lot: this.lotView() as NonNullable<ReturnType<MockAuction["lotView"]>>,
        },
      },
    ];
  }

  /**
   * Opens the first Lot.
   *
   * @param now - The current time on the server's clock.
   * @returns What happened.
   */
  start(now: number): AuctionEvent[] {
    return this.openNext(now);
  }

  /**
   * Catches up with the clock: closes every Lot whose countdown has run out (to its last bidder, or unsold) and opens the
   * next, as many times as the time allows.
   *
   * @param now - The current time on the server's clock.
   * @returns What happened, oldest first.
   */
  advanceTo(now: number): AuctionEvent[] {
    const events: AuctionEvent[] = [];
    while (this.lot && now >= this.lot.deadline) {
      const closed = this.lot;
      const cricketer = this.queue[this.index];
      this.lotsDone += 1;
      events.push({
        at: closed.deadline,
        change: {
          type: "lotClosed",
          lot: closed.lot,
          cricketerName: cricketer.name,
          winnerId: closed.leader,
          amountLakh: closed.leader ? closed.amount : null,
        },
      });
      events.push(...this.openNext(closed.deadline));
    }
    return events;
  }

  /**
   * The price the next bid must be.
   *
   * @returns The price in lakh, or null when no Lot is open.
   */
  nextBid(): number | null {
    const cricketer = this.current();
    if (!this.lot || !cricketer) return null;
    return nextBidLakh(this.lot.leader ? this.lot.amount : null, cricketer.basePriceLakh);
  }

  /**
   * Decides a bid: bidding must be open, the Lot and the price must be the current ones, and the leader may not outbid
   * themselves. The caller checks the bidder's Purse and Squad first.
   *
   * @param bidderId - Who is bidding.
   * @param lotNumber - Which Lot they think they are bidding on.
   * @param amountLakh - The price they bid, in lakh.
   * @param now - When the bid arrived.
   * @returns The event to record, or why it was refused.
   */
  bid(
    bidderId: string,
    lotNumber: number,
    amountLakh: number,
    now: number,
  ): { ok: true; event: AuctionEvent } | { ok: false; error: ErrorCode } {
    const lot = this.lot;
    if (!lot || now < lot.openedAt + PREVIEW_MS) return { ok: false, error: "bid_closed" };
    if (lotNumber !== lot.lot || amountLakh !== this.nextBid()) {
      return { ok: false, error: "bid_outdated" };
    }
    if (lot.leader === bidderId) return { ok: false, error: "already_leading" };
    const placed = placeBid(lot, bidderId, amountLakh, now);
    if (!placed.ok) return { ok: false, error: "bid_closed" };
    this.lot = placed.lot;
    return {
      ok: true,
      event: {
        at: now,
        change: {
          type: "bid",
          lot: lot.lot,
          bidderId,
          amountLakh,
          nextBidLakh: this.nextBid() ?? amountLakh,
          endsAt: placed.lot.deadline,
        },
      },
    };
  }

  /**
   * The Lot on the block as everyone sees it.
   *
   * @returns The Lot, or null when none is open.
   */
  lotView() {
    const cricketer = this.current();
    const lot = this.lot;
    if (!lot || !cricketer) return null;
    return {
      lot: lot.lot,
      cricketer,
      opensAt: lot.openedAt + PREVIEW_MS,
      endsAt: lot.deadline,
      currentBidLakh: lot.leader ? lot.amount : null,
      leaderId: lot.leader,
      nextBidLakh: this.nextBid() ?? cricketer.basePriceLakh,
    };
  }

  /**
   * The Auction as everyone sees it.
   *
   * @returns The Lot on the block and how far through the Auction it is.
   */
  view(): AuctionView {
    return {
      lot: this.lotView(),
      lotsDone: this.lotsDone,
      lotsTotal: this.queue.length,
      finished: this.finished,
    };
  }
}
