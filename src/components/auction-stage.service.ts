import { useEffect, useRef, useState } from "react";
import { PURSE_LAKH, SQUAD_SIZE } from "../server/protocol/auction-rules.const";
import type { LotResult, ParticipantView } from "../server/protocol/protocol.schema";
import { LOWEST_BASE_PRICE_LAKH } from "../server/protocol/squad-rules.const";

/** How long the stage keeps showing how the last Lot ended before it moves on, in milliseconds. */
export const RESULT_HOLD_MS = 2500;

/** The longest a Lot's clock runs (the first countdown), in milliseconds; the draining bar starts full at this length. */
export const LOT_CLOCK_MS = 15_000;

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
  /** The buyer's name. */
  buyerName: string;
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
              buyerName: person.name,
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
 * @returns The time left and the starting fill.
 */
export function clockFractions(remainingMs: number): ClockFractions {
  const remainMs = Math.max(0, Math.round(remainingMs));
  return { remainMs, frac: Math.min(1, remainMs / LOT_CLOCK_MS) };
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
 * @returns The anchored numbers, plus the fill right now.
 */
export function useClockAnchor(key: string, remainingMs: number): ClockAnchor {
  const anchor = useRef<{ key: string; value: ClockFractions } | null>(null);
  if (anchor.current?.key !== key) anchor.current = { key, value: clockFractions(remainingMs) };
  return { key, ...anchor.current.value, nowFrac: clockFractions(remainingMs).frac };
}
