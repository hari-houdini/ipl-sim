import { z } from "zod";

/** What the Awards view needs to know about one Cricketer to name them: who, whose, and what was paid. */
export const RosterEntry = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  franchiseId: z.string().min(1),
  /** What the Franchise paid at the Auction, in lakh. */
  pricePaidLakh: z.number().int().nonnegative(),
});
/** What the Awards view needs to know about one Cricketer. */
export type RosterEntry = z.infer<typeof RosterEntry>;
