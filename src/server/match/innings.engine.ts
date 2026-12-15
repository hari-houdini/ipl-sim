import { dismissalWeights, OUTCOME_RUNS, outcomeWeights } from "./ball-outcome.engine";
import { chooseBowler } from "./bowling-plan.engine";
import { pickImpactSwap } from "./impact-player.engine";
import {
  BALLS_PER_OVER,
  HOME_EDGE,
  IMPACT_FROM_OVER,
  MATCH_OVERS,
  MATCH_WICKETS,
  MAX_EDGE,
  NO_BALL_CHANCE,
  SUPER_OVER_BALLS,
  SUPER_OVER_WICKETS,
  WIDE_CHANCE,
} from "./match.const";
import type { DismissalKind, MatchEvent, MatchPlayer, Side } from "./match.types";
import type { Rng } from "./match-rng.engine";

/** One side while the Match is being played: its XI in batting order (changes if the Impact Player comes on). */
export interface PlayingSide {
  xi: MatchPlayer[];
  impact: MatchPlayer;
  impactUsed: boolean;
}

/** Everything that stays fixed for the whole Match while innings are played. */
export interface MatchContext {
  sides: Record<Side, PlayingSide>;
  /** Each player's form multiplier for this Match. */
  form: Map<string, number>;
  /** How much the pitch helps (positive) or hurts (negative) batters this Match. */
  pitchBias: number;
  rng: Rng;
  events: MatchEvent[];
}

/** The numbers an innings leaves behind. */
export interface InningsOutcome {
  runs: number;
  wickets: number;
  legalBalls: number;
}

/**
 * Looks something up that must exist.
 *
 * @param value - The thing found, or undefined.
 * @returns The thing.
 * @throws When it is missing, which means the engine has a bug.
 */
function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("match engine invariant broken");
  return value;
}

/**
 * Plays one innings, appending every event to the log.
 *
 * @param ctx - The Match-wide state.
 * @param innings - The innings number: 1 and 2 are the Match, 3 and up are super overs.
 * @param batting - Which side is batting.
 * @param superOver - Whether this is a super over.
 * @param target - The runs to beat when chasing, or null when batting first.
 * @returns The runs, wickets and legal balls.
 */
export function playInnings(
  ctx: MatchContext,
  innings: number,
  batting: Side,
  superOver: boolean,
  target: number | null,
): InningsOutcome {
  const fielding: Side = batting === "home" ? "away" : "home";
  const maxBalls = superOver ? SUPER_OVER_BALLS : MATCH_OVERS * BALLS_PER_OVER;
  const maxWickets = superOver ? SUPER_OVER_WICKETS : MATCH_WICKETS;
  const maxOvers = superOver ? 1 : MATCH_OVERS;
  ctx.events.push({ type: "inningsStart", innings, batting, superOver, target });

  let order = superOver
    ? [...ctx.sides[batting].xi].sort((a, b) => b.batting - a.batting).slice(0, maxWickets + 1)
    : ctx.sides[batting].xi;
  let striker = must(order[0]);
  let nonStriker = must(order[1]);
  let nextIn = 2;
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const bowled = new Map<string, number>();
  let lastBowler: string | null = null;
  let reason: "overs" | "allOut" | "target" = "overs";

  overLoop: for (let over = 0; over < maxOvers; over++) {
    if (!superOver && over >= IMPACT_FROM_OVER) {
      tryImpact(
        ctx,
        innings,
        batting,
        order,
        nextIn,
        [striker, nonStriker],
        bowled,
        lastBowler,
        MATCH_OVERS - over,
        over,
      );
      tryImpact(
        ctx,
        innings,
        fielding,
        ctx.sides[fielding].xi,
        0,
        [],
        bowled,
        lastBowler,
        MATCH_OVERS - over,
        over,
        true,
      );
      // A swap replaces the player in the same batting slot, so pick up the updated order.
      order = ctx.sides[batting].xi;
    }
    const bowlingXi = ctx.sides[fielding].xi;
    const bowler: MatchPlayer = superOver
      ? must([...bowlingXi].sort((a, b) => b.bowling - a.bowling)[0])
      : chooseBowler(
          bowlingXi,
          bowled,
          lastBowler,
          maxOvers - over,
          (p) => p.bowling * formOf(ctx, p) + ctx.rng.next() * 15,
        );
    bowled.set(bowler.id, (bowled.get(bowler.id) ?? 0) + 1);
    lastBowler = bowler.id;

    let legalInOver = 0;
    while (legalInOver < BALLS_PER_OVER) {
      const delivery = bowlDelivery(ctx, {
        innings,
        over,
        ball: legalInOver,
        bowler,
        striker,
        nonStriker,
        fieldingXi: bowlingXi,
        superOver,
        homeEdge: batting === "home" ? HOME_EDGE : -HOME_EDGE,
        target,
        runs,
        legalBalls,
        maxBalls,
      });
      ctx.events.push(delivery.event);
      runs += delivery.runs;
      if (delivery.legal) {
        legalInOver += 1;
        legalBalls += 1;
      }
      if (delivery.event.wicket) {
        wickets += 1;
        const out = delivery.event.wicket.playerOut;
        if (wickets >= maxWickets || nextIn >= order.length) {
          reason = "allOut";
          break overLoop;
        }
        const incoming = must(order[nextIn]);
        nextIn += 1;
        if (out === striker.id) striker = incoming;
        else nonStriker = incoming;
      }
      if (delivery.batRuns % 2 === 1) [striker, nonStriker] = [nonStriker, striker];
      if (target !== null && runs > target) {
        reason = "target";
        break overLoop;
      }
    }
    [striker, nonStriker] = [nonStriker, striker];
  }
  ctx.events.push({ type: "inningsEnd", innings, runs, wickets, legalBalls, reason });
  return { runs, wickets, legalBalls };
}

