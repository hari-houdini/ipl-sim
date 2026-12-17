import { ELIMINATOR_STAGES } from "../server/game/eliminators.const";
import type {
  EliminatorMatchView,
  EliminatorResult,
  EliminatorStage,
} from "../server/protocol/protocol.schema";

/** Where one match of the bracket stands. */
export interface BracketSlot {
  /** Which match it is. */
  stage: EliminatorStage;
  /** The home Franchise, or null while it depends on a match that is not over. */
  home: string | null;
  /** The away Franchise, or null while it depends on a match that is not over. */
  away: string | null;
  /** Still to play, being played right now, or over. */
  status: "to-play" | "live" | "done";
  /** Who won and by how much, once it is over. */
  result: EliminatorResult | null;
}

/** The whole bracket: the four matches and who is still in the running. */
export interface Bracket {
  /** The four matches in the order they are played. */
  slots: BracketSlot[];
  /** The Franchises still in the running, in seed order. */
  alive: string[];
  /** The Franchise that won the Final, or null until it is played. */
  champion: string | null;
}

/** Who won and who lost a match. */
interface Outcome {
  /** The winning Franchise. */
  winner: string;
  /** The losing Franchise. */
  loser: string;
}

/**
 * Works out who won and who lost a match that is over.
 *
 * @param match - The match, or undefined if it has not started.
 * @returns The winner and loser, or null if the match is not over.
 */
function outcomeOf(match: EliminatorMatchView | undefined): Outcome | null {
  if (!match?.result) return null;
  const { winner } = match.result;
  return { winner, loser: winner === match.home ? match.away : match.home };
}

/**
 * Says who won the Final.
 *
 * @param matches - The Eliminators matches started so far.
 * @returns The champion's Franchise code, or null until the Final is over.
 */
export function championOf(matches: readonly EliminatorMatchView[]): string | null {
  return matches.find((match) => match.stage === "final")?.result?.winner ?? null;
}

/**
 * Builds the bracket from the League table's top four and the matches played so far. The first two matches are known
 * from the table; the others fill in as their feeder matches end. A bracket that was settled silently looks the same,
 * because it is built only from results.
 *
 * @param seeds - The four Franchises that qualified, best first.
 * @param matches - The Eliminators matches started so far.
 * @returns The four matches, who is still alive and the champion if there is one.
 */
export function bracketOf(
  seeds: readonly string[],
  matches: readonly EliminatorMatchView[],
): Bracket {
  const byStage = new Map(matches.map((match) => [match.stage, match]));
  const qualifier1 = outcomeOf(byStage.get("qualifier-1"));
  const eliminator = outcomeOf(byStage.get("eliminator"));
  const qualifier2 = outcomeOf(byStage.get("qualifier-2"));
  const final = outcomeOf(byStage.get("final"));
  const pairings: Record<EliminatorStage, [string | null, string | null]> = {
    "qualifier-1": [seeds[0], seeds[1]],
    eliminator: [seeds[2], seeds[3]],
    "qualifier-2": [qualifier1?.loser ?? null, eliminator?.winner ?? null],
    final: [qualifier1?.winner ?? null, qualifier2?.winner ?? null],
  };
  const slots = ELIMINATOR_STAGES.map((stage): BracketSlot => {
    const started = byStage.get(stage);
    const [home, away] = started ? [started.home, started.away] : pairings[stage];
    const status = started ? (started.result ? "done" : "live") : "to-play";
    return { stage, home, away, status, result: started?.result ?? null };
  });
  const out = new Set(
    [eliminator, qualifier2, final].flatMap((outcome) => (outcome ? [outcome.loser] : [])),
  );
  return {
    slots,
    alive: seeds.filter((franchise) => !out.has(franchise)),
    champion: championOf(matches),
  };
}
