import { useEffect, useRef, useState } from "react";
import { COUNTDOWN_MS, PURSE_LAKH, SQUAD_SIZE } from "../server/protocol/auction-rules.const";
import { nextBidLakh } from "../server/protocol/price-ladder.service";
import type { LotResult, ParticipantView } from "../server/protocol/protocol.schema";
import { LOWEST_BASE_PRICE_LAKH } from "../server/protocol/squad-rules.const";

/** How long the stage keeps showing how the last Lot ended before it moves on, in milliseconds. */
export const RESULT_HOLD_MS = 2500;

/** How many top bids on one Lot make it a bid war. */
const WAR_BIDS = 4;

/** How long the sweep for a new top bid stays on the page: just past its two passes in a bid war, in milliseconds. */
const SWEEP_MS = 1500;

/** Why a Participant can no longer bid. */
export type OutReason = "Squad full" | "Purse empty";

/** What the Lot stage is showing: a live Lot, how one just ended, the end of the Auction, or nothing yet. */
export type StageMode = "live" | "sold" | "unsold" | "done" | "waiting";

/** One bought Cricketer for the Sold list: who, the price and which Franchise bought them. */
export interface SoldEntry {
  /** The Cricketer's permitted facts. */
  cricketer: ParticipantView["squad"][number]["cricketer"];
  /** What the Franchise paid, in lakh. */
  priceLakh: number;
  /** The buyer's Franchise code. */
  buyerCode: string;
}

/**
 * Says why a Participant can no longer bid: a full Squad, or a Purse below the cheapest Base Price. A full Squad
 * is named first because it is the firmer reason.
 *
 * @param person - The Participant.
 * @returns The reason, or null while they can still bid.
 */
export function outReasonOf(person: ParticipantView): OutReason | null {
  if (person.squad.length >= SQUAD_SIZE) return "Squad full";
  if (person.purseLakh < LOWEST_BASE_PRICE_LAKH) return "Purse empty";
  return null;
}

/**
 * Works out how full the Purse meter is.
 *
 * @param purseLakh - What is left of the Purse, in lakh.
 * @returns A number from 0 (empty) to 1 (the full starting Purse).
 */
export function purseFractionOf(purseLakh: number): number {
  return Math.max(0, Math.min(1, purseLakh / PURSE_LAKH));
}

/**
 * Lists every Cricketer bought at the Auction, dearest first. Cricketers the server filled in at the end are
 * not sales, so they are left out.
 *
 * @param participants - Everyone in the Lobby.
 * @returns The sales.
 */
export function soldEntries(participants: readonly ParticipantView[]): SoldEntry[] {
  return participants
    .flatMap((person) =>
      person.franchise === null
        ? []
        : person.squad
            .filter((entry) => !entry.autoFilled)
            .map((entry) => ({
              cricketer: entry.cricketer,
              priceLakh: entry.priceLakh,
              buyerCode: person.franchise as string,
            })),
    )
    .sort((first, second) => second.priceLakh - first.priceLakh);
}

/** What decides the stage's mode. */
interface StageModeInput {
  /** True while a Lot is on the block. */
  hasLot: boolean;
  /** True once every Lot is done. */
  finished: boolean;
  /** The result being held on the stage, or null. */
  held: LotResult | null;
}

/**
 * Chooses what the Lot stage shows. A held result wins, so Sold or Unsold stays in the same place for a moment
 * even when the next Lot has already opened.
 *
 * @param input - Whether there is a Lot, whether the Auction is over and the held result.
 * @returns The mode.
 */
export function stageModeOf({ hasLot, finished, held }: StageModeInput): StageMode {
  if (held) return held.winnerId === null ? "unsold" : "sold";
  if (hasLot) return "live";
  return finished ? "done" : "waiting";
}

/**
 * Keeps a newly arrived result for {@link RESULT_HOLD_MS} so the stage can show it in place. A result already
 * present when the screen opens is not held, so reloading never replays an old sale.
 *
 * @param last - The Auction's last result, as the server describes it.
 * @returns The result to show on the stage right now, or null.
 */
