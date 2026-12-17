import type { DeliveryEvent, MatchLog } from "./match.types";
import {
  CONDENSED_MILESTONES,
  CONDENSED_STORY_EVENTS,
  CONDENSED_WICKETS,
  FOUR_RUNS,
  MATCH_INNINGS,
  MILESTONE_STEP,
  NO_OVER_YET,
  SIX_RUNS,
  WICKET_OVER_BONUS,
} from "./match-derived.const";
import type {
  BattingLine,
  BowlingLine,
  Candidate,
  CandidatePool,
  CondensedEvent,
  InningsCard,
  OverLine,
  ResultCard,
  Scorecard,
  Side,
} from "./match-stats.schema";
import {
  compareRates,
  derivePlayerMatchStats,
  economyOf,
  strikeRateOf,
} from "./player-stats.engine";

/**
 * Picks the deliveries of the Match itself (not super overs), grouped by innings number.
 *
 * @param log - The Match log.
 * @returns The deliveries of each innings, in the order they were bowled.
 */
function matchDeliveries(log: MatchLog): Map<number, DeliveryEvent[]> {
  const byInnings = new Map<number, DeliveryEvent[]>();
  for (const event of log.events) {
    if (event.type !== "delivery" || event.innings > MATCH_INNINGS) continue;
    byInnings.set(event.innings, [...(byInnings.get(event.innings) ?? []), event]);
  }
  return byInnings;
}

/**
 * Works out which side batted in each innings.
 *
 * @param log - The Match log.
 * @returns A map from innings number to the batting side.
 */
function battingSides(log: MatchLog) {
  const sides = new Map<number, Side>();
  for (const event of log.events)
    if (event.type === "inningsStart") sides.set(event.innings, event.batting);
  return sides;
}

/**
 * Adds up an innings over by over: what each over scored and the team score when it ended.
 *
 * @param deliveries - The deliveries of one innings, in order.
 * @returns One line per over bowled, counting overs from 1.
 */
function oversOf(deliveries: DeliveryEvent[]): OverLine[] {
  const overs: OverLine[] = [];
  let teamRuns = 0;
  let teamWickets = 0;
  for (const ball of deliveries) {
    const runs = ball.batRuns + (ball.extra?.runs ?? 0);
    const wicket = ball.wicket ? 1 : 0;
    teamRuns += runs;
    teamWickets += wicket;
    const overNumber = ball.over + 1;
    const current = overs.at(-1);
    if (current?.over === overNumber) {
      current.runs += runs;
      current.wickets += wicket;
      current.teamRuns = teamRuns;
      current.teamWickets = teamWickets;
    } else {
      overs.push({ over: overNumber, runs, wickets: wicket, teamRuns, teamWickets });
    }
  }
  return overs;
}

/**
 * Builds one innings of a scorecard by replaying its deliveries.
 *
 * @param innings - The innings number.
 * @param batting - Which side batted.
 * @param deliveries - The deliveries of that innings, in order.
 * @returns The innings card.
 */
