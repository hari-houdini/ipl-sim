import { SQUAD_SIZE } from "./auction-rules.const";
import type { BidRefusal, CricketerView, SquadTally } from "./protocol.schema";
import {
  HOME_COUNTRY,
  LOWEST_BASE_PRICE_LAKH,
  OVERSEAS_MAXIMUM,
  OVERSEAS_MINIMUM,
  ROLE_MAXIMUMS,
  ROLE_MINIMUMS,
  UNCAPPED_INDIAN_MINIMUM,
} from "./squad-rules.const";

/**
 * Says whether a Cricketer is Overseas (anyone who is not Indian).
 *
 * @param cricketer - The Cricketer.
 * @returns True when they are Overseas.
 */
export function isOverseas(cricketer: CricketerView): boolean {
  return cricketer.country !== HOME_COUNTRY;
}

/**
 * Counts what a Squad holds against the rules: each Role, Overseas, Uncapped Indian and the total.
 *
 * @param squad - The Cricketers in the Squad.
 * @returns The counts.
 */
export function tallySquad(squad: readonly CricketerView[]): SquadTally {
  const roles = { Batter: 0, Wicketkeeper: 0, "All-rounder": 0, Bowler: 0 };
  let overseas = 0;
  let uncappedIndian = 0;
  for (const cricketer of squad) {
    roles[cricketer.role] += 1;
    if (isOverseas(cricketer)) overseas += 1;
    else if (!cricketer.capped) uncappedIndian += 1;
  }
  return { roles, overseas, uncappedIndian, size: squad.length };
}

/**
 * Works out how many more Cricketers a Squad needs to meet every minimum. One Cricketer can count towards a Role and
 * towards Overseas or Uncapped Indian (never both of those), so the answer is the bigger of the Role shortfall and the
 * Overseas plus Uncapped Indian shortfall.
 *
 * @param tally - What the Squad holds.
 * @returns How many more Cricketers are needed.
 */
export function stillNeeded(tally: SquadTally): number {
  const roleShortfall = (Object.keys(ROLE_MINIMUMS) as (keyof typeof ROLE_MINIMUMS)[]).reduce(
    (total, role) => total + Math.max(0, ROLE_MINIMUMS[role] - tally.roles[role]),
    0,
  );
  // Nobody is both Overseas and an Uncapped Indian, so those two shortfalls add up.
  const originShortfall =
    Math.max(0, OVERSEAS_MINIMUM - tally.overseas) +
    Math.max(0, UNCAPPED_INDIAN_MINIMUM - tally.uncappedIndian);
  return Math.max(roleShortfall, originShortfall);
}

/**
 * Decides whether the Squad rules refuse a bid. The checks run in a fixed order so screen and server agree: Squad full,
 * Role at its maximum, Overseas at its maximum, bid above the Purse, then the two rules about the minimums: the Squad
 * must still have enough places left (`squad_minimums`) and what is left of the Purse must still pay for the Cricketers
 * needed (`purse_reserve`).
 *
 * shortcut: the reserve counts each missing Cricketer at the lowest Base Price in the pool, which is the cheapest the
 * Squad could possibly be completed; upgrade to the real cheapest unsold Cricketers if the rule proves too loose.
 *
 * @param squad - The bidder's Squad now.
 * @param cricketer - The Cricketer on the block.
 * @param purseLakh - What is left of the bidder's Purse, in lakh.
 * @param bidLakh - The price they would pay, in lakh.
 * @returns The rule that refuses the bid, or null when it is allowed.
 */
export function bidRefusal(
  squad: readonly CricketerView[],
  cricketer: CricketerView,
  purseLakh: number,
  bidLakh: number,
): BidRefusal | null {
  const tally = tallySquad(squad);
  if (tally.size >= SQUAD_SIZE) return "squad_full";
  if (tally.roles[cricketer.role] >= ROLE_MAXIMUMS[cricketer.role]) return "role_full";
  if (isOverseas(cricketer) && tally.overseas >= OVERSEAS_MAXIMUM) return "overseas_full";
  if (bidLakh > purseLakh) return "not_enough_purse";
  const after = tallySquad([...squad, cricketer]);
  const needed = stillNeeded(after);
  if (SQUAD_SIZE - after.size < needed) return "squad_minimums";
  if (purseLakh - bidLakh < needed * LOWEST_BASE_PRICE_LAKH) return "purse_reserve";
  return null;
}
