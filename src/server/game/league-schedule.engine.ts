import type { Fixture } from "./league.schema";
import {
  LEAGUE_FRANCHISES,
  ONE_LEG_OFFSETS,
  OPPOSITE_OFFSET,
  TWO_LEG_OFFSETS,
} from "./league-schedule.const";
import { nextRandom, seedFromText } from "./seeded-random.engine";

/**
 * Shuffles a list with a repeatable random stream, so the same text always gives the same order.
 *
 * @param items - The list to shuffle (it is not changed).
 * @param seedText - Text such as the Lobby code that decides the order.
 * @returns A new list in a shuffled order.
 */
function shuffled<Item>(items: readonly Item[], seedText: string): Item[] {
  const result = [...items];
  let state = seedFromText(seedText);
  for (let index = result.length - 1; index > 0; index -= 1) {
    const draw = nextRandom(state);
    state = draw.state;
    const other = Math.floor(draw.value * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

/**
 * Builds the seventy league matches for ten Franchises, so that each plays fourteen: seven at home and seven away.
 * The Franchises are placed on a ring in an order set by the Lobby, then each plays the ones one and two places away
 * at home and away, the ones three and four places away once (home against the one ahead, away against the one behind),
 * and the one opposite twice. The list is then shuffled into a season order, again by the Lobby.
 *
 * @param codes - The ten Franchise codes.
 * @param lobbyCode - The Lobby's code, which makes every Lobby's fixtures different but repeatable.
 * @returns The seventy fixtures in the order they are played.
 * @throws RangeError when there are not exactly ten Franchises.
 */
export function leagueSchedule(codes: readonly string[], lobbyCode: string): Fixture[] {
  if (codes.length !== LEAGUE_FRANCHISES) {
    throw new RangeError(`a league needs ${LEAGUE_FRANCHISES} Franchises`);
  }
  const ring = shuffled(codes, `${lobbyCode}|ring`);
  const fixtures: Fixture[] = [];
  ring.forEach((home, index) => {
    /**
     * Finds the Franchise some places further along the ring.
     *
     * @param offset - How many places along.
     * @returns That Franchise's code.
     */
    const opponentAt = (offset: number) => ring[(index + offset) % LEAGUE_FRANCHISES];
    for (const offset of TWO_LEG_OFFSETS) {
      fixtures.push({ home, away: opponentAt(offset) }, { home: opponentAt(offset), away: home });
    }
    for (const offset of ONE_LEG_OFFSETS) fixtures.push({ home, away: opponentAt(offset) });
    if (index < OPPOSITE_OFFSET) {
      fixtures.push(
        { home, away: opponentAt(OPPOSITE_OFFSET) },
        { home: opponentAt(OPPOSITE_OFFSET), away: home },
      );
    }
  });
  return shuffled(fixtures, `${lobbyCode}|season`);
}
