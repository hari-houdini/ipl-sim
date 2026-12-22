import { AWARD_WEIGHTS } from "../server/match/award-weights.const";
import { MAX_OVERSEAS } from "../server/match/match.const";
import type { CricketerView, XiPicks } from "../server/protocol/protocol.schema";
import { XI_SIZE } from "../server/protocol/squad-rules.const";
import { isOverseas } from "../server/protocol/squad-rules.service";

/** The two armbands and what each is worth towards the Awards. */
export const ARMBANDS = {
  captain: { short: "C", word: "Captain", times: `${AWARD_WEIGHTS.captainMultiplier}×` },
  viceCaptain: {
    short: "VC",
    word: "Vice captain",
    times: `${AWARD_WEIGHTS.viceCaptainMultiplier}×`,
  },
} as const;

/** Which armband. */
export type Armband = keyof typeof ARMBANDS;

/** Why nothing can change once time is up. */
export const DEADLINE_PASSED = "The Deadline has passed";

/** Everything chosen so far on screen: the picks sent on Lock, but only the XI list is there from the start. */
export type XiDraft = Pick<XiPicks, "xi"> & {
  [Part in Exclude<keyof XiPicks, "xi">]: XiPicks[Part] | null;
};

/**
 * Lists the Overseas Cricketers among the XI and the Impact Player, who share one limit.
 *
 * @param squad - The whole Squad.
 * @param draft - The picks.
 * @returns How many there are.
 */
export function overseasAmongTwelve(squad: readonly CricketerView[], draft: XiDraft): number {
  return squad.filter(
    (cricketer) =>
      (draft.xi.includes(cricketer.id) || cricketer.id === draft.impactPlayer) &&
      isOverseas(cricketer),
  ).length;
}

/** No picks at all. */
export const EMPTY_DRAFT: XiDraft = {
  xi: [],
  impactPlayer: null,
  captain: null,
  viceCaptain: null,
};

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
 * Moves a Cricketer to a batting place, shifting the others along. A place past either end changes nothing.
 *
 * @param xi - The batting order.
 * @param id - Who moves.
 * @param place - Where to, counted from 0 (the opener).
 * @returns The new order.
 */
export function moveTo(xi: readonly string[], id: string, place: number): string[] {
  if (place < 0 || place >= xi.length) return [...xi];
  const moved = xi.filter((other) => other !== id);
  moved.splice(place, 0, id);
  return moved;
}

/**
 * Drops anyone who may no longer hold a part: armbands belong to the XI, the Impact Player to the bench.
 *
 * @param draft - The picks after a change.
 * @returns The tidied picks.
 */
export function tidy(draft: XiDraft): XiDraft {
  /**
   * Keeps an id only if it is in the XI.
   *
   * @param id - A Cricketer id, or null.
   * @returns The id, or null.
   */
  const inXi = (id: string | null) => (id && draft.xi.includes(id) ? id : null);
  return {
    ...draft,
    captain: inXi(draft.captain),
    viceCaptain: inXi(draft.viceCaptain),
    impactPlayer: inXi(draft.impactPlayer) ? null : draft.impactPlayer,
  };
}

/**
 * Gives a Cricketer an armband, or takes it back. Giving someone the other armband swaps the two.
 *
 * @param draft - The picks.
 * @param id - Who.
 * @param band - Which armband.
 * @returns The new picks.
 */
export function wearArmband(draft: XiDraft, id: string, band: Armband): XiDraft {
  const other: Armband = band === "captain" ? "viceCaptain" : "captain";
  const off = draft[band] === id;
  const next = { ...draft, [band]: off ? null : id };
  if (!off && draft[other] === id) next[other] = draft[band];
  return next;
}

/**
 * Says whether one more Overseas Cricketer would break the limit, which covers the XI and the Impact Player together.
 *
 * @param counted - Everyone who already counts towards the limit.
 * @param joining - The one joining them.
 * @returns The reason, or null when there is room.
 */
function overseasRefusal(counted: readonly CricketerView[], joining: CricketerView): string | null {
  return isOverseas(joining) && counted.filter(isOverseas).length >= MAX_OVERSEAS
    ? `Only ${MAX_OVERSEAS} Overseas allowed, Impact Player included`
    : null;
}

/**
 * Says, briefly, why a bench Cricketer cannot be added to the XI. The words go in the tooltip of the blocked + button.
 *
 * @param chosen - The Cricketers already in the XI.
 * @param adding - The one to be added.
 * @param impact - The Impact Player, if chosen.
 * @param frozen - Why nothing can change just now, or null when it can.
 * @returns The reason, or null when they can be added.
 */
export function addRefusal(
  chosen: readonly CricketerView[],
  adding: CricketerView,
  impact: CricketerView | null,
  frozen: string | null,
): string | null {
  if (frozen) return frozen;
  if (chosen.length >= XI_SIZE) return "XI is full. Remove someone first";
  // The Impact Player moving into the XI is not counted twice.
  const others = impact && impact.id !== adding.id ? [...chosen, impact] : chosen;
  return overseasRefusal(others, adding);
}

/**
 * Says, briefly, why a bench Cricketer cannot be the Impact Player. It replaces any Impact Player already chosen.
 *
 * @param chosen - The Cricketers in the XI.
 * @param candidate - The one proposed.
 * @param frozen - Why nothing can change just now, or null when it can.
 * @returns The reason, or null when they can be chosen.
 */
export function impactRefusal(
  chosen: readonly CricketerView[],
  candidate: CricketerView,
  frozen: string | null,
): string | null {
  return frozen ?? overseasRefusal(chosen, candidate);
}

/**
 * Says what stops the picks from being Locked, using only what everyone can see. The game itself also checks bowling
 * options and the Impact swap, which depend on hidden ratings.
 *
 * @param squad - The whole Squad.
 * @param draft - The picks.
 * @returns A sentence, or null when nothing visible stops the Lock.
 */
export function xiProblem(squad: readonly CricketerView[], draft: XiDraft): string | null {
  const { xi, impactPlayer, captain, viceCaptain } = draft;
  if (xi.length < XI_SIZE) {
    const missing = XI_SIZE - xi.length;
    return `Choose ${missing} more ${missing === 1 ? "Cricketer" : "Cricketers"} for the XI (${xi.length} of ${XI_SIZE}).`;
  }
  const overseas = overseasAmongTwelve(squad, draft);
  if (overseas > MAX_OVERSEAS) {
    return `Your XI and Impact Player have ${overseas} Overseas Cricketers, but at most ${MAX_OVERSEAS} are allowed.`;
  }
  if (!impactPlayer) return "Choose an Impact Player from the bench.";
  if (!captain) return "Choose a captain.";
  return viceCaptain ? null : "Choose a vice captain.";
}