/**
 * A player's form multiplier this Match.
 *
 * @param ctx - The Match-wide state.
 * @param p - The player.
 * @returns A number near 1.
 */
function formOf(ctx: MatchContext, p: MatchPlayer): number {
  return ctx.form.get(p.id) ?? 1;
}

/**
 * Brings on a side's Impact Player at the start of an over if the simple situation rules say so.
 *
 * @param ctx - The Match-wide state.
 * @param innings - The innings number.
 * @param side - The side that may swap.
 * @param order - That side's XI in the order it bats (or its XI when fielding).
 * @param nextIn - How many batters have been in (batting side only).
 * @param atCrease - The two batters at the crease (batting side only).
 * @param bowled - Overs bowled so far this innings (fielding side only).
 * @param last - The previous over's bowler.
 * @param oversLeft - Overs still to bowl.
 * @param over - The over about to start.
 * @param isFielding - Whether this side is fielding.
 */
function tryImpact(
  ctx: MatchContext,
  innings: number,
  side: Side,
  order: MatchPlayer[],
  nextIn: number,
  atCrease: MatchPlayer[],
  bowled: Map<string, number>,
  last: string | null,
  oversLeft: number,
  over: number,
  isFielding = false,
): void {
  const state = ctx.sides[side];
  if (state.impactUsed) return;
  const replaceable = new Set<string>();
  if (isFielding) {
    for (const p of state.xi)
      if (p.role !== "Wicketkeeper" && !bowled.has(p.id)) replaceable.add(p.id);
  } else {
    for (const p of order.slice(nextIn)) replaceable.add(p.id);
    for (const p of atCrease) replaceable.delete(p.id);
  }
  const out = pickImpactSwap({
    xi: state.xi,
    impact: state.impact,
    replaceable,
    fielding: isFielding ? { oversLeft, bowled, last } : null,
  });
  if (!out) return;
  state.xi = state.xi.map((p) => (p.id === out.id ? state.impact : p));
  state.impactUsed = true;
  ctx.events.push({
    type: "impact",
    side,
    innings,
    over,
    playerIn: state.impact.id,
    playerOut: out.id,
  });
}

/** What one delivery needs to know. */
interface DeliveryState {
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
function bowlDelivery(ctx: MatchContext, d: DeliveryState) {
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
function situation(ctx: MatchContext, d: DeliveryState) {
  const lateOrSuper = d.superOver || d.over >= 16;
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
