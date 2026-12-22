import { z } from "zod";

/** A Cricketer's hidden batting and bowling ratings. These stay on the server and never reach a view model. */
export const HiddenRatings = z.object({
  batting: z.number(),
  bowling: z.number(),
});

/** A Cricketer's hidden ratings, as a TypeScript type. */
export type HiddenRatings = z.infer<typeof HiddenRatings>;
