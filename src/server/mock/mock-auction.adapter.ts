import { devPack, FIXTURE_RULES } from "../data-pack/dev-pack.const";
import { type Lot, openLot, PREVIEW_MS, placeBid } from "../game/lot-timer.engine";
import { nextBidLakh } from "../game/price-ladder.engine";
import { nextRandom, seedFromText } from "../game/seeded-random.engine";
import type {
  AuctionEvent,
  AuctionLotView,
  AuctionView,
  CricketerView,
  ErrorCode,
  LotResult,
} from "../protocol/protocol.schema";

/**
 * A scripted Auction for the mock: it lines up the Cricketers (Marquee, then Capped, then Uncapped, shuffled by the Lobby
 * code), runs each Lot's preview and countdown on the clock it is given, and decides every bid. The mock has no timer,
 * so it catches up whenever it is asked. It shows only the permitted facts about a Cricketer.
 */
export class MockAuction {
  /** The Cricketers in the order they come up. */
  private readonly queue: CricketerView[];
  /** Which Cricketer is on the block (-1 before the first Lot opens). */
  private index = -1;
  /** The Lot on the block, or null between Lots and once the Auction is over. */
  private lot: Lot | null = null;
  /** How many Lots have closed. */
  private lotsDone = 0;
  /** True once the last Lot has closed. */
  private finished = false;
  /** How the last Lot ended, or null before any has. */
  private lastResult: LotResult | null = null;

  /**
   * Lines up the Cricketers: the strongest (Marquee) first, then the other Capped, then the Uncapped, each group shuffled
   * by the Lobby code so every Lobby gets its own order.
   *
   * @param code - The Lobby code, which seeds the order of the Lots.
   */
  constructor(code: string) {
    const all: CricketerView[] = devPack.cricketers.map((cricketer) => ({
      id: cricketer.id,
      name: cricketer.name,
      ...cricketer.visible,
    }));
    const strongest = [...all].sort((first, second) => second.overall - first.overall);
    const marquee = strongest.slice(0, FIXTURE_RULES.marquee);
    const rest = strongest.slice(FIXTURE_RULES.marquee);
    let state = seedFromText(code);
    /**
     * Shuffles a group with the Lobby's seeded random stream.
     *
     * @param group - The Cricketers to shuffle.
     * @returns A shuffled copy.
     */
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
      { at, change: { type: "lotOpened", lot: this.viewOf(this.lot, this.queue[this.index]) } },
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
      this.lastResult = {
        lot: closed.lot,
        cricketerName: cricketer.name,
        winnerId: closed.leader,
        amountLakh: closed.leader ? closed.amount : null,
      };
      events.push({ at: closed.deadline, change: { type: "lotClosed", ...this.lastResult } });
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
   * Describes a Lot as everyone sees it.
   *
   * @param lot - The Lot's clock and top bid.
   * @param cricketer - The Cricketer on the block.
   * @returns The Lot view.
   */
  private viewOf(lot: Lot, cricketer: CricketerView): AuctionLotView {
    return {
      lot: lot.lot,
      cricketer,
      opensAt: lot.openedAt + PREVIEW_MS,
      endsAt: lot.deadline,
      currentBidLakh: lot.leader ? lot.amount : null,
      leaderId: lot.leader,
      nextBidLakh: nextBidLakh(lot.leader ? lot.amount : null, cricketer.basePriceLakh),
    };
  }

  /**
   * The Auction as everyone sees it.
   *
   * @returns The Lot on the block and how far through the Auction it is.
   */
  view(): AuctionView {
    return {
      lot: this.lot ? this.viewOf(this.lot, this.queue[this.index]) : null,
      lotsDone: this.lotsDone,
      lotsTotal: this.queue.length,
      finished: this.finished,
      lastResult: this.lastResult,
    };
  }
}
