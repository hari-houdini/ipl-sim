import { AWARD_WEIGHTS } from "../server/match/award-weights.const";
import type { AwardsView, AwardWinnerView } from "../server/protocol/protocol.schema";
import { formatLakh } from "./money.service";

/** One Award as words: its name and what to say about the winner. */
export interface AwardLine {
  /** The Award's name, such as "Orange Cap". */
  title: string;
  /** The winner and the figures behind it, or "Not awarded". */
  text: string;
}

/** Multiplying by this, rounding and dividing back keeps one decimal place. */
const ONE_DECIMAL_FACTOR = 10;
/** How many decimal places economy is shown with. */
const ECONOMY_DECIMALS = 2;
/** What to say when nobody qualified for an Award. */
const NOT_AWARDED = "Not awarded: nobody qualified.";

/**
 * Rounds a number to one decimal place for display, dropping a trailing ".0".
 *
 * @param value - The number.
 * @returns For example "701.5" or "640".
 */
function oneDecimal(value: number): string {
  return `${Math.round(value * ONE_DECIMAL_FACTOR) / ONE_DECIMAL_FACTOR}`;
}

/**
 * Writes every Award as a title and a sentence, in the order they are announced.
 *
 * @param awards - The Awards.
 * @param noteFor - Says who runs a Franchise for display (an owner's name, "You", or null for a Bot's Franchise).
 * @returns One line per Award.
 */
export function awardLines(
  awards: AwardsView,
  noteFor: (franchise: string) => string | null,
): AwardLine[] {
  /**
   * Names a Franchise with who runs it.
   *
   * @param code - The Franchise code.
   * @returns For example "MI (Ann)" or "RCB".
   */
  const team = (code: string) => {
    const note = noteFor(code);
    return note ? `${code} (${note})` : code;
  };
  /**
   * Names a Cricketer with their Franchise and its owner.
   *
   * @param who - The winner.
   * @returns For example "Star Bat (CSK, You)".
   */
  const person = (who: AwardWinnerView) => {
    const note = noteFor(who.franchise);
    return `${who.name} (${who.franchise}${note ? `, ${note}` : ""})`;
  };
  /**
   * Writes a Cricketer Award, or says it was not given.
   *
   * @param title - The Award's name.
   * @param who - The winner, or null.
   * @param figures - The figures behind the win.
   * @returns The line.
   */
  const cricketer = (
    title: string,
    who: AwardWinnerView | null,
    figures: (winner: AwardWinnerView) => string,
  ): AwardLine => ({
    title,
    text: who ? `${person(who)}: ${figures(who)}.` : NOT_AWARDED,
  });
  return [
    { title: "Champion", text: `${team(awards.champion)} won the Final.` },
    cricketer(
      "Orange Cap",
      awards.orangeCap,
      (who) => `${who.runs} runs, strike rate ${oneDecimal(who.strikeRate)}`,
    ),
    cricketer(
      "Purple Cap",
      awards.purpleCap,
      (who) => `${who.wickets} wickets, economy ${who.economy.toFixed(ECONOMY_DECIMALS)}`,
    ),
    cricketer(
      "Most Valuable Cricketer",
      awards.mostValuable,
      (who) => `${oneDecimal(who.points)} points`,
    ),
    cricketer("Emerging Cricketer", awards.emerging, (who) => `${oneDecimal(who.points)} points`),
    cricketer(
      "Best Buy",
      awards.bestBuy,
      (who) =>
        `bought for ${formatLakh(who.pricePaidLakh)}, ${oneDecimal(who.points)} points, ${oneDecimal(who.value)} of value above the price`,
    ),
    {
      title: "Best-managed Squad",
      text: awards.squadValue
        ? `${team(awards.squadValue.franchise)}: ${oneDecimal(awards.squadValue.value)} points of value for its Purse.`
        : NOT_AWARDED,
    },
  ];
}

/**
 * Explains the published points formula in words, straight from the weights the game uses.
 *
 * @returns A short paragraph.
 */
export function pointsFormulaText(): string {
  const { run, wicket, fieldingAction, winningSideMultiplier, stage, pricePerLakh } = AWARD_WEIGHTS;
  return `${run} point for each run, ${wicket} points for each wicket and ${fieldingAction} points for each catch, stumping or run-out. Players on the winning side score ${winningSideMultiplier} times as much. Matches count ${stage.league} times in the League, ${stage.qualifier} times in the Qualifiers and the Eliminator, and ${stage.final} times in the Final. Best Buy and the best-managed Squad take off ${pricePerLakh} points for every lakh paid at the Auction.`;
}
