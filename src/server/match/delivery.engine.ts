import {
  type BallContext,
  dismissalWeights,
  OUTCOME_RUNS,
  outcomeWeights,
} from "./ball-outcome.engine";
import {
  BALLS_PER_OVER,
  CLUTCH_NEUTRAL,
  CLUTCH_WEIGHT,
  DEATH_FROM_OVER,
  EXTRA_RUNS,
  FIELDER_BASE_WEIGHT,
  FIELDING_NEUTRAL,
  KEEPER_FIELDER_BONUS,
  MAX_EDGE,
  NO_BALL_CHANCE,
  PAR_RUN_RATE,
  PRESSURE_MAX,
  PRESSURE_MIN,
  RUN_OUT_NON_STRIKER_CHANCE,
  WIDE_CHANCE,
} from "./match.const";
import type { DismissalKind, MatchPlayer } from "./match.types";
import type { DeliveryResult, MatchContext } from "./match-context.types";
import { required } from "./match-guards.service";

/**
 * A player's form multiplier this Match.
 *
 * @param ctx - The Match-wide state.
 * @param p - The player.
 * @returns A number near 1.
 */
export function formOf(ctx: MatchContext, p: MatchPlayer): number {
  return ctx.form.get(p.id) ?? 1;
}

/** What one delivery needs to know. */
export interface DeliveryState {
  /** The innings number: 1 and 2 are the Match, 3 and up are super overs. */
  innings: number;
  /** The over, counting from 0. */
  over: number;
  /** Legal balls already bowled in this over. */
  ball: number;
  /** Who is bowling. */
  bowler: MatchPlayer;
  /** Who faces the ball. */
  striker: MatchPlayer;
  /** Who is at the other end. */
  nonStriker: MatchPlayer;
  /** The fielding side's XI. */
  fieldingXi: MatchPlayer[];
  /** Whether this is a super over. */
  superOver: boolean;
  /** A small edge for the batting side when it is the home side, or against it when it is the away side. */
  homeEdge: number;
  /** The runs to beat when chasing, or null when batting first. */
  target: number | null;
  /** Runs the batting side has so far this innings. */
  runs: number;
  /** Legal balls bowled so far this innings. */
  legalBalls: number;
  /** Legal balls in the whole innings. */
  maxBalls: number;
}

/**
 * Bowls one delivery: a wide, a no-ball, or a legal ball with a runs-or-wicket result.
 *
 * @param ctx - The Match-wide state.
 * @param d - The situation.
 * @returns The event, the runs it adds, the runs off the bat and whether the ball was legal.
 */
export function bowlDelivery(ctx: MatchContext, d: DeliveryState): DeliveryResult {
  const base = {
    type: "delivery" as const,
    innings: d.innings,
    over: d.over,
    ball: d.ball,
    bowler: d.bowler.id,
    striker: d.striker.id,
    nonStriker: d.nonStriker.id,
  };
  const roll = ctx.rng.next();
  if (roll < WIDE_CHANCE) {
    return {
      event: {
        ...base,
        legal: false,
        batRuns: 0,
        extra: { kind: "wide" as const, runs: EXTRA_RUNS },
        wicket: null,
      },
      runs: EXTRA_RUNS,
      batRuns: 0,
      legal: false,
    };
  }
  const noBall = roll < WIDE_CHANCE + NO_BALL_CHANCE;
  const weights = outcomeWeights(situation(ctx, d));
  if (noBall) weights.wicket = 0;
  const outcome = ctx.rng.pick(weights);
  if (outcome === "wicket") {
    const wicket = dismiss(ctx, d);
    return {
      event: { ...base, legal: true, batRuns: 0, extra: null, wicket },
      runs: 0,
      batRuns: 0,
      legal: true,
    };
  }
  const batRuns = OUTCOME_RUNS[outcome];
  const extra = noBall ? { kind: "noBall" as const, runs: EXTRA_RUNS } : null;
  return {
    event: { ...base, legal: !noBall, batRuns, extra, wicket: null },
    runs: batRuns + (extra?.runs ?? 0),
    batRuns,
    legal: !noBall,
  };
}

/**
 * Describes the pressures on the next ball.
 *
 * @param ctx - The Match-wide state.
 * @param d - The delivery state.
 * @returns The context the odds are worked out from.
 */
function situation(ctx: MatchContext, d: DeliveryState): BallContext {
  const lateOrSuper = d.superOver || d.over >= DEATH_FROM_OVER;
  const clutch = lateOrSuper ? (d.striker.clutch - CLUTCH_NEUTRAL) * CLUTCH_WEIGHT : 0;
  const batting = d.striker.batting * formOf(ctx, d.striker) + clutch;
  const bowling = d.bowler.bowling * formOf(ctx, d.bowler);
  const avgFielding = d.fieldingXi.reduce((sum, p) => sum + p.fielding, 0) / d.fieldingXi.length;
  const ballsLeft = d.maxBalls - d.legalBalls;
  const requiredRate =
    d.target === null ? 0 : ((d.target + 1 - d.runs) * BALLS_PER_OVER) / Math.max(ballsLeft, 1);
  const pressure =
    d.target === null
      ? 0
      : Math.max(
          PRESSURE_MIN,
          Math.min(PRESSURE_MAX, (requiredRate - PAR_RUN_RATE) / PAR_RUN_RATE),
        );
  const edge = (batting - bowling) / 100 + ctx.pitchBias + d.homeEdge;
  return {
    edge: Math.max(-MAX_EDGE, Math.min(MAX_EDGE, edge)),
    over: d.over,
    pressure,
    fielding: (avgFielding - FIELDING_NEUTRAL) / 100,
  };
}

/**
 * Chooses how a batter is out and who is credited.
 *
 * @param ctx - The Match-wide state.
 * @param d - The delivery state.
 * @returns The dismissal.
 */
function dismiss(ctx: MatchContext, d: DeliveryState) {
  const keeper = d.fieldingXi.find((p) => p.role === "Wicketkeeper");
  const kind: DismissalKind = ctx.rng.pick(dismissalWeights(keeper !== undefined));
  const playerOut =
    kind === "runOut" && ctx.rng.next() < RUN_OUT_NON_STRIKER_CHANCE
      ? d.nonStriker.id
      : d.striker.id;
  let fielder: string | null = null;
  if (kind === "stumped") fielder = required(keeper).id;
  else if (kind === "caught" || kind === "runOut") {
    const weights = Object.fromEntries(
      d.fieldingXi.map((p) => [
        p.id,
        p.fielding + FIELDER_BASE_WEIGHT + (p.role === "Wicketkeeper" ? KEEPER_FIELDER_BONUS : 0),
      ]),
    );
    fielder = ctx.rng.pick(weights);
  }
  return { kind, playerOut, fielder };
}
