import type { DeliveryEvent, MatchEvent, MatchLog, MatchResult, Side } from "./match.types";
import { MATCH_INNINGS } from "./match-derived.const";

/**
 * Builds one delivery for hand-written logs in tests: a legal dot ball unless told otherwise.
 *
 * @param overrides - Any fields to change.
 * @returns The delivery event.
 */
export function delivery(overrides: Partial<DeliveryEvent> = {}): DeliveryEvent {
  return {
    type: "delivery",
    innings: 1,
    over: 0,
    ball: 0,
    legal: true,
    bowler: "bowler",
    striker: "striker",
    nonStriker: "nonStriker",
    batRuns: 0,
    extra: null,
    wicket: null,
    ...overrides,
  };
}

/**
 * Builds an innings-start event for hand-written logs.
 *
 * @param innings - The innings number.
 * @param batting - Which side bats.
 * @returns The event.
 */
export function inningsStart(innings: number, batting: Side): MatchEvent {
  return {
    type: "inningsStart",
    innings,
    batting,
    superOver: innings > MATCH_INNINGS,
    target: null,
  };
}

/**
 * Wraps events and a result into a Match log, with a toss won by the home side.
 *
 * @param events - Everything after the toss.
 * @param result - The result to record.
 * @returns The log.
 */
export function logOf(events: MatchEvent[], result: Partial<MatchResult> = {}): MatchLog {
  return {
    events: [{ type: "toss", winner: "home", decision: "bat" }, ...events],
    result: {
      winner: "home",
      margin: { kind: "runs", value: 1 },
      superOverRounds: 0,
      decidedByCoin: false,
      ...result,
    },
  };
}
