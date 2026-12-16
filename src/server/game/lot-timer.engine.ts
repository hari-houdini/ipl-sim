/** How long a Lot is shown before bidding opens, in milliseconds. */
export const PREVIEW_MS = 3000;
/** How long the first countdown runs once bidding opens, in milliseconds. */
export const COUNTDOWN_MS = 15000;
/** What the countdown is reset to on every bid, in milliseconds. */
export const BID_RESET_MS = 8000;

/** How long a Lot is shown in the accelerated round, in milliseconds. */
export const ACCELERATED_PREVIEW_MS = 1000;
/** How long the first countdown runs in the accelerated round, in milliseconds. */
export const ACCELERATED_COUNTDOWN_MS = 5000;
/** What the countdown is reset to on every bid in the accelerated round, in milliseconds. */
export const ACCELERATED_RESET_MS = 3000;

/** One Lot's clock: when it opened and when it will close if nobody bids. The accelerated round sets its own shorter times. */
export interface LotClock {
  openedAt: number;
  deadline: number;
  /** How long the preview lasts; the standard preview when missing. */
  previewMs?: number;
  /** What a bid resets the countdown to; the standard reset when missing. */
  resetMs?: number;
}

/**
 * Works out when a freshly opened Lot closes if nobody bids (preview plus countdown).
 *
 * @param openedAt - The time the Lot opened, in milliseconds since 1970.
 * @returns The closing time in the same unit.
 */
export function lotDeadline(openedAt: number): number {
  return openedAt + PREVIEW_MS + COUNTDOWN_MS;
}

/**
 * Works out the new closing time after a bid: always eight seconds from the bid.
 *
 * @param now - The moment the bid arrived, in milliseconds since 1970.
 * @returns The new closing time in the same unit.
 */
export function deadlineAfterBid(now: number): number {
  return now + BID_RESET_MS;
}

/**
 * Says whether a bid is allowed right now: not during the preview, and not at or after the deadline.
 *
 * @param lot - The Lot's clock.
 * @param now - The current time in milliseconds since 1970.
 * @returns `true` when the bid may be accepted.
 */
export function canBid(lot: LotClock, now: number): boolean {
  return now >= lot.openedAt + (lot.previewMs ?? PREVIEW_MS) && now < lot.deadline;
}

/** A Lot being auctioned: its clock plus the current top bid (`leader` is null until someone bids). */
export interface Lot extends LotClock {
  lot: number;
  leader: string | null;
  amount: number;
}

/**
 * Opens a Lot with no bids and the full preview-plus-countdown clock.
 *
 * @param lotNumber - Which Lot this is in the Auction, counting from 1.
 * @param now - The current time in milliseconds since 1970.
 * @returns The new Lot.
 */
export function openLot(lotNumber: number, now: number): Lot {
  return { lot: lotNumber, openedAt: now, deadline: lotDeadline(now), leader: null, amount: 0 };
}

/**
 * Opens a Lot in the accelerated round for Cricketers nobody bought: a short preview, a short countdown and a short reset.
 *
 * @param lotNumber - Which Lot this is in the Auction, counting from 1.
 * @param now - The current time in milliseconds since 1970.
 * @returns The new Lot.
 */
export function openAcceleratedLot(lotNumber: number, now: number): Lot {
  return {
    lot: lotNumber,
    openedAt: now,
    deadline: now + ACCELERATED_PREVIEW_MS + ACCELERATED_COUNTDOWN_MS,
    previewMs: ACCELERATED_PREVIEW_MS,
    resetMs: ACCELERATED_RESET_MS,
    leader: null,
    amount: 0,
  };
}

/** The answer to a bid: the Lot after it, or why it was refused. */
export type BidResult = { ok: true; lot: Lot } | { ok: false; reason: "closed" | "too low" };

/**
 * Applies a bid. It is refused during the preview and at or after the deadline ("closed"), or when it is
 * not above the top bid ("too low"). An accepted bid becomes the top bid and resets the clock to eight seconds.
 *
 * @param lot - The Lot being bid on.
 * @param bidder - Who is bidding.
 * @param amount - The bid.
 * @param now - When the bid arrived, in milliseconds since 1970.
 * @returns The updated Lot, or the reason for refusal.
 */
export function placeBid(lot: Lot, bidder: string, amount: number, now: number): BidResult {
  if (!canBid(lot, now)) return { ok: false, reason: "closed" };
  if (amount <= lot.amount) return { ok: false, reason: "too low" };
  return {
    ok: true,
    lot: { ...lot, leader: bidder, amount, deadline: now + (lot.resetMs ?? BID_RESET_MS) },
  };
}

/**
 * Describes a newly opened Lot as a delta body (the room adds the number and time).
 *
 * @param lot - The Lot that just opened.
 * @returns The delta body.
 */
export function lotOpenedDelta(lot: Lot) {
  return { type: "lotOpened", lot: lot.lot, openedAt: lot.openedAt, deadline: lot.deadline };
}

/**
 * Describes an accepted bid as a delta body, including the new closing time.
 *
 * @param lot - The Lot after the bid.
 * @returns The delta body.
 */
export function bidDelta(lot: Lot) {
  return {
    type: "bid",
    lot: lot.lot,
    bidder: lot.leader,
    amount: lot.amount,
    deadline: lot.deadline,
  };
}

/**
 * Describes a closed Lot as a delta body. The winner is null when nobody bid.
 *
 * @param lot - The Lot as it stood when it closed.
 * @param roll - The seeded random number drawn for this result.
 * @returns The delta body.
 */
export function lotEndedDelta(lot: Lot, roll: number) {
  return { type: "lotEnded", lot: lot.lot, winner: lot.leader, amount: lot.amount, roll };
}
