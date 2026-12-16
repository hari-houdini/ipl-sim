import { MAX_OVERSEAS, MIN_BOWLING_OPTIONS } from "../server/match/match.const";
import type { CricketerView } from "../server/protocol/protocol.schema";
import { XI_SIZE } from "../server/protocol/squad-rules.const";
import { isOverseas } from "../server/protocol/squad-rules.service";

/**
 * Adds a Cricketer to the XI, or takes them out if they are already in. The XI keeps the order Cricketers were chosen in
 * (that is the batting order until it is changed), and cannot grow past eleven.
 *
 * @param xi - The Cricketer ids chosen so far, in batting order.
 * @param id - The Cricketer clicked.
 * @returns The new list.
 */
export function toggleCricketer(xi: readonly string[], id: string): string[] {
  if (xi.includes(id)) return xi.filter((other) => other !== id);
  return xi.length >= XI_SIZE ? [...xi] : [...xi, id];
}

/**
 * Moves one item up or down a list by swapping it with its neighbour. Moving past either end changes nothing.
 *
 * @param list - The list, such as the batting order.
 * @param index - Which item to move.
 * @param direction - -1 to move it up (earlier), 1 to move it down (later).
 * @returns The new list.
 */
export function moveItem<Item>(list: readonly Item[], index: number, direction: -1 | 1): Item[] {
  const target = index + direction;
  const moved = [...list];
  if (target < 0 || target >= moved.length) return moved;
  [moved[index], moved[target]] = [moved[target], moved[index]];
  return moved;
}

/**
 * Says what stops the XI from being Locked, using only what everyone can see: how many are chosen, how many are Overseas
 * and whether an Impact Player from the bench is chosen. The game itself also checks bowling options and the Impact swap,
 * which depend on hidden ratings.
 *
 * @param squad - The whole Squad.
 * @param xi - The ids chosen for the XI.
 * @param impactPlayer - The id chosen as Impact Player, if any.
 * @returns A sentence, or null when nothing visible stops the Lock.
 */
export function xiProblem(
  squad: readonly CricketerView[],
  xi: readonly string[],
  impactPlayer: string | null,
): string | null {
  if (xi.length < XI_SIZE) {
    const missing = XI_SIZE - xi.length;
    return `Choose ${missing} more ${missing === 1 ? "Cricketer" : "Cricketers"} for the XI (${xi.length} of ${XI_SIZE}).`;
  }
  const overseas = squad.filter(
    (cricketer) => xi.includes(cricketer.id) && isOverseas(cricketer),
  ).length;
  if (overseas > MAX_OVERSEAS) {
    return `Your XI has ${overseas} Overseas Cricketers, but at most ${MAX_OVERSEAS} may play.`;
  }
  if (!impactPlayer || xi.includes(impactPlayer)) {
    return "Choose an Impact Player from the four on the bench.";
  }
  return null;
}

/**
 * Gives a plain hint about bowling options. The real rule uses hidden ratings, so this only counts Bowlers and
 * All-rounders, who are usually bowling options.
 *
 * @param squad - The whole Squad.
 * @param xi - The ids chosen for the XI.
 * @returns A sentence.
 */
export function bowlingHint(squad: readonly CricketerView[], xi: readonly string[]): string {
  const usual = squad.filter(
    (cricketer) =>
      xi.includes(cricketer.id) &&
      (cricketer.role === "Bowler" || cricketer.role === "All-rounder"),
  ).length;
  return `${usual} of your XI ${usual === 1 ? "is a Bowler or All-rounder" : "are Bowlers or All-rounders"}. You need at least ${MIN_BOWLING_OPTIONS} bowling options; the game checks this when you Lock.`;
}
