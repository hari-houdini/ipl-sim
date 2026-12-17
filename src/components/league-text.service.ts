import { BALLS_PER_OVER } from "../server/match/match.const";
import type { LeagueMatchView } from "../server/protocol/protocol.schema";

/** How many decimal places Net Run Rate is shown with. */
const NRR_DECIMALS = 3;

/**
 * Writes a number of legal balls as overs the way cricket does: 117 balls is 19.3 overs.
 *
 * @param legalBalls - Balls bowled that count towards the over.
 * @returns The overs, such as "20" or "19.3".
 */
export function formatOvers(legalBalls: number): string {
  const whole = Math.floor(legalBalls / BALLS_PER_OVER);
  const extra = legalBalls % BALLS_PER_OVER;
  return extra === 0 ? `${whole}` : `${whole}.${extra}`;
}

/**
 * Picks the Franchise code for a side of a match.
 *
 * @param match - The match.
 * @param side - Home or away.
 * @returns The Franchise code.
 */
export function sideCode(match: LeagueMatchView, side: "home" | "away"): string {
  return side === "home" ? match.home : match.away;
}

/**
 * Says who won the toss and what they chose.
 *
 * @param match - The match.
 * @returns A sentence.
 */
export function tossSentence(match: LeagueMatchView): string {
  const winner = sideCode(match, match.toss.winner);
  return `${winner} won the toss and chose to ${match.toss.decision}.`;
}

/**
 * Writes each innings as a score line, in the order they were played.
 *
 * @param match - The match.
 * @returns One line per innings, such as "MI 150/7 (20 overs)".
 */
export function scoreLine(match: LeagueMatchView): string[] {
  return match.innings.map((innings) => {
    const code = sideCode(match, innings.batting);
    return `${code} ${innings.runs}/${innings.wickets} (${formatOvers(innings.legalBalls)} overs)`;
  });
}

/**
 * Says who won and by how much.
 *
 * @param match - The match.
 * @returns A sentence such as "CSK won by 4 wickets."
 */
export function resultSentence(match: LeagueMatchView): string {
  const winner = sideCode(match, match.winner);
  if (match.margin.kind === "superOver") return `${winner} won in a super over.`;
  const unit = match.margin.kind === "runs" ? "run" : "wicket";
  return `${winner} won by ${match.margin.value} ${unit}${match.margin.value === 1 ? "" : "s"}.`;
}

/**
 * Writes Net Run Rate with a sign and three decimals.
 *
 * @param nrr - The Net Run Rate.
 * @returns Text such as "+0.457".
 */
export function formatNrr(nrr: number): string {
  const text = nrr.toFixed(NRR_DECIMALS);
  return nrr > 0 ? `+${text}` : text;
}
