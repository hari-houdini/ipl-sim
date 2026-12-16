import { SQUAD_SIZE } from "../server/protocol/auction-rules.const";
import type { BidRefusal, CricketerView } from "../server/protocol/protocol.schema";
import {
  LOWEST_BASE_PRICE_LAKH,
  OVERSEAS_MAXIMUM,
  ROLE_MAXIMUMS,
} from "../server/protocol/squad-rules.const";
import { bidRefusal, stillNeeded, tallySquad } from "../server/protocol/squad-rules.service";
import { formatLakh } from "./money.service";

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
  /** The Cricketers in the viewer's Squad. */
  squad: readonly CricketerView[];
  /** The Cricketer on the block. */
  cricketer: CricketerView;
}

/**
 * Explains in plain words which Squad rule blocked a bid, with the numbers that matter.
 *
 * @param refusal - The rule that blocked it.
 * @param situation - The Squad, Purse and price involved.
 * @returns A sentence.
 */
export function explainRefusal(refusal: BidRefusal, situation: BidSituation): string {
  const { cricketer, squad, purseLakh, nextBidLakh } = situation;
  switch (refusal) {
    case "squad_full":
      return `Your Squad is full (${SQUAD_SIZE} of ${SQUAD_SIZE}).`;
    case "role_full":
      return `You already have ${ROLE_MAXIMUMS[cricketer.role]} ${cricketer.role}s, the most a Squad may hold.`;
    case "overseas_full":
      return `You already have ${OVERSEAS_MAXIMUM} Overseas Cricketers, the most a Squad may hold.`;
    case "not_enough_purse":
      return "You do not have enough Purse for that bid.";
    case "squad_minimums": {
      const needed = stillNeeded(tallySquad([...squad, cricketer]));
      return `Buying ${cricketer.name} would leave only ${SQUAD_SIZE - squad.length - 1} places for the ${needed} Cricketers you still need to reach the Squad minimums.`;
    }
    case "purse_reserve": {
      const needed = stillNeeded(tallySquad([...squad, cricketer]));
      return `That bid would leave ${formatLakh(purseLakh - nextBidLakh)}, too little to still reach the Squad minimums (${needed} more ${needed === 1 ? "Cricketer" : "Cricketers"} at ${formatLakh(LOWEST_BASE_PRICE_LAKH)} or more each).`;
    }
  }
}

/**
 * Says why the viewer cannot bid right now, or null when they can. The Squad rules come first and in the order the
 * server checks them, so the screen and the server give the same reason.
 *
 * @param situation - The Lot's state and the viewer's Purse and Squad.
 * @returns A sentence, or null.
 */
export function bidBlockReason(situation: BidSituation): string | null {
  const refusal = bidRefusal(
    situation.squad,
    situation.cricketer,
    situation.purseLakh,
    situation.nextBidLakh,
  );
  if (refusal) return explainRefusal(refusal, situation);
  if (situation.previewing) return "Bidding opens when the preview ends.";
  if (situation.closed) return "Waiting for the next Lot.";
  if (situation.leading) return "You have the top bid.";
  return null;
}
