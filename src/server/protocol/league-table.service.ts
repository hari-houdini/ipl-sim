import { QUALIFIERS } from "../game/eliminators.const";
import { BALLS_PER_OVER, MATCH_OVERS, MATCH_WICKETS } from "../match/match.const";
import type { LeagueMatchView, LeagueView, StandingRow } from "./protocol.schema";

/** Points for a win. */
const WIN_POINTS = 2;
/** How many recent results the form column shows. */
const FORM_LENGTH = 5;

/**
 * Works out the League table from the matches revealed so far. Points are two for a win; Net Run Rate (runs per over
 * scored minus runs per over conceded, counting a side bowled out as having faced its full twenty overs) breaks ties.
 *
 * @param codes - Every Franchise code, so Franchises that have not played yet still appear.
 * @param matches - The revealed matches, in the order they were played.
 * @returns One row per Franchise, best first.
 */
export function leagueTable(
  codes: readonly string[],
  matches: readonly LeagueMatchView[],
): StandingRow[] {
  const rows = new Map<string, StandingRow>(
    codes.map((code) => [code, { code, played: 0, won: 0, lost: 0, points: 0, nrr: 0, form: [] }]),
  );
  const totals = new Map(
    codes.map((code) => [code, { scored: 0, faced: 0, conceded: 0, bowled: 0 }]),
  );
  for (const result of matches) {
    const sides = { home: result.home, away: result.away };
    for (const innings of result.innings) {
      const batting = sides[innings.batting];
      const bowling = batting === result.home ? result.away : result.home;
      const balls =
        innings.wickets >= MATCH_WICKETS ? MATCH_OVERS * BALLS_PER_OVER : innings.legalBalls;
      const battingTotals = totals.get(batting);
      const bowlingTotals = totals.get(bowling);
      if (battingTotals) {
        battingTotals.scored += innings.runs;
        battingTotals.faced += balls;
      }
      if (bowlingTotals) {
        bowlingTotals.conceded += innings.runs;
        bowlingTotals.bowled += balls;
      }
    }
    for (const side of ["home", "away"] as const) {
      const row = rows.get(sides[side]);
      if (!row) continue;
      const won = result.winner === side;
      row.played += 1;
      row.won += won ? 1 : 0;
      row.lost += won ? 0 : 1;
      row.points += won ? WIN_POINTS : 0;
      const outcome: "W" | "L" = won ? "W" : "L";
      row.form = [...row.form, outcome].slice(-FORM_LENGTH);
    }
  }
  for (const [code, row] of rows) {
    const tally = totals.get(code);
    if (!tally || tally.faced === 0 || tally.bowled === 0) continue;
    row.nrr =
      tally.scored / (tally.faced / BALLS_PER_OVER) -
      tally.conceded / (tally.bowled / BALLS_PER_OVER);
  }
  return [...rows.values()].sort(
    (first, second) =>
      second.points - first.points ||
      second.nrr - first.nrr ||
      first.code.localeCompare(second.code),
  );
}

/**
 * Picks the Franchises that reach the Eliminators: the top of the League table.
 *
 * @param table - The League table, best first.
 * @returns The codes of the top four, best first.
 */
export function qualifiersOf(table: readonly StandingRow[]): string[] {
  return table.slice(0, QUALIFIERS).map((row) => row.code);
}

/**
 * Says whether every League match has been revealed.
 *
 * @param league - The League so far.
 * @returns True when no match is left to reveal.
 */
export function leagueIsOver(league: Pick<LeagueView, "revealed" | "matchesTotal">): boolean {
  return league.revealed.length >= league.matchesTotal;
}

/**
 * Says whether more than half of a group agrees.
 *
 * @param agreeing - How many in the group agree.
 * @param total - How many are in the group.
 * @returns True when the agreeing people are strictly more than half of the group.
 */
export function isMajority(agreeing: number, total: number): boolean {
  return agreeing > total / 2;
}
