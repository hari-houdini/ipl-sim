/**
 * Draws the next number from a seeded random stream (the mulberry32 method).
 * The whole stream is one 32-bit state, so saving that state and loading it later
 * continues the same sequence, which is what lets a room rebuild itself after it was evicted.
 *
 * @param state - The current 32-bit state; a fresh stream starts from the seed.
 * @returns The number, always at least 0 and below 1, and the state to save for the next draw.
 */
export function nextRandom(state: number): { value: number; state: number } {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state: next };
}

/**
 * Turns text (such as a Lobby code) into a 32-bit seed, so each Lobby has its own repeatable random stream.
 *
 * @param text - Any text.
 * @returns A whole number from 0 up to 2^32 - 1 (the FNV-1a hash of the text).
 */
export function seedFromText(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return hash >>> 0;
}
