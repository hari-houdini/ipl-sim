import { z } from "zod";

/** A Cricketer's hidden batting and bowling ratings. These stay on the server and never reach a view model. */
export const HiddenRatings = z.object({
  batting: z.number(),
  bowling: z.number(),
});

/** An XI the server picked: the eleven Cricketer ids in batting order and the Impact Player's id. */
export const PickedXi = z.object({
  xi: z.array(z.string().min(1)),
  impactPlayer: z.string().min(1),
});

/** A Cricketer's hidden ratings, as a TypeScript type. */
export type HiddenRatings = z.infer<typeof HiddenRatings>;
/** An XI the server picked, as a TypeScript type. */
export type PickedXi = z.infer<typeof PickedXi>;
