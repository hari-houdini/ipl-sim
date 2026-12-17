// Server-only. The pack builder's own data shapes.
import { z } from "zod";
import { CricketerRole } from "../protocol/protocol.schema";
import { HiddenAttributes } from "./data-pack.schema";

/** A player ready to be picked: who they are, their facts, hidden skills and the score used to rank them. */
export const Candidate = z.object({
  registryId: z.string().min(1),
  name: z.string().min(1),
  role: CricketerRole,
  country: z.string().min(1),
  capped: z.boolean(),
  hidden: HiddenAttributes,
  /** The one number players are ranked by, before it is stretched into the visible overall rating. */
  rankingScore: z.number(),
});

/** A hand-entered nationality, for a player whose country the match data cannot show. */
export const CountryOverride = z.object({
  country: z.string().min(1),
  capped: z.boolean(),
});

/** A player ready to be picked, as a TypeScript type. */
export type Candidate = z.infer<typeof Candidate>;
/** A hand-entered nationality, as a TypeScript type. */
export type CountryOverride = z.infer<typeof CountryOverride>;
