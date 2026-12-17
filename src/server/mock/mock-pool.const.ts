import type { CricketerRecord } from "../data-pack/data-pack.schema";
import { devPack } from "../data-pack/dev-pack.const";
import type { HiddenRatings } from "../game/xi-rules.schema";
import type { MatchPlayer } from "../match/match.types";
import { toMatchPlayer } from "../match/match-player.service";
import type { CricketerView } from "../protocol/protocol.schema";
import { HOME_COUNTRY } from "../protocol/squad-rules.const";

/** How many extra invented Cricketers the mock keeps in reserve, so every Squad can reach fifteen. */
const FILLER_COUNT = 200;
/** The Roles of the reserve Cricketers, repeated in this order so every Role is well stocked. */
const FILLER_ROLE_CYCLE: readonly CricketerRecord["visible"]["role"][] = [
  "Batter",
  "Bowler",
  "Bowler",
  "All-rounder",
  "Wicketkeeper",
  "Batter",
  "Bowler",
  "All-rounder",
];
/** Every how-manyth reserve Cricketer is Overseas. */
const OVERSEAS_EVERY = 4;
/** Every how-manyth Indian reserve Cricketer is Uncapped. */
const UNCAPPED_EVERY = 3;
/** The countries the Overseas reserve Cricketers come from, in turn. */
const OVERSEAS_COUNTRIES = ["Australia", "England", "South Africa", "New Zealand"] as const;
/** The Base Price of every reserve Cricketer, in lakh. */
const FILLER_BASE_PRICE_LAKH = 20;
/** The lowest and the spread of the reserve Cricketers' overall rating. */
const FILLER_OVERALL = { lowest: 30, spread: 25 } as const;
/** How a Role shapes the hidden batting and bowling ratings of a reserve Cricketer (the spread is added on top). */
const FILLER_PROFILE = {
  Batter: { batting: 55, bowling: 10 },
  Wicketkeeper: { batting: 50, bowling: 5 },
  "All-rounder": { batting: 45, bowling: 50 },
  Bowler: { batting: 15, bowling: 55 },
} as const;
/** How far the hidden ratings of a reserve Cricketer vary between individuals. */
const RATING_SPREAD = 15;
/** The middling hidden rating for fielding, consistency and clutch. */
const MIDDLING_RATING = 50;

/**
 * Builds the invented reserve Cricketers (cheap, spread over every Role and origin) that the mock hands out when an
 * Auction ends with Squads still short. A real pack will never need them.
 *
 * @returns The reserve Cricketers.
 */
function buildFiller(): CricketerRecord[] {
  return Array.from({ length: FILLER_COUNT }, (_, index) => {
    const role = FILLER_ROLE_CYCLE[index % FILLER_ROLE_CYCLE.length];
    const overseas = index % OVERSEAS_EVERY === 0;
    const profile = FILLER_PROFILE[role];
    const wobble = index % RATING_SPREAD;
    return {
      id: `r-${String(index + 1).padStart(3, "0")}`,
      name: `Reserve Cricketer ${index + 1}`,
      sourceId: "fixture",
      visible: {
        role,
        country: overseas
          ? OVERSEAS_COUNTRIES[(index / OVERSEAS_EVERY) % OVERSEAS_COUNTRIES.length]
          : HOME_COUNTRY,
        capped: overseas || index % UNCAPPED_EVERY !== 0,
        basePriceLakh: FILLER_BASE_PRICE_LAKH,
        overall: FILLER_OVERALL.lowest + (index % FILLER_OVERALL.spread),
      },
      hidden: {
        batting: profile.batting + wobble,
        bowling: profile.bowling + wobble,
        fielding: MIDDLING_RATING,
        consistency: MIDDLING_RATING,
        clutch: MIDDLING_RATING,
      },
    };
  });
}

/** Everyone the mock knows about: the fixture Cricketers that are auctioned, then the reserve Cricketers. */
const EVERYONE: CricketerRecord[] = [...devPack.cricketers, ...buildFiller()];

/** The reserve Cricketers as people see them (permitted facts only). */
export const FILLER_VIEWS: readonly CricketerView[] = EVERYONE.slice(devPack.cricketers.length).map(
  (record) => ({ id: record.id, name: record.name, ...record.visible }),
);

/**
 * Looks up a Cricketer's hidden ratings. They stay on the server.
 *
 * @param id - The Cricketer's id.
 * @returns Their hidden batting and bowling ratings (zero when unknown).
 */
export function hiddenRatingsOf(id: string): HiddenRatings {
  const record = EVERYONE.find((candidate) => candidate.id === id);
  return { batting: record?.hidden.batting ?? 0, bowling: record?.hidden.bowling ?? 0 };
}

/**
 * Looks up a Cricketer's name.
 *
 * @param id - The Cricketer's id.
 * @returns Their name, or the id when unknown.
 */
export function cricketerNameOf(id: string): string {
  return EVERYONE.find((candidate) => candidate.id === id)?.name ?? id;
}

/**
 * Looks up a Cricketer as the match engine sees them, hidden ratings included (server only).
 *
 * @param id - The Cricketer's id.
 * @returns The match player.
 * @throws RangeError when the Cricketer is unknown.
 */
export function matchPlayerOf(id: string): MatchPlayer {
  const record = EVERYONE.find((candidate) => candidate.id === id);
  if (!record) throw new RangeError(`unknown Cricketer ${id}`);
  return toMatchPlayer(record);
}
