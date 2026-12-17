import type {
  EliminatorEventView,
  EliminatorResult,
  EliminatorStage,
} from "../server/protocol/protocol.schema";

/** The words people use for each stage of the Eliminators. */
const STAGE_NAMES: Record<EliminatorStage, string> = {
  "qualifier-1": "Qualifier 1",
  eliminator: "Eliminator",
  "qualifier-2": "Qualifier 2",
  final: "Final",
};

/** How each way of getting out is said, followed by the bowler's name where there is one. */
const DISMISSAL_PHRASES = {
  bowled: "bowled by",
  lbw: "lbw to",
  caught: "caught off",
  stumped: "stumped off",
  runOut: "run out",
} as const;

/**
 * Gives a stage its everyday name.
 *
 * @param stage - The stage.
 * @returns A name such as "Qualifier 1".
 */
export function eliminatorStageName(stage: EliminatorStage): string {
  return STAGE_NAMES[stage];
}

/**
 * Says who won and by how much.
 *
 * @param result - The winner and the margin.
 * @returns A sentence such as "MI won by 4 wickets."
 */
export function eliminatorResultSentence(result: EliminatorResult): string {
  if (result.margin.kind === "superOver") return `${result.winner} won in a super over.`;
  const unit = result.margin.kind === "runs" ? "run" : "wicket";
  return `${result.winner} won by ${result.margin.value} ${unit}${result.margin.value === 1 ? "" : "s"}.`;
}

/**
 * Writes one condensed event as a sentence a person (or a screen reader) can follow.
 *
 * @param event - The event.
 * @returns A short sentence.
 */
export function eliminatorEventSentence(event: EliminatorEventView): string {
  switch (event.kind) {
    case "milestone":
      return `${event.name} (${event.team}) reaches ${event.runs} off ${event.balls} balls.`;
    case "wicket": {
      const how = event.bowler
        ? `${DISMISSAL_PHRASES[event.dismissal]} ${event.bowler}`
        : DISMISSAL_PHRASES[event.dismissal];
      return `Wicket! ${event.name} is ${how}. ${event.team} are ${event.teamRuns}/${event.teamWickets}.`;
    }
    case "overSummary":
      return `End of over ${event.over + 1}: ${event.team} are ${event.teamRuns}/${event.teamWickets} (${event.runs} runs and ${event.wickets} wicket${event.wickets === 1 ? "" : "s"} in the over).`;
    case "result":
      return `${eliminatorResultSentence({ winner: event.winner, margin: event.margin })} Man of the Match: ${event.manOfTheMatch}.`;
  }
}