function buildInnings(innings: number, batting: Side, deliveries: DeliveryEvent[]): InningsCard {
  const batters = new Map<string, BattingLine>();
  const bowlers = new Map<string, BowlingLine>();
  const card: InningsCard = {
    innings,
    batting,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: { wides: 0, noBalls: 0 },
    batters: [],
    bowlers: [],
    fallOfWickets: [],
    overs: [],
  };
  /** Finds or starts a batter's line, so batters appear in the order they came in. */
  const batter = (playerId: string): BattingLine => {
    let line = batters.get(playerId);
    if (!line) {
      line = { playerId, runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: 0, out: null };
      batters.set(playerId, line);
    }
    return line;
  };
  for (const ball of deliveries) {
    const striker = batter(ball.striker);
    batter(ball.nonStriker);
    let bowler = bowlers.get(ball.bowler);
    if (!bowler) {
      bowler = { playerId: ball.bowler, legalBalls: 0, runs: 0, wickets: 0, economy: 0 };
      bowlers.set(ball.bowler, bowler);
    }
    const extraRuns = ball.extra?.runs ?? 0;
    card.runs += ball.batRuns + extraRuns;
    bowler.runs += ball.batRuns + extraRuns;
    if (ball.extra?.kind === "wide") card.extras.wides += extraRuns;
    if (ball.extra?.kind === "noBall") card.extras.noBalls += extraRuns;
    if (ball.legal) {
      card.legalBalls += 1;
      bowler.legalBalls += 1;
    }
    if (ball.extra?.kind !== "wide") striker.balls += 1;
    striker.runs += ball.batRuns;
    if (ball.batRuns === FOUR_RUNS) striker.fours += 1;
    if (ball.batRuns === SIX_RUNS) striker.sixes += 1;
    if (ball.wicket) {
      card.wickets += 1;
      const bowled = ball.wicket.kind !== "runOut";
      if (bowled) bowler.wickets += 1;
      batter(ball.wicket.playerOut).out = {
        kind: ball.wicket.kind,
        bowlerId: bowled ? ball.bowler : null,
        fielderId: ball.wicket.fielder,
      };
      card.fallOfWickets.push({
        wicket: card.wickets,
        runs: card.runs,
        playerId: ball.wicket.playerOut,
      });
    }
  }
  for (const line of batters.values()) line.strikeRate = strikeRateOf(line.runs, line.balls);
  for (const line of bowlers.values()) line.economy = economyOf(line.runs, line.legalBalls);
  card.batters = [...batters.values()];
  card.bowlers = [...bowlers.values()];
  card.overs = oversOf(deliveries);
  return card;
}

/**
 * Derives the full scorecard of a Match from its ball-by-ball log. Super overs are not part of the scorecard.
 *
 * @param log - The Match log.
 * @returns One card per innings of the Match.
 */
export function deriveScorecard(log: MatchLog): Scorecard {
  const sides = battingSides(log);
  const innings = [...matchDeliveries(log)]
    .sort(([first], [second]) => first - second)
    .map(([number, deliveries]) => buildInnings(number, sides.get(number) ?? "home", deliveries));
  return { innings };
}

/**
 * Derives the result card of a Match: the toss, each innings' score, the result and the Man of the Match (whoever earned
 * the most Award points; ties go to the better strike rate, then the better economy, then the lower id).
 *
 * @param log - The Match log.
 * @returns The result card.
 * @throws RangeError when the log has no toss or no deliveries.
 */
export function deriveResultCard(log: MatchLog): ResultCard {
  const toss = log.events.find((event) => event.type === "toss");
  if (!toss) throw new RangeError("a Match log starts with the toss");
  const scorecard = deriveScorecard(log);
  const stats = derivePlayerMatchStats(scorecard, log.result.winner).sort(
    (first, second) => second.points - first.points || compareRates(first, second),
  );
  const [topPlayer] = stats;
  if (!topPlayer) throw new RangeError("a Match log has at least one delivery");
  return {
    toss: { winner: toss.winner, decision: toss.decision },
    innings: scorecard.innings.map((innings) => ({
      batting: innings.batting,
      runs: innings.runs,
      wickets: innings.wickets,
      legalBalls: innings.legalBalls,
    })),
    winner: log.result.winner,
    margin: log.result.margin,
    superOverRounds: log.result.superOverRounds,
    decidedByCoin: log.result.decidedByCoin,
    manOfTheMatch: topPlayer.playerId,
  };
}

/**
 * Lists every milestone, wicket and over summary of a Match with how interesting each is.
 *
 * @param log - The Match log.
 * @returns The candidates in the order they happened.
 */
