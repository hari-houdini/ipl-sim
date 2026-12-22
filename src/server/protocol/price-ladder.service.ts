// Plain numbers only (no schema library), so browser code may import this file at runtime.

/** Up to this price (lakh) bids rise by the small step. */
const SMALL_STEP_LIMIT_LAKH = 100;
/** Up to this price (lakh) bids rise by the middle step. */
const MIDDLE_STEP_LIMIT_LAKH = 200;
/** The step in lakh below ₹1 crore. */
const SMALL_STEP_LAKH = 5;
/** The step in lakh from ₹1 crore up to ₹2 crore. */
const MIDDLE_STEP_LAKH = 10;
/** The step in lakh from ₹2 crore upwards. */
const LARGE_STEP_LAKH = 25;

/**
 * Works out the lowest bid allowed next on the price ladder: the Base Price for the first bid, then steps of ₹5 lakh up to
 * ₹1 crore, ₹10 lakh up to ₹2 crore and ₹25 lakh above that. The ladder is a proposed default, to be reviewed.
 *
 * @param currentLakh - The top bid so far in lakh, or null when nobody has bid.
 * @param basePriceLakh - The Cricketer's Base Price in lakh.
 * @returns The price the next bid must be, in lakh.
 */
export function nextBidLakh(currentLakh: number | null, basePriceLakh: number): number {
  if (currentLakh === null) return basePriceLakh;
  if (currentLakh < SMALL_STEP_LIMIT_LAKH) return currentLakh + SMALL_STEP_LAKH;
  if (currentLakh < MIDDLE_STEP_LIMIT_LAKH) return currentLakh + MIDDLE_STEP_LAKH;
  return currentLakh + LARGE_STEP_LAKH;
}
