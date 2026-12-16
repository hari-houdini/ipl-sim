import { LAKH_PER_CRORE } from "../server/protocol/auction-rules.const";

/**
 * Writes a price the way people say it: lakh below a crore, crore from a crore up.
 *
 * @param lakh - The price in lakh.
 * @returns For example "₹20 lakh", "₹1.5 crore" or "₹100 crore".
 */
export function formatLakh(lakh: number): string {
  if (lakh < LAKH_PER_CRORE) return `₹${lakh} lakh`;
  return `₹${Number((lakh / LAKH_PER_CRORE).toFixed(2))} crore`;
}
