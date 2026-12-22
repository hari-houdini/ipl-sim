import { devPack, FIXTURE_RULES } from "../data-pack/dev-pack.const";
import {
  type Lot,
  openAcceleratedLot,
  openLot,
  PREVIEW_MS,
  placeBid,
} from "../game/lot-timer.engine";
import { nextRandom, seedFromText } from "../game/seeded-random.engine";
import { ACCELERATED_ROUND, PURSE_LAKH, SQUAD_SIZE } from "../protocol/auction-rules.const";
import { nextBidLakh } from "../protocol/price-ladder.service";
import type {
  AuctionEvent,
  AuctionLotView,
  AuctionSet,
  AuctionView,
  BidRefusal,
  CricketerView,
  ErrorCode,
  LotResult,
  SquadEntry,
  UpcomingLot,
} from "../protocol/protocol.schema";
import { bidRefusal, stillNeeded, tallySquad } from "../protocol/squad-rules.service";
import { FILLER_VIEWS } from "./mock-pool.const";

/** How many upcoming Lots everyone can see. */
const UPCOMING_COUNT = 5;
/** The refusals about reaching the Squad minimums, which auto-fill ignores because it fills whatever it can. */
const MINIMUMS_REFUSALS: readonly BidRefusal[] = ["purse_reserve", "squad_minimums"];

/**
 * A scripted Auction for the mock: it lines up the Cricketers (Marquee, then Capped, then Uncapped, shuffled by the Lobby
 * code), runs each Lot's preview and countdown on the clock it is given, and decides every bid. The mock has no timer,
 * so it catches up whenever it is asked. It shows only the permitted facts about a Cricketer.
 */
export class MockAuction {
  /** The Cricketers in the order they come up, each with the Set they belong to. */
  private readonly queue: UpcomingLot[];
  /** What is left of each Participant's Purse, in lakh. */
  private readonly purses = new Map<string, number>();
  /** What each Participant has bought or been given. */
  private readonly squads = new Map<string, SquadEntry[]>();
  /** Which Cricketers have been sold. */
  private readonly sold = new Set<string>();
  /** True once unsold Cricketers have been queued again. */
  private acceleratedQueued = false;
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
   * @param participantIds - Everyone taking part (Bots included), each starting with a full Purse and an empty Squad.
   */
  constructor(code: string, participantIds: readonly string[]) {
    for (const id of participantIds) {
      this.purses.set(id, PURSE_LAKH);
      this.squads.set(id, []);
    }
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
    /**
     * Tags a group of Cricketers with the Set they are auctioned in.
     *
     * @param group - The Cricketers.
     * @param set - Their Set.
     * @returns The Lots to come.
     */
    const inSet = (group: CricketerView[], set: AuctionSet): UpcomingLot[] =>
      shuffle(group).map((cricketer) => ({ cricketer, set }));
    this.queue = [
      ...inSet(marquee, "Marquee"),
      ...inSet(
        rest.filter((cricketer) => cricketer.capped),
        "Capped",
      ),
      ...inSet(
        rest.filter((cricketer) => !cricketer.capped),
        "Uncapped",
      ),
    ];
  }

  /**
   * The Cricketer on the block.
   *
   * @returns Their permitted facts, or null when no Lot is open.
   */
  private current(): CricketerView | null {
    return this.lot ? this.queue[this.index].cricketer : null;
  }

  /**
   * Opens the next Lot, or finishes the Auction when none are left.
   *
   * @param at - When it opens.
   * @returns What happened.
   */
  private openNext(at: number): AuctionEvent[] {
    this.index += 1;
    if (this.index >= this.queue.length && !this.acceleratedQueued) {
      this.acceleratedQueued = true;
      const unsold = this.queue.filter((lot) => !this.sold.has(lot.cricketer.id));
      this.queue.push(
        ...unsold.map((lot): UpcomingLot => ({ cricketer: lot.cricketer, set: ACCELERATED_ROUND })),
      );
    }
    if (this.index >= this.queue.length) {
      this.lot = null;
      this.finished = true;
      return [...this.autoFill(at), { at, change: { type: "auctionFinished" } }];
    }
    const { set } = this.queue[this.index];
    this.lot =
      set === ACCELERATED_ROUND
        ? openAcceleratedLot(this.index + 1, at)
        : openLot(this.index + 1, at);
    return [
      {
        at,
        change: {
          type: "lotOpened",
          lot: this.viewOf(this.lot, this.queue[this.index]),
          upcoming: this.upcoming(),
        },
      },
    ];
  }

  /**
   * Picks the best unsold Cricketer for one Squad: the Squad rules and the Purse must allow it (the rules about reaching the
   * minimums are ignored, because by now nothing else is left to do), and it prefers someone who gets the Squad closer
   * to its minimums, then the cheapest.
   *
   * @param squad - The Cricketers the Squad already has.
   * @param purseLakh - What is left of the Purse, in lakh.
   * @param pool - The Cricketers nobody bought.
   * @returns The pick, or undefined when nobody in the pool is allowed.
   */
  private bestPick(
    squad: readonly CricketerView[],
    purseLakh: number,
    pool: readonly CricketerView[],
  ): CricketerView | undefined {
    const eligible = pool.filter((cricketer) => {
      const refusal = bidRefusal(squad, cricketer, purseLakh, cricketer.basePriceLakh);
      return refusal === null || MINIMUMS_REFUSALS.includes(refusal);
    });
    const stillShort = stillNeeded(tallySquad(squad));
    /**
     * Ranks a Cricketer: 0 when they bring the Squad closer to its minimums, 1 when they do not.
     *
     * @param cricketer - The Cricketer.
     * @returns The rank.
     */
    const helps = (cricketer: CricketerView) =>
      stillNeeded(tallySquad([...squad, cricketer])) < stillShort ? 0 : 1;
    return eligible.sort(
      (first, second) => helps(first) - helps(second) || first.basePriceLakh - second.basePriceLakh,
    )[0];
  }

