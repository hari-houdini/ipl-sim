import { nextRandom } from "../game/seeded-random.engine";

/** A repeatable source of random numbers: the same seed always gives the same sequence. */
export interface Rng {
  /** The next number from 0 up to (not including) 1. */
  next(): number;
  /** Picks one key at random, weighted by its value. */
  pick<K extends string>(weights: Record<K, number>): K;
}

/**
 * Creates a random source from a seed.
 *
 * @param seed - A whole number from 0 to 4294967295.
 * @returns The random source; every call advances it.
 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  /** Draws the next number and moves the state on. */
  const next = () => {
    const drawn = nextRandom(state);
    state = drawn.state;
    return drawn.value;
  };
  return {
    next,
    /** Picks a key with chance proportional to its weight. */
    pick<K extends string>(weights: Record<K, number>): K {
      const keys = Object.keys(weights) as K[];
      const total = keys.reduce((sum, k) => sum + weights[k], 0);
      let r = next() * total;
      for (const k of keys) {
        r -= weights[k];
        if (r < 0) return k;
      }
      return keys[keys.length - 1] as K;
    },
  };
}
