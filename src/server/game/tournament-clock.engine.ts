import { MAX_REVEAL_GAP_MS, MIN_REVEAL_GAP_MS } from "./league-schedule.const";
import { nextRandom, seedFromText } from "./seeded-random.engine";

/**
 * Decides when each match is revealed, as milliseconds after the League Phase starts. Each gap is between two and three
 * seconds and comes from the Lobby's code, so every Participant (and anyone who reconnects) gets the same schedule.
 *
 * @param count - How many matches there are.
 * @param lobbyCode - The Lobby's code.
 * @returns The reveal time of each match, in order.
 */
export function revealTimes(count: number, lobbyCode: string): number[] {
  let state = seedFromText(`${lobbyCode}|clock`);
  let time = 0;
  return Array.from({ length: count }, () => {
    const draw = nextRandom(state);
    state = draw.state;
    time +=
      MIN_REVEAL_GAP_MS + Math.floor(draw.value * (MAX_REVEAL_GAP_MS - MIN_REVEAL_GAP_MS + 1));
    return time;
  });
}

/**
 * Says how many matches have been revealed after some time on the tournament clock.
 *
 * @param times - The reveal times from `revealTimes`.
 * @param elapsedMs - Milliseconds since the League Phase started.
 * @returns How many matches are out.
 */
export function revealedCount(times: readonly number[], elapsedMs: number): number {
  return times.filter((time) => time <= elapsedMs).length;
}
