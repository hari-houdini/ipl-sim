import type { CricketerRecord } from "../data-pack/data-pack.schema";
import type { MatchPlayer } from "./match.types";

/**
 * Turns a data pack Cricketer into the player the match engine uses: neutral id, Role, Overseas flag and the hidden
 * ratings. Anyone whose country is not India counts as Overseas.
 *
 * @param record - The Cricketer as stored in the data pack.
 * @returns The player for the match engine.
 */
export function toMatchPlayer(record: CricketerRecord): MatchPlayer {
  return {
    id: record.id,
    role: record.visible.role,
    overseas: record.visible.country !== "India",
    batting: record.hidden.batting,
    bowling: record.hidden.bowling,
    fielding: record.hidden.fielding,
    consistency: record.hidden.consistency,
    clutch: record.hidden.clutch,
  };
}
