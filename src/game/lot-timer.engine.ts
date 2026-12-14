/** How long a Lot is shown before bidding opens, in milliseconds. */
export const PREVIEW_MS = 3000;
/** How long the first countdown runs once bidding opens, in milliseconds. */
export const COUNTDOWN_MS = 15000;
/** What the countdown is reset to on every bid, in milliseconds. */
export const BID_RESET_MS = 8000;

/** One Lot's clock: when it opened and when it will close if nobody bids. */
export interface LotClock {
  openedAt: number;
  deadline: number;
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
  return now >= lot.openedAt + PREVIEW_MS && now < lot.deadline;
}

/**
 * Says how long until a deadline, never below zero, for setting an alarm.
 *
 * @param deadline - The target time in milliseconds since 1970.
 * @param now - The current time in the same unit.
 * @returns The wait in milliseconds.
 */
export function msUntil(deadline: number, now: number): number {
  return Math.max(0, deadline - now);
}
