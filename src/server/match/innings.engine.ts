import { chooseBowler } from "./bowling-plan.engine";
import { bowlDelivery, formOf } from "./delivery.engine";
import { pickImpactSwap } from "./impact-player.engine";
import {
  BALLS_PER_OVER,
  HOME_EDGE,
  IMPACT_FROM_OVER,
  MATCH_OVERS,
  MATCH_WICKETS,
  SUPER_OVER_BALLS,
  SUPER_OVER_WICKETS,
} from "./match.const";
import type { MatchPlayer, Side } from "./match.types";
import type { InningsOutcome, MatchContext } from "./match-context.types";
import { must, otherSide } from "./match-helpers.service";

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
    for (const p of order.slice(nextIn)) if (p.role !== "Wicketkeeper") replaceable.add(p.id);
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
