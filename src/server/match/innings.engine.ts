import { chooseBowler } from "./bowling-plan.engine";
import { bowlDelivery, formOf } from "./delivery.engine";
import {
  type ImpactSituation,
  pickImpactSwap,
  swapIn,
  unbattedPool,
  unbowledPool,
} from "./impact-player.engine";
import {
  BALLS_PER_OVER,
  BOWLER_CHOICE_NOISE,
  HOME_EDGE,
  IMPACT_FROM_OVER,
  MATCH_OVERS,
  MATCH_WICKETS,
  OPENERS,
  SUPER_OVER_BALLS,
  SUPER_OVER_WICKETS,
} from "./match.const";
import type { MatchPlayer, Side } from "./match.types";
import type { InningsOutcome, MatchContext } from "./match-context.types";
import { otherSide, required } from "./match-guards.service";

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
  const fielding: Side = otherSide(batting);
  const maxBalls = superOver ? SUPER_OVER_BALLS : MATCH_OVERS * BALLS_PER_OVER;
  const maxWickets = superOver ? SUPER_OVER_WICKETS : MATCH_WICKETS;
  const maxOvers = superOver ? 1 : MATCH_OVERS;
  ctx.events.push({ type: "inningsStart", innings, batting, superOver, target });

  let order = superOver ? ctx.sides[batting].xi.slice(0, maxWickets + 1) : ctx.sides[batting].xi;
  let striker = required(order[0]);
  let nonStriker = required(order[1]);
  let nextIn = OPENERS;
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const bowled = new Map<string, number>();
  let lastBowler: string | null = null;
  let reason: "overs" | "allOut" | "target" = "overs";

  overLoop: for (let over = 0; over < maxOvers; over++) {
    if (!superOver && over >= IMPACT_FROM_OVER) {
      const at = { innings, over };
      const remaining = MATCH_OVERS - over;
      // The at-crease batters are already in (nextIn counts them), so the pool is simply those still to come.
      tryImpact(ctx, batting, at, unbattedPool(order, nextIn), null);
      tryImpact(ctx, fielding, at, unbowledPool(ctx.sides[fielding].xi, bowled), {
        oversLeft: remaining,
        bowled,
        last: lastBowler,
      });
      // A swap replaces the player in the same batting slot, so pick up the updated order.
      order = ctx.sides[batting].xi;
    }
    const bowlingXi = ctx.sides[fielding].xi;
    const bowler: MatchPlayer = superOver
      ? required([...bowlingXi].sort((a, b) => b.bowling - a.bowling)[0])
      : chooseBowler(
          bowlingXi,
          bowled,
          lastBowler,
          maxOvers - over,
          (p) => p.bowling * formOf(ctx, p) + ctx.rng.next() * BOWLER_CHOICE_NOISE,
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
        const incoming = required(order[nextIn]);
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
 * Brings on a side's Impact Player at the start of an over if the simple situation rules say so.
 *
 * @param ctx - The Match-wide state.
 * @param side - The side that may swap.
 * @param at - The innings number and the over about to start.
 * @param replaceable - Ids of that side's players who may be replaced right now.
 * @param fielding - The bowling state when the side is fielding, or null when it is batting.
 */
function tryImpact(
  ctx: MatchContext,
  side: Side,
  at: { innings: number; over: number },
  replaceable: Set<string>,
  fielding: ImpactSituation["fielding"],
): void {
  const state = ctx.sides[side];
  if (state.impactUsed) return;
  const out = pickImpactSwap({ xi: state.xi, impact: state.impact, replaceable, fielding });
  if (!out) return;
  state.xi = swapIn(state.xi, out, state.impact);
  state.impactUsed = true;
  ctx.events.push({
    type: "impact",
    side,
    innings: at.innings,
    over: at.over,
    playerIn: state.impact.id,
    playerOut: out.id,
  });
}
