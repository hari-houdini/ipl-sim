import type { LeagueEntry } from "../game/league.schema";
import { LEAGUE_MATCHES } from "../game/league-schedule.const";
import { leagueSchedule } from "../game/league-schedule.engine";
import { revealedCount, revealTimes } from "../game/tournament-clock.engine";
import { PITCH_HINTS, VENUES } from "../game/venue.const";
import { deriveMatchSeed, simulateMatch } from "../match/match.engine";
import type { MatchSide } from "../match/match.types";
import { deriveResultCard, deriveScorecard } from "../match/match-derived.engine";
import type { Scorecard } from "../match/match-stats.schema";
import type { LeagueMatchView, LeagueView } from "../protocol/protocol.schema";
import { ScorecardView } from "../protocol/protocol.schema";
import { cricketerNameOf, matchPlayerOf } from "./mock-pool.const";

/**
 * Swaps a Cricketer's id for their name, leaving a missing id (no bowler, no fielder) as null.
 *
 * @param id - The Cricketer's id, or null.
 * @returns Their name, or null.
 */
function nameOrNull(id: string | null): string | null {
  return id && cricketerNameOf(id);
}

/**
 * Swaps every Cricketer id on a scorecard for their name, so it can be shown to everyone. The result is parsed with the
 * scorecard view schema, which drops anything it does not list, so nothing hidden can slip through.
 *
 * @param scorecard - The scorecard derived from a match log.
 * @returns The same figures with names instead of ids.
 */
function namedScorecard(scorecard: Scorecard): ScorecardView {
  return ScorecardView.parse({
    innings: scorecard.innings.map((innings) => ({
      ...innings,
      batters: innings.batters.map(({ playerId, out, ...line }) => ({
        ...line,
        name: cricketerNameOf(playerId),
        out: out && {
          kind: out.kind,
          bowler: nameOrNull(out.bowlerId),
          fielder: nameOrNull(out.fielderId),
        },
      })),
      bowlers: innings.bowlers.map(({ playerId, ...line }) => ({
        ...line,
        name: cricketerNameOf(playerId),
      })),
      fallOfWickets: innings.fallOfWickets.map(({ playerId, ...line }) => ({
        ...line,
        name: cricketerNameOf(playerId),
      })),
    })),
  });
}

/**
 * The mock's League Phase: it plays all seventy matches when the phase starts and then reveals one result card at a time
 * on the tournament clock, so everyone (including someone who reconnects) sees the same cards at the same moments. The
 * mock has no timer, so it catches up whenever it is asked.
 */
export class MockLeague {
  /** Every match's result card, in season order, ready to be revealed. */
  private readonly cards: LeagueMatchView[];
  /** When each card is revealed, in milliseconds after the start. */
  private readonly times: number[];
  /** When the League Phase started on the server's clock. */
  private startedAt = 0;
  /** How many cards have been revealed so far. */
  private revealed = 0;

  /**
   * Plays the whole season from the team lists, with every random choice coming from the Lobby's code.
   *
   * @param code - The Lobby code, which seeds the fixtures, the match seeds and the reveal times.
   * @param entries - Every Franchise's team list.
   * @throws RangeError when a team list is illegal or there are not exactly ten Franchises.
   */
  constructor(code: string, entries: readonly LeagueEntry[]) {
    const sides = new Map<string, MatchSide>(
      entries.map((entry) => [
        entry.franchise,
        {
          franchiseId: entry.franchise,
          xi: entry.xi.map(matchPlayerOf),
          impact: matchPlayerOf(entry.impactPlayer),
        },
      ]),
    );
    const secretSeed = `mock-secret-seed|${code}`;
    this.cards = leagueSchedule([...sides.keys()], code).map((fixture, index) => {
      const home = sides.get(fixture.home) as MatchSide;
      const away = sides.get(fixture.away) as MatchSide;
      const venue = VENUES[fixture.home];
      const number = index + 1;
      const log = simulateMatch({
        home,
        away,
        venue: { pitch: venue.pitch },
        seed: deriveMatchSeed(secretSeed, `league-${number}`),
      });
      const card = deriveResultCard(log);
      return {
        ...card,
        number,
        home: fixture.home,
        away: fixture.away,
        venue: venue.ground,
        pitchHint: PITCH_HINTS[venue.pitch],
        manOfTheMatch: cricketerNameOf(card.manOfTheMatch),
        scorecard: namedScorecard(deriveScorecard(log)),
      };
    });
    this.times = revealTimes(LEAGUE_MATCHES, code);
  }

  /**
   * Starts the tournament clock.
   *
   * @param now - The server's clock, in milliseconds.
   */
  start(now: number) {
    this.startedAt = now;
  }

  /**
   * Reveals every card that is due by now.
   *
   * @param now - The server's clock, in milliseconds.
   * @returns The newly revealed cards with the moment each was due, oldest first.
   */
  advanceTo(now: number): { at: number; match: LeagueMatchView }[] {
    const due = revealedCount(this.times, now - this.startedAt);
    const newlyRevealed = this.cards.slice(this.revealed, due).map((match, offset) => ({
      at: this.startedAt + this.times[this.revealed + offset],
      match,
    }));
    this.revealed = due;
    return newlyRevealed;
  }

  /**
   * What everyone sees of the League Phase so far.
   *
   * @returns The total number of matches and the cards revealed.
   */
  view(): LeagueView {
    return { matchesTotal: this.cards.length, revealed: this.cards.slice(0, this.revealed) };
  }
}