export function useHeldResult(last: LotResult | null): LotResult | null {
  const [held, setHeld] = useState<LotResult | null>(null);
  const seen = useRef(last?.lot ?? null);
  const latest = useRef(last);
  latest.current = last;
  const lot = last?.lot ?? null;
  // Keyed on the Lot number, not the object: every snapshot brings a fresh object for the same result.
  useEffect(() => {
    if (lot === null || lot === seen.current) return;
    seen.current = lot;
    setHeld(latest.current);
    const timer = setTimeout(() => setHeld(null), RESULT_HOLD_MS);
    return () => clearTimeout(timer);
  }, [lot]);
  return held;
}

/** The numbers the draining bar's CSS reads. */
export interface ClockFractions {
  /** The time left, which the animation runs for, in milliseconds. */
  remainMs: number;
  /** How full the bar is when the animation starts (0 to 1). */
  frac: number;
}

/**
 * Works out how full the draining bar starts: the share of a full Lot clock that is left.
 *
 * @param remainingMs - Milliseconds left on the Lot.
 * @param fullMs - How long this Lot's whole clock runs.
 * @returns The time left and the starting fill.
 */
export function clockFractions(remainingMs: number, fullMs = COUNTDOWN_MS): ClockFractions {
  const remainMs = Math.max(0, Math.round(remainingMs));
  return { remainMs, frac: Math.min(1, remainMs / fullMs) };
}

/** The draining bar's numbers, held steady while the clock runs. */
export interface ClockAnchor extends ClockFractions {
  /** Changes when a bid (or a new Lot) restarts the clock; React restarts the animation with it. */
  key: string;
  /** How full the bar is right now, for people who see a still bar instead of an animation. */
  nowFrac: number;
}

/**
 * Keeps the draining bar's starting numbers steady between ticks, so the CSS animation is not restarted every
 * second. They are taken again only when the key changes, which happens when a bid moves the closing time.
 *
 * @param key - What identifies this run of the clock (the Lot and its closing time).
 * @param remainingMs - Milliseconds left right now.
 * @param fullMs - How long this Lot's whole clock runs.
 * @returns The anchored numbers, plus the fill right now.
 */
export function useClockAnchor(
  key: string,
  remainingMs: number,
  fullMs = COUNTDOWN_MS,
): ClockAnchor {
  const anchor = useRef<{ key: string; value: ClockFractions } | null>(null);
  if (anchor.current?.key !== key)
    anchor.current = { key, value: clockFractions(remainingMs, fullMs) };
  return { key, ...anchor.current.value, nowFrac: clockFractions(remainingMs, fullMs).frac };
}

/**
 * Counts the bids on a Lot from its price. Every bid must be the next price on the ladder, so the count is exact on
 * every screen, even one that never saw the earlier bids.
 *
 * @param bidLakh - The top bid, or null before the first one.
 * @param basePriceLakh - The Cricketer's Base Price.
 * @returns How many bids have been made.
 */
export function bidCountOf(bidLakh: number | null, basePriceLakh: number): number {
  if (bidLakh === null) return 0;
  let count = 1;
  for (let price = basePriceLakh; price < bidLakh; price = nextBidLakh(price, basePriceLakh)) {
    count += 1;
  }
  return count;
}

/**
 * Says whether a Lot has turned into a bid war: {@link WAR_BIDS} bids or more.
 *
 * @param bidLakh - The top bid, or null before the first one.
 * @param basePriceLakh - The Cricketer's Base Price.
 * @returns True once the war has started.
 */
export function isBidWar(bidLakh: number | null, basePriceLakh: number): boolean {
  return bidCountOf(bidLakh, basePriceLakh) >= WAR_BIDS;
}

/**
 * Gives a top bid that has just landed, for {@link SWEEP_MS}, so the stage can sweep once for it. A bid already
 * there when the screen opens is not new, and nothing is left behind to replay when motion is turned back on.
 *
 * @param lot - The Lot's number, or null with none on the block.
 * @param bidLakh - The top bid, or null before the first one.
 * @returns The new bid, or null.
 */
export function useFreshBid(lot: number | null, bidLakh: number | null): number | null {
  const [fresh, setFresh] = useState<number | null>(null);
  const seen = useRef({ lot, bidLakh });
  useEffect(() => {
    if (seen.current.lot === lot && seen.current.bidLakh === bidLakh) return;
    seen.current = { lot, bidLakh };
    setFresh(bidLakh);
    const timer = setTimeout(() => setFresh(null), SWEEP_MS);
    return () => clearTimeout(timer);
  }, [lot, bidLakh]);
  return fresh;
}
