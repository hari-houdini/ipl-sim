import {
  type BallContext,
  dismissalWeights,
  OUTCOME_RUNS,
  outcomeWeights,
} from "./ball-outcome.engine";
import {
  BALLS_PER_OVER,
  DEATH_FROM_OVER,
  MAX_EDGE,
  NO_BALL_CHANCE,
  WIDE_CHANCE,
} from "./match.const";
import type { DismissalKind, MatchPlayer } from "./match.types";
import type { MatchContext } from "./match-context.types";
import { must } from "./match-helpers.service";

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
  innings: number;
  over: number;
  ball: number;
  bowler: MatchPlayer;
  striker: MatchPlayer;
  nonStriker: MatchPlayer;
  fieldingXi: MatchPlayer[];
  superOver: boolean;
  /** A small edge for the batting side when it is the home side, or against it when it is the away side. */
  homeEdge: number;
  target: number | null;
  runs: number;
  legalBalls: number;
  maxBalls: number;
}

/**
 * Bowls one delivery: a wide, a no-ball, or a legal ball with a runs-or-wicket result.
 *
 * @param ctx - The Match-wide state.
 * @param d - The situation.
 * @returns The event, the runs it adds, the runs off the bat and whether the ball was legal.
 */
export function bowlDelivery(ctx: MatchContext, d: DeliveryState) {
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
        extra: { kind: "wide" as const, runs: 1 },
        wicket: null,
      },
      runs: 1,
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
  const extra = noBall ? { kind: "noBall" as const, runs: 1 } : null;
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
  const clutch = lateOrSuper ? (d.striker.clutch - 50) * 0.15 : 0;
  const batting = d.striker.batting * formOf(ctx, d.striker) + clutch;
  const bowling = d.bowler.bowling * formOf(ctx, d.bowler);
  const avgFielding = d.fieldingXi.reduce((sum, p) => sum + p.fielding, 0) / d.fieldingXi.length;
  const ballsLeft = d.maxBalls - d.legalBalls;
  const required =
    d.target === null ? 0 : ((d.target + 1 - d.runs) * BALLS_PER_OVER) / Math.max(ballsLeft, 1);
  const pressure = d.target === null ? 0 : Math.max(-0.3, Math.min(0.8, (required - 8) / 8));
  const edge = (batting - bowling) / 100 + ctx.pitchBias + d.homeEdge;
  return {
    edge: Math.max(-MAX_EDGE, Math.min(MAX_EDGE, edge)),
    over: d.over,
    pressure,
    fielding: (avgFielding - 60) / 100,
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
  const playerOut = kind === "runOut" && ctx.rng.next() < 0.3 ? d.nonStriker.id : d.striker.id;
  let fielder: string | null = null;
  if (kind === "stumped") fielder = must(keeper).id;
  else if (kind === "caught" || kind === "runOut") {
    const weights = Object.fromEntries(
      d.fieldingXi.map((p) => [p.id, p.fielding + 10 + (p.role === "Wicketkeeper" ? 15 : 0)]),
    );
    fielder = ctx.rng.pick(weights);
  }
  return { kind, playerOut, fielder };
}