function candidates(log: MatchLog): CandidatePool {
  const out = {
    milestones: [] as Candidate[],
    wickets: [] as Candidate[],
    overs: [] as Candidate[],
  };
  let position = 0;
  for (const [innings, deliveries] of [...matchDeliveries(log)].sort(
    ([first], [second]) => first - second,
  )) {
    const runsBy = new Map<string, { runs: number; balls: number }>();
    let teamRuns = 0;
    let teamWickets = 0;
    let over = { number: NO_OVER_YET, runs: 0, wickets: 0 };
    /** Closes the over being counted and offers it as a summary. */
    const closeOver = () => {
      if (over.number === NO_OVER_YET) return;
      out.overs.push({
        event: {
          kind: "overSummary",
          innings,
          over: over.number,
          runs: over.runs,
          wickets: over.wickets,
          teamRuns,
          teamWickets,
        },
        priority: over.runs + over.wickets * WICKET_OVER_BONUS,
        position,
      });
    };
    for (const ball of deliveries) {
      // Close the previous over before counting this ball, so its summary sorts ahead of this ball's own events.
      if (ball.over !== over.number) {
        closeOver();
        over = { number: ball.over, runs: 0, wickets: 0 };
      }
      position += 1;
      const total = ball.batRuns + (ball.extra?.runs ?? 0);
      teamRuns += total;
      over.runs += total;
      const batter = runsBy.get(ball.striker) ?? { runs: 0, balls: 0 };
      runsBy.set(ball.striker, batter);
      const before = batter.runs;
      if (ball.extra?.kind !== "wide") batter.balls += 1;
      batter.runs += ball.batRuns;
      const crossed = Math.floor(batter.runs / MILESTONE_STEP);
      if (crossed > Math.floor(before / MILESTONE_STEP)) {
        out.milestones.push({
          event: {
            kind: "milestone",
            innings,
            over: ball.over,
            playerId: ball.striker,
            runs: crossed * MILESTONE_STEP,
            balls: batter.balls,
          },
          priority: crossed * MILESTONE_STEP,
          position,
        });
      }
      if (ball.wicket) {
        teamWickets += 1;
        over.wickets += 1;
        out.wickets.push({
          event: {
            kind: "wicket",
            innings,
            over: ball.over,
            playerId: ball.wicket.playerOut,
            dismissal: ball.wicket.kind,
            bowlerId: ball.wicket.kind === "runOut" ? null : ball.bowler,
            teamRuns,
            teamWickets,
          },
          priority: runsBy.get(ball.wicket.playerOut)?.runs ?? 0,
          position,
        });
      }
    }
    closeOver();
  }
  return out;
}

/**
 * Picks the most interesting candidates, keeping the order they happened in.
 *
 * @param pool - The candidates to choose from.
 * @param count - How many to keep at most.
 * @returns The chosen candidates, earliest first.
 */
function best(pool: Candidate[], count: number): Candidate[] {
  return [...pool]
    .sort((first, second) => second.priority - first.priority || first.position - second.position)
    .slice(0, count);
}

/**
 * Condenses a Match into about twelve to twenty events for the Eliminators: the best milestones, the biggest wickets,
 * the most eventful over summaries (filling whatever room is left) and, last, the result.
 *
 * @param log - The Match log.
 * @returns The events in the order they happened, ending with the result.
 */
export function deriveCondensedEvents(log: MatchLog): CondensedEvent[] {
  const pool = candidates(log);
  const milestones = best(pool.milestones, CONDENSED_MILESTONES);
  const wickets = best(pool.wickets, CONDENSED_WICKETS);
  const room = CONDENSED_STORY_EVENTS - milestones.length - wickets.length;
  const chosen = [...milestones, ...wickets, ...best(pool.overs, room)].sort(
    (first, second) => first.position - second.position,
  );
  const card = deriveResultCard(log);
  return [
    ...chosen.map((candidate) => candidate.event),
    { kind: "result", winner: card.winner, margin: card.margin, manOfTheMatch: card.manOfTheMatch },
  ];
}
