import { SQUAD_SIZE } from "../server/protocol/auction-rules.const";

/** What the Bid button needs to know to decide whether to say "wait". */
export interface BidSituation {
  /** True while the Lot is still in its preview. */
  previewing: boolean;
  /** True once the countdown has run out. */
  closed: boolean;
  /** True when the viewer already has the top bid. */
  leading: boolean;
  /** The price of the next bid, in lakh. */
  nextBidLakh: number;
  /** What is left of the viewer's Purse, in lakh. */
  purseLakh: number;
  /** How many Cricketers are in the viewer's Squad. */
  squadSize: number;
}

/**
 * Says why the viewer cannot bid right now, or null when they can. The reasons come in the same order the server checks
 * them (Squad full, Purse, then the Lot itself), so the screen and the server agree.
 *
 * @param situation - The Lot's state and the viewer's Purse and Squad.
 * @returns A sentence, or null.
 */
export function bidBlockReason(situation: BidSituation): string | null {
  if (situation.squadSize >= SQUAD_SIZE) return "Your Squad is full.";
  if (situation.previewing) return "Bidding opens when the preview ends.";
  if (situation.closed) return "Waiting for the next Lot.";
  if (situation.leading) return "You have the top bid.";
  if (situation.nextBidLakh > situation.purseLakh)
    return "You do not have enough Purse for that bid.";
  return null;
}
