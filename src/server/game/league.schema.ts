import { z } from "zod";

/** One league match to be played: which Franchise is at home and which is away, by Franchise code. */
export const Fixture = z.object({ home: z.string().min(1), away: z.string().min(1) });

/** One Franchise's team sheet for the League Phase: its code, the eleven Cricketer ids in batting order and the Impact Player's id. */
export const LeagueEntry = z.object({
  franchise: z.string().min(1),
  xi: z.array(z.string().min(1)),
  impactPlayer: z.string().min(1),
});

/** One league match to be played, as a TypeScript type. */
export type Fixture = z.infer<typeof Fixture>;
/** One Franchise's team sheet, as a TypeScript type. */
export type LeagueEntry = z.infer<typeof LeagueEntry>;
