import { z } from "zod";
import { FranchiseCode } from "../protocol/protocol.schema";

/** One league match to be played: which Franchise is at home and which is away, by Franchise code. */
export const Fixture = z.object({ home: FranchiseCode, away: FranchiseCode });

/** One Franchise's team list for the League Phase: its code, the eleven Cricketer ids in batting order and the Impact Player's id. */
export const LeagueEntry = z.object({
  franchise: FranchiseCode,
  xi: z.array(z.string().min(1)),
  impactPlayer: z.string().min(1),
});

/** One league match to be played, as a TypeScript type. */
export type Fixture = z.infer<typeof Fixture>;
/** One Franchise's team list, as a TypeScript type. */
export type LeagueEntry = z.infer<typeof LeagueEntry>;
