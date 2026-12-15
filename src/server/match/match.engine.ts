import { seedFromText } from "../game/seeded-random.engine";
import { isBowlingOption } from "./bowling-plan.engine";
import { playInnings } from "./innings.engine";
import {
  FIELD_FIRST_CHANCE,
  FIELD_FIRST_CHANCE_SPIN,
  FLAT_PITCH_BIAS,
  FORM_SPREAD,
  MATCH_WICKETS,
  MAX_OVERSEAS,
  MAX_SUPER_OVERS,
  MIN_BOWLING_OPTIONS,
  PITCH_JITTER,
  TURNING_PITCH_BIAS,
  XI_SIZE,
} from "./match.const";
import type { MatchEvent, MatchInput, MatchLog, MatchResult, MatchSide, Side } from "./match.types";
import type { InningsOutcome, MatchContext, PlayingSide } from "./match-context.types";
import { otherSide } from "./match-guards.service";
import { createRng } from "./match-rng.engine";

/**
 * Derives one Match's seed from the secret Lobby seed, so every Match is repeatable but unpredictable to Participants.
 *
 * @param lobbySeed - The secret per-Lobby seed (never sent to browsers).
 * @param matchKey - Something unique to this Match, such as its fixture id.
 * @returns A whole number from 0 to 4294967295.
 */
export function deriveMatchSeed(lobbySeed: string, matchKey: string): number {
  return seedFromText(`${lobbySeed}|${matchKey}`);
}

/**
 * Checks a team sheet and refuses anything illegal.
 *
 * @param name - Which side, for the error message.
 * @param side - The team sheet.
 * @throws RangeError when the XI is not eleven players, has more than four Overseas, has fewer than five bowling
 * options, or lists the Impact Player (or anyone twice).
 */
function checkSide(name: string, side: MatchSide): void {
  if (side.xi.length !== XI_SIZE) throw new RangeError(`${name}: a Playing XI has eleven players`);
  if (new Set([...side.xi, side.impact].map((p) => p.id)).size !== XI_SIZE + 1) {
    throw new RangeError(`${name}: the Impact Player must not already be in the XI`);
  }
  if (side.xi.filter((p) => p.overseas).length > MAX_OVERSEAS) {
    throw new RangeError(`${name}: at most ${MAX_OVERSEAS} Overseas players`);
  }
  if (side.xi.filter(isBowlingOption).length < MIN_BOWLING_OPTIONS) {
    throw new RangeError(`${name}: at least ${MIN_BOWLING_OPTIONS} bowling options`);
  }
}

/**
 * Plays one whole Match and returns its ball-by-ball log and result. It is a pure function: the same input (including
 * the seed) always gives the same log. Match noise (toss, pitch wobble and each player's form) comes from the seed.
 *
 * @param input - The two team sheets, the pitch, the seed and optionally a fixed toss.
 * @returns The full event log and the result.
 * @throws RangeError when a team sheet is illegal or the seed is not a whole number from 0 to 4294967295.
 */
export function simulateMatch(input: MatchInput): MatchLog {
  if (!Number.isInteger(input.seed) || input.seed < 0 || input.seed > 0xffffffff) {
    throw new RangeError("the seed must be a whole number from 0 to 4294967295");
  }
  checkSide("home", input.home);
  checkSide("away", input.away);
  const rng = createRng(input.seed);

  const form = new Map<string, number>();
  for (const p of [...input.home.xi, input.home.impact, ...input.away.xi, input.away.impact]) {
    const spread = FORM_SPREAD * (1.6 - p.consistency / 100);
    form.set(p.id, 1 + (rng.next() - 0.5) * 2 * spread);
  }
  const jitter = (rng.next() - 0.5) * 2 * PITCH_JITTER;
  const pitchBias = (input.venue.pitch === "flat" ? FLAT_PITCH_BIAS : -TURNING_PITCH_BIAS) + jitter;

  // Always draw the toss so a fixed toss does not shift every later random choice.
  const drawnToss = {
    winner: (rng.next() < 0.5 ? "home" : "away") as Side,
    decision:
      rng.next() < (input.venue.pitch === "spin" ? FIELD_FIRST_CHANCE_SPIN : FIELD_FIRST_CHANCE)
        ? ("field" as const)
        : ("bat" as const),
  };
  const toss = input.toss ?? drawnToss;
  const events: MatchEvent[] = [{ type: "toss", winner: toss.winner, decision: toss.decision }];
  const first: Side = toss.decision === "bat" ? toss.winner : otherSide(toss.winner);

  /** Copies a team sheet into its playing state. */
  const side = (s: MatchSide): PlayingSide => ({
    xi: [...s.xi],
    impact: s.impact,
    impactUsed: false,
  });
  const ctx: MatchContext = {
    sides: { home: side(input.home), away: side(input.away) },
    form,
    pitchBias,
    rng,
    events,
  };

  const a = playInnings(ctx, 1, first, false, null);
  const second = otherSide(first);
  const b = playInnings(ctx, 2, second, false, a.runs);
  return { events, result: decide(ctx, first, second, a, b) };
}

/**
 * Builds a result for a Match settled without a super over.
 *
 * @param winner - The winning side.
 * @param margin - How they won.
 * @returns The result.
 */
function plainWin(winner: Side, margin: MatchResult["margin"]): MatchResult {
  return { winner, margin, superOverRounds: 0, decidedByCoin: false };
}

/**
 * Works out the result, playing super overs when the scores are level.
 *
 * @param ctx - The Match-wide state.
 * @param first - The side that batted first.
 * @param second - The side that batted second.
 * @param a - The first innings.
 * @param b - The second innings.
 * @returns The result.
 */
function decide(
  ctx: MatchContext,
  first: Side,
  second: Side,
  a: InningsOutcome,
  b: InningsOutcome,
): MatchResult {
  if (b.runs > a.runs)
    return plainWin(second, { kind: "wickets", value: MATCH_WICKETS - b.wickets });
  if (a.runs > b.runs) return plainWin(first, { kind: "runs", value: a.runs - b.runs });
  let innings = 3;
  for (let round = 1; round <= MAX_SUPER_OVERS; round++) {
    const leader = round % 2 === 1 ? second : first;
    const chaser = otherSide(leader);
    const x = playInnings(ctx, innings, leader, true, null);
    const y = playInnings(ctx, innings + 1, chaser, true, x.runs);
    innings += 2;
    if (x.runs !== y.runs) {
      return {
        winner: x.runs > y.runs ? leader : chaser,
        margin: { kind: "superOver", value: round },
        superOverRounds: round,
        decidedByCoin: false,
      };
    }
  }
  return {
    winner: ctx.rng.next() < 0.5 ? "home" : "away",
    margin: { kind: "superOver", value: MAX_SUPER_OVERS },
    superOverRounds: MAX_SUPER_OVERS,
    decidedByCoin: true,
  };
}