  /**
   * Gives every short Squad Cricketers nobody bought, one at a time so it is fair: each round starts with the Squad that
   * has the fewest. A pick costs the Cricketer's Base Price. A Squad stays short when nobody left is allowed.
   *
   * @param at - When the Auction ended.
   * @returns One event per Cricketer handed out.
   */
  private autoFill(at: number): AuctionEvent[] {
    const events: AuctionEvent[] = [];
    const firstAccelerated = this.acceleratedStart();
    const pool = this.queue
      .filter((lot, position) => position < firstAccelerated && !this.sold.has(lot.cricketer.id))
      .map((lot) => lot.cricketer);
    // The reserve Cricketers stand in for the rest of a real pack, so every Squad can reach fifteen.
    pool.push(...FILLER_VIEWS);
    let anyoneGotOne = true;
    while (anyoneGotOne) {
      anyoneGotOne = false;
      const shortest = [...this.squads].sort(
        ([, first], [, second]) => first.length - second.length,
      );
      for (const [id, entries] of shortest) {
        if (entries.length >= SQUAD_SIZE) continue;
        const purse = this.purses.get(id) ?? 0;
        const pick = this.bestPick(
          entries.map((entry) => entry.cricketer),
          purse,
          pool,
        );
        if (!pick) continue;
        pool.splice(pool.indexOf(pick), 1);
        this.sold.add(pick.id);
        this.purses.set(id, purse - pick.basePriceLakh);
        entries.push({ cricketer: pick, priceLakh: pick.basePriceLakh, autoFilled: true });
        events.push({
          at,
          change: {
            type: "autoFilled",
            participantId: id,
            cricketer: pick,
            priceLakh: pick.basePriceLakh,
          },
        });
        anyoneGotOne = true;
      }
    }
    return events;
  }

  /**
   * Where the accelerated round starts in the queue (everything before it is the first pass).
   *
   * @returns The position of the first accelerated Lot, or the queue's length when there is none.
   */
  private acceleratedStart(): number {
    const first = this.queue.findIndex((lot) => lot.set === ACCELERATED_ROUND);
    return first === -1 ? this.queue.length : first;
  }

  /**
   * The next few Lots, for the read-only queue.
   *
   * @returns Up to five Lots still to come.
   */
  private upcoming(): UpcomingLot[] {
    return this.queue.slice(this.index + 1, this.index + 1 + UPCOMING_COUNT);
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
      const { cricketer } = this.queue[this.index];
      this.lotsDone += 1;
      this.lastResult = {
        lot: closed.lot,
        cricketerName: cricketer.name,
        cricketer,
        winnerId: closed.leader,
        amountLakh: closed.leader ? closed.amount : null,
      };
      if (closed.leader) {
        this.sold.add(cricketer.id);
        this.purses.set(closed.leader, (this.purses.get(closed.leader) ?? 0) - closed.amount);
        this.squads
          .get(closed.leader)
          ?.push({ cricketer, priceLakh: closed.amount, autoFilled: false });
      }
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
   * themselves. The Squad rules (Squad full, Role maximum, Overseas maximum, Purse and the reserve for the minimums) come last.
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
    if (!lot || now < lot.openedAt + (lot.previewMs ?? PREVIEW_MS)) {
      return { ok: false, error: "bid_closed" };
    }
    if (lotNumber !== lot.lot || amountLakh !== this.nextBid()) {
      return { ok: false, error: "bid_outdated" };
    }
    if (lot.leader === bidderId) return { ok: false, error: "already_leading" };
    const refusal = bidRefusal(
      (this.squads.get(bidderId) ?? []).map((entry) => entry.cricketer),
      this.queue[this.index].cricketer,
      this.purses.get(bidderId) ?? 0,
      amountLakh,
    );
    if (refusal) return { ok: false, error: refusal };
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
  private viewOf(lot: Lot, { cricketer, set }: UpcomingLot): AuctionLotView {
    return {
      lot: lot.lot,
      cricketer,
      set,
      opensAt: lot.openedAt + (lot.previewMs ?? PREVIEW_MS),
      endsAt: lot.deadline,
      currentBidLakh: lot.leader ? lot.amount : null,
      leaderId: lot.leader,
      nextBidLakh: nextBidLakh(lot.leader ? lot.amount : null, cricketer.basePriceLakh),
    };
  }

  /**
   * What is left of someone's Purse.
   *
   * @param id - The Participant.
   * @returns Their Purse in lakh.
   */
  purseOf(id: string): number {
    return this.purses.get(id) ?? 0;
  }

  /**
   * What someone has bought or been given.
   *
   * @param id - The Participant.
   * @returns Their Squad, in the order they got them.
   */
  squadOf(id: string): SquadEntry[] {
    return [...(this.squads.get(id) ?? [])];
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
      upcoming: this.upcoming(),
    };
  }
}
