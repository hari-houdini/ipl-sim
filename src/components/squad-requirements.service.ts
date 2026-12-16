import type { CricketerView } from "../server/protocol/protocol.schema";
import {
  OVERSEAS_MAXIMUM,
  OVERSEAS_MINIMUM,
  ROLE_MAXIMUMS,
  ROLE_MINIMUMS,
  UNCAPPED_INDIAN_MINIMUM,
} from "../server/protocol/squad-rules.const";
import { tallySquad } from "../server/protocol/squad-rules.service";

/** One line of the Squad view: what the Squad holds against what the rules ask. */
export interface RequirementRow {
  /** What is counted, such as "Batters". */
  label: string;
  /** How many the Squad has. */
  have: number;
  /** The fewest the rules allow. */
  need: number;
  /** The most the rules allow. */
  max: number | null;
  /** True once the minimum is reached. */
  met: boolean;
}

/**
 * Lists the Squad minimums (each Role, Uncapped Indians and Overseas) with how far the Squad has got.
 *
 * @param squad - The Cricketers in the Squad.
 * @returns One row per requirement.
 */
export function squadRequirements(squad: readonly CricketerView[]): RequirementRow[] {
  const tally = tallySquad(squad);
  /**
   * Builds one row.
   *
   * @param label - What is counted.
   * @param have - How many the Squad has.
   * @param need - The minimum.
   * @param max - The maximum, if any.
   * @returns The row.
   */
  const row = (label: string, have: number, need: number, max: number | null): RequirementRow => ({
    label,
    have,
    need,
    max,
    met: have >= need,
  });
  return [
    row("Batters", tally.roles.Batter, ROLE_MINIMUMS.Batter, ROLE_MAXIMUMS.Batter),
    row(
      "Wicketkeepers",
      tally.roles.Wicketkeeper,
      ROLE_MINIMUMS.Wicketkeeper,
      ROLE_MAXIMUMS.Wicketkeeper,
    ),
    row(
      "All-rounders",
      tally.roles["All-rounder"],
      ROLE_MINIMUMS["All-rounder"],
      ROLE_MAXIMUMS["All-rounder"],
    ),
    row("Bowlers", tally.roles.Bowler, ROLE_MINIMUMS.Bowler, ROLE_MAXIMUMS.Bowler),
    row("Uncapped Indians", tally.uncappedIndian, UNCAPPED_INDIAN_MINIMUM, null),
    row("Overseas", tally.overseas, OVERSEAS_MINIMUM, OVERSEAS_MAXIMUM),
  ];
}
