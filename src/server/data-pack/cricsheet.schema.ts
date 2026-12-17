// Server-only. Describes the small part of Cricsheet's match JSON (format 1.3.0) that the pack builder reads.
import { z } from "zod";

/** One ball. Only the fields the builder uses are listed; anything else is ignored. */
export const CricsheetDelivery = z.object({
  batter: z.string(),
  bowler: z.string(),
  runs: z.object({ batter: z.number(), extras: z.number(), total: z.number() }),
  extras: z
    .object({
      wides: z.number().optional(),
      noballs: z.number().optional(),
      byes: z.number().optional(),
      legbyes: z.number().optional(),
    })
    .optional(),
  wickets: z
    .array(
      z.object({
        kind: z.string(),
        player_out: z.string(),
        fielders: z.array(z.object({ name: z.string().optional() })).optional(),
      }),
    )
    .optional(),
});

/** One Cricsheet match: who played (with their registry ids), and every over of every innings. */
export const CricsheetMatch = z.object({
  info: z.object({
    season: z.union([z.string(), z.number()]),
    teams: z.array(z.string()).length(2),
    players: z.record(z.string(), z.array(z.string())),
    registry: z.object({ people: z.record(z.string(), z.string()) }),
  }),
  innings: z.array(
    z.object({
      team: z.string(),
      overs: z.array(z.object({ deliveries: z.array(CricsheetDelivery) })),
    }),
  ),
});

/** One Cricsheet match, as a TypeScript type. */
export type CricsheetMatch = z.infer<typeof CricsheetMatch>;
/** One ball of a Cricsheet match, as a TypeScript type. */
export type CricsheetDelivery = z.infer<typeof CricsheetDelivery>;

/** Everything the pack builder reads: the IPL matches and the men's international matches (for capped status and country). */
export const PackBuildInput = z.object({
  ipl: z.array(CricsheetMatch),
  internationals: z.array(CricsheetMatch),
});

/** The pack builder's input, as a TypeScript type. */
export type PackBuildInput = z.infer<typeof PackBuildInput>;
