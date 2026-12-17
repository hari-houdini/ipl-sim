// Server-only. Turns open cricket match data into the data pack. Pure: the same matches always build the same pack.
import { VENUES } from "../game/venue.const";
import { FRANCHISES } from "../protocol/franchise.const";
import type { CricsheetMatch, PackBuildInput } from "./cricsheet.schema";
import { BASE_PRICE_TIERS_LAKH, type CricketerRecord, type Pack } from "./data-pack.schema";
import { FULL_RULES, type PackRules, validatePack } from "./data-pack.service";
import {
  ALLROUNDER_BALLS_BOWLED,
  ALLROUNDER_BALLS_FACED,
  ALLROUNDER_BATTING_SHARE,
  BALLS_PER_OVER,
  BALLS_PER_SPELL,
  BASE_PRICE_BY_RATING,
  BATTING,
  BOWLER_WICKETS,
  BOWLING,
  CLUTCH,
  COUNTRY_OVERRIDES,
  CRICKETER_ID_DIGITS,
  DEATH_OVERS_START,
  DEFAULT_COUNTRY,
  FIELDING_DISMISSALS,
  FULL_TRUST_BALLS_BOWLED,
  FULL_TRUST_BALLS_FACED,
  HIDDEN_FLOOR,
  KEEPER_BATTING_SHARE,
  MIN_BALLS_BOWLED,
  MIN_BALLS_FACED,
  MIN_BOWLER_BALLS,
  MIN_DEATH_BALLS,
  MIN_MATCHES,
  MIN_STUMPINGS,
  NOT_A_COUNTRY,
  OVERALL_CEILING,
  OVERALL_FLOOR,
  PERCENT,
  RECENT_SEASONS,
  SHORT_ID_DIGITS,
  SOLID_INNINGS_RUNS,
  TARGET_POOL_SIZE,
  TOP_FIELDING_PER_MATCH,
  UNCAPPED_INDIAN_SPARE,
  YEAR_DIGITS,
} from "./pack-build.const";
import type { Candidate, CountryOverride } from "./pack-build.schema";
import { CRICSHEET_SOURCES, EXCLUDED_SOURCES, PACK_NOTES } from "./pack-sources.const";

/** The four Roles, as the pack names them. */
type Role = CricketerRecord["visible"]["role"];

/**
 * One player's running totals over the recent IPL seasons. It holds Sets and Maps, so it is a runtime accumulator
 * rather than a data shape, and is not a schema.
 */
interface Tally {
  name: string;
  matches: Set<number>;
  ballsFaced: number;
  runs: number;
  /** Runs in each innings the player batted in, by "match-innings". */
  inningsRuns: Map<string, number>;
  deathBallsFaced: number;
  deathRuns: number;
  ballsBowled: number;
  runsConceded: number;
  wickets: number;
  matchesBowled: Set<number>;
  matchesWithWicket: Set<number>;
  deathBallsBowled: number;
  deathRunsConceded: number;
  fieldingActions: number;
  stumpings: number;
}

/**
 * Writes a neutral id such as f-01 or c-001.
 *
 * @param prefix - The letter for the kind of record.
 * @param index - The record's position in its list, counting from 0.
 * @param digits - How many digits to pad the number to.
 * @returns The id.
 */
function neutralId(prefix: string, index: number, digits: number): string {
  return `${prefix}-${String(index + 1).padStart(digits, "0")}`;
}

/**
 * Keeps a number between 0 and 1.
 *
 * @param value - Any number.
 * @returns The number, held to 0 at the bottom and 1 at the top.
 */
function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * Makes an empty set of totals for a player.
 *
 * @param name - The player's name.
 * @returns Totals all at zero.
 */
function emptyTally(name: string): Tally {
  return {
    name,
    matches: new Set(),
    ballsFaced: 0,
    runs: 0,
    inningsRuns: new Map(),
    deathBallsFaced: 0,
    deathRuns: 0,
    ballsBowled: 0,
    runsConceded: 0,
    wickets: 0,
    matchesBowled: new Set(),
    matchesWithWicket: new Set(),
    deathBallsBowled: 0,
    deathRunsConceded: 0,
    fieldingActions: 0,
    stumpings: 0,
  };
}

/**
 * Reads the year a season starts in, from labels such as 2021 or "2020/21".
 *
 * @param season - The season label.
 * @returns The first four digits as a number.
 */
function seasonYear(season: string | number): number {
  return Number(String(season).slice(0, YEAR_DIGITS));
}

/**
 * Picks the matches from the most recent seasons.
 *
 * @param matches - Every IPL match.
 * @returns Only the matches from the newest `RECENT_SEASONS` seasons, in a fixed order.
 */
function recentMatches(matches: readonly CricsheetMatch[]): CricsheetMatch[] {
  const years = [...new Set(matches.map((game) => seasonYear(game.info.season)))].sort(
    (earlier, later) => later - earlier,
  );
  const keep = new Set(years.slice(0, RECENT_SEASONS));
  return matches.filter((game) => keep.has(seasonYear(game.info.season)));
}

/**
 * Adds up every player's batting, bowling and fielding over the given matches.
 *
 * @param matches - The matches to count.
 * @returns Totals by registry id.
 */
function tallyMatches(matches: readonly CricsheetMatch[]): Map<string, Tally> {
  const tallies = new Map<string, Tally>();
  /**
   * Finds (or starts) a player's totals.
   *
   * @param registry - The match's name-to-id table.
   * @param name - The player's name in that match.
   * @returns Their totals, or undefined when the match has no id for them.
   */
  const tallyOf = (registry: Record<string, string>, name: string | undefined) => {
    const registryId = name ? registry[name] : undefined;
    if (!name || !registryId) return undefined;
    let tally = tallies.get(registryId);
    if (!tally) {
      tally = emptyTally(name);
      tallies.set(registryId, tally);
    }
    return tally;
  };
  matches.forEach((game, matchIndex) => {
    const registry = game.info.registry.people;
    for (const squad of Object.values(game.info.players))
      for (const name of squad) tallyOf(registry, name)?.matches.add(matchIndex);
    game.innings.forEach((inning, inningsIndex) => {
      const inningsKey = `${matchIndex}-${inningsIndex}`;
      inning.overs.forEach((over, overIndex) => {
        const isDeath = overIndex >= DEATH_OVERS_START;
        for (const ball of over.deliveries) {
          const wides = ball.extras?.wides ?? 0;
          const noBalls = ball.extras?.noballs ?? 0;
          const byes = (ball.extras?.byes ?? 0) + (ball.extras?.legbyes ?? 0);
          const batter = tallyOf(registry, ball.batter);
          if (batter && wides === 0) {
            batter.ballsFaced += 1;
            if (isDeath) batter.deathBallsFaced += 1;
          }
          if (batter) {
            batter.runs += ball.runs.batter;
            if (isDeath) batter.deathRuns += ball.runs.batter;
            batter.inningsRuns.set(
              inningsKey,
              (batter.inningsRuns.get(inningsKey) ?? 0) + ball.runs.batter,
            );
          }
          const bowler = tallyOf(registry, ball.bowler);
          if (bowler) {
            bowler.matchesBowled.add(matchIndex);
            const conceded = ball.runs.total - byes;
            bowler.runsConceded += conceded;
            if (isDeath) bowler.deathRunsConceded += conceded;
            if (wides === 0 && noBalls === 0) {
              bowler.ballsBowled += 1;
              if (isDeath) bowler.deathBallsBowled += 1;
            }
          }
          for (const wicket of ball.wickets ?? []) {
            if (bowler && BOWLER_WICKETS.includes(wicket.kind)) {
              bowler.wickets += 1;
              bowler.matchesWithWicket.add(matchIndex);
            }
            if (!FIELDING_DISMISSALS.includes(wicket.kind)) continue;
            wicket.fielders?.forEach((fielder, fielderIndex) => {
              const fieldingTally = tallyOf(registry, fielder.name);
              if (!fieldingTally) return;
              fieldingTally.fieldingActions += 1;
              if (wicket.kind === "stumped" && fielderIndex === 0) fieldingTally.stumpings += 1;
            });
          }
        }
      });
    });
  });
  return tallies;
}

/**
 * Works out who has played internationals (so is capped) and for which country, by registry id.
 *
 * @param matches - Men's international matches.
 * @returns The country each capped player played for most often.
 */
function internationalCountries(matches: readonly CricsheetMatch[]): Map<string, string> {
  const votes = new Map<string, Map<string, number>>();
  for (const game of matches)
    for (const [team, squad] of Object.entries(game.info.players))
      for (const name of NOT_A_COUNTRY.includes(team) ? [] : squad) {
        const registryId = game.info.registry.people[name];
        if (!registryId) continue;
        const teamVotes = votes.get(registryId) ?? new Map<string, number>();
        teamVotes.set(team, (teamVotes.get(team) ?? 0) + 1);
        votes.set(registryId, teamVotes);
      }
  const countries = new Map<string, string>();
  for (const [registryId, teamVotes] of votes) {
    const [home] = [...teamVotes].sort(
      ([firstTeam, firstCount], [secondTeam, secondCount]) =>
        secondCount - firstCount || firstTeam.localeCompare(secondTeam),
    );
    countries.set(registryId, home[0]);
  }
  return countries;
}

/**
 * Decides a player's Role from what they did.
 *
 * @param tally - Their totals.
 * @returns Wicketkeeper if they made stumpings, All-rounder if they both bat and bowl a lot, Bowler if they mostly bowl, else Batter.
 */
function roleOf(tally: Tally): Role {
  if (tally.stumpings >= MIN_STUMPINGS) return "Wicketkeeper";
  if (tally.ballsBowled >= ALLROUNDER_BALLS_BOWLED && tally.ballsFaced >= ALLROUNDER_BALLS_FACED)
    return "All-rounder";
  if (tally.ballsBowled >= MIN_BOWLER_BALLS) return "Bowler";
  return "Batter";
}

/**
 * Scores a player's batting from 0 to 1 using their average and strike rate.
 *
 * @param tally - Their totals.
 * @returns The score, 0 when they have faced too few balls.
 */
function battingScore(tally: Tally): number {
  if (tally.ballsFaced < MIN_BALLS_FACED) return 0;
  const average = tally.runs / Math.max(1, tally.inningsRuns.size);
  const strikeRate = (tally.runs / tally.ballsFaced) * PERCENT;
  const raw =
    BATTING.averageWeight * clamp01(average / BATTING.topAverage) +
    BATTING.strikeRateWeight *
      clamp01((strikeRate - BATTING.strikeRateFloor) / BATTING.strikeRateSpan);
  return raw * clamp01(tally.ballsFaced / FULL_TRUST_BALLS_FACED);
}

/**
 * Scores a player's bowling from 0 to 1 using wickets and economy.
 *
 * @param tally - Their totals.
 * @returns The score, 0 when they have bowled too few balls.
 */
function bowlingScore(tally: Tally): number {
  if (tally.ballsBowled < MIN_BALLS_BOWLED) return 0;
  const wicketsPerSpell = (tally.wickets / tally.ballsBowled) * BALLS_PER_SPELL;
  const economy = (tally.runsConceded / tally.ballsBowled) * BALLS_PER_OVER;
  const raw =
    BOWLING.wicketWeight * clamp01(wicketsPerSpell / BOWLING.topWicketsPerSpell) +
    BOWLING.economyWeight * clamp01((BOWLING.worstEconomy - economy) / BOWLING.economySpan);
  return raw * clamp01(tally.ballsBowled / FULL_TRUST_BALLS_BOWLED);
}

/**
 * Scores consistency: how often the player does something useful when they play.
 *
 * @param tally - Their totals.
 * @returns The better of: share of innings with a solid score, and share of bowling matches with a wicket.
 */
function consistencyScore(tally: Tally): number {
  const innings = [...tally.inningsRuns.values()];
  const solid = innings.length
    ? innings.filter((runs) => runs >= SOLID_INNINGS_RUNS).length / innings.length
    : 0;
  const taking = tally.matchesBowled.size
    ? tally.matchesWithWicket.size / tally.matchesBowled.size
    : 0;
  return Math.max(solid, taking);
}

/**
 * Scores clutch: how well the player does in the last five overs.
 *
 * @param tally - Their totals.
 * @returns The better of the death-over batting and bowling scores, or a neutral score with too little data.
 */
function clutchScore(tally: Tally): number {
  const scores: number[] = [];
  if (tally.deathBallsFaced >= MIN_DEATH_BALLS)
    scores.push(
      clamp01(
        ((tally.deathRuns / tally.deathBallsFaced) * PERCENT - CLUTCH.strikeRateFloor) /
          CLUTCH.strikeRateSpan,
      ),
    );
  if (tally.deathBallsBowled >= MIN_DEATH_BALLS)
    scores.push(
      clamp01(
        (CLUTCH.worstEconomy -
          (tally.deathRunsConceded / tally.deathBallsBowled) * BALLS_PER_OVER) /
          CLUTCH.economySpan,
      ),
    );
  return scores.length ? Math.max(...scores) : CLUTCH.neutral;
}

/**
 * Turns a 0-to-1 score into a whole hidden skill, never below the floor.
 *
 * @param score - A score from 0 to 1.
 * @returns A whole number from the floor up to 100.
 */
function hiddenSkill(score: number): number {
  return Math.max(HIDDEN_FLOOR, Math.round(score * PERCENT));
}

/**
 * Builds a candidate from a player's totals.
 *
 * @param registryId - The player's registry id.
 * @param tally - Their totals.
 * @param countries - Which country each capped player played for.
 * @param overrides - Hand-entered nationalities that win over the match data.
 * @returns The candidate with Role, country, capped status, hidden skills and a ranking score.
 */
function candidateOf(
  registryId: string,
  tally: Tally,
  countries: ReadonlyMap<string, string>,
  overrides: Readonly<Record<string, CountryOverride>>,
): Candidate {
  const role = roleOf(tally);
  const batting = battingScore(tally);
  const bowling = bowlingScore(tally);
  const fielding = clamp01(
    tally.fieldingActions / Math.max(1, tally.matches.size) / TOP_FIELDING_PER_MATCH,
  );
  const rankingScore =
    role === "Wicketkeeper"
      ? KEEPER_BATTING_SHARE * batting + (1 - KEEPER_BATTING_SHARE) * fielding
      : role === "Bowler"
        ? bowling
        : role === "All-rounder"
          ? ALLROUNDER_BATTING_SHARE * batting + (1 - ALLROUNDER_BATTING_SHARE) * bowling
          : batting;
  return {
    registryId,
    name: tally.name,
    role,
    country: overrides[registryId]?.country ?? countries.get(registryId) ?? DEFAULT_COUNTRY,
    capped: overrides[registryId]?.capped ?? countries.has(registryId),
    hidden: {
      batting: hiddenSkill(batting),
      bowling: hiddenSkill(bowling),
      fielding: hiddenSkill(fielding),
      consistency: hiddenSkill(consistencyScore(tally)),
      clutch: hiddenSkill(clutchScore(tally)),
    },
    rankingScore,
  };
}

/**
 * Orders candidates best first, with the registry id breaking ties so the order never depends on input order.
 *
 * @param candidates - The candidates.
 * @returns A new, sorted list.
 */
function bestFirst(candidates: readonly Candidate[]): Candidate[] {
  return [...candidates].sort(
    (first, second) =>
      second.rankingScore - first.rankingScore || first.registryId.localeCompare(second.registryId),
  );
}

/**
 * Picks the pool: first enough of each Role, Uncapped Indians and Overseas Cricketers to meet the rules, then the best of the rest.
 *
 * @param candidates - Everyone eligible.
 * @param rules - The size and balance the pack must reach.
 * @returns The chosen candidates.
 */
function selectPool(candidates: readonly Candidate[], rules: PackRules): Candidate[] {
  const ranked = bestFirst(candidates);
  const chosen = new Set<Candidate>();
  /**
   * Adds the best remaining candidates that fit until at least `needed` chosen ones fit.
   *
   * @param fits - Whether a candidate counts towards this need.
   * @param needed - How many are needed in total.
   */
  const fill = (fits: (candidate: Candidate) => boolean, needed: number) => {
    let have = [...chosen].filter(fits).length;
    for (const candidate of ranked) {
      if (have >= needed) return;
      if (!chosen.has(candidate) && fits(candidate)) {
        chosen.add(candidate);
        have += 1;
      }
    }
  };
  for (const [role, needed] of Object.entries(rules.perRole))
    fill((candidate) => candidate.role === role, needed);
  fill(
    (candidate) => candidate.country === DEFAULT_COUNTRY && !candidate.capped,
    rules.uncappedIndians + UNCAPPED_INDIAN_SPARE,
  );
  fill((candidate) => candidate.country !== DEFAULT_COUNTRY, rules.overseas);
  fill(() => true, Math.max(rules.cricketers, Math.min(TARGET_POOL_SIZE, ranked.length)));
  return bestFirst([...chosen]);
}

/**
 * Looks up the Base Price for an overall rating.
 *
 * @param overall - The rating.
 * @returns The first tier in the table the rating reaches, always one of the allowed tiers.
 */
function basePriceFor(overall: number): number {
  const lakh = (
    BASE_PRICE_BY_RATING.find((tier) => overall >= tier.minOverall) ?? BASE_PRICE_BY_RATING.at(-1)
  )?.lakh;
  if (lakh === undefined || !(BASE_PRICE_TIERS_LAKH as readonly number[]).includes(lakh))
    throw new Error(`Base Price table gives ${lakh}, which is not an allowed tier`);
  return lakh;
}

/**
 * Stretches the ranking scores into overall ratings from the floor to the ceiling, then breaks any tie at the Marquee edge.
 *
 * @param ranked - The chosen candidates, best first.
 * @param marquee - How many Cricketers make the Marquee Set.
 * @returns One overall rating per candidate, in the same order, never rising down the list.
 */
function overallRatings(ranked: readonly Candidate[], marquee: number): number[] {
  const top = ranked[0]?.rankingScore ?? 0;
  const bottom = ranked.at(-1)?.rankingScore ?? 0;
  const span = top - bottom || 1;
  const ratings: number[] = [];
  ranked.forEach((candidate, position) => {
    const scaled = Math.round(
      OVERALL_FLOOR +
        ((OVERALL_CEILING - OVERALL_FLOOR) * (candidate.rankingScore - bottom)) / span,
    );
    const ceiling =
      position === 0 ? OVERALL_CEILING : ratings[position - 1] - (position === marquee ? 1 : 0);
    ratings.push(Math.min(scaled, ceiling));
  });
  return ratings;
}

/**
 * Builds the real data pack from open match data. Nothing here is random and nothing reads the clock, so running it
 * again on the same matches gives the same pack.
 *
 * @param input - The IPL matches and the men's international matches.
 * @param rules - The size and balance the pack must reach. Defaults to the real pack's.
 * @param overrides - Hand-entered nationalities that win over the match data. Defaults to the real list.
 * @returns The finished pack, already checked by the validator.
 * @throws Error naming every rule that failed when the data cannot fill the pack.
 */
export function buildPack(
  input: PackBuildInput,
  rules: PackRules = FULL_RULES,
  overrides: Readonly<Record<string, CountryOverride>> = COUNTRY_OVERRIDES,
): Pack {
  const tallies = tallyMatches(recentMatches(input.ipl));
  const countries = internationalCountries(input.internationals);
  const candidates = [...tallies]
    .filter(([, tally]) => tally.matches.size >= MIN_MATCHES)
    .map(([registryId, tally]) => candidateOf(registryId, tally, countries, overrides));
  const pool = selectPool(candidates, rules);
  const overall = overallRatings(pool, rules.marquee);
  const franchises = FRANCHISES.map((franchise, index) => ({
    id: neutralId("f", index, SHORT_ID_DIGITS),
    code: franchise.code,
    name: franchise.name,
  }));
  const pack = {
    meta: {
      name: "IPL Sim real data pack",
      version: 1,
      sources: CRICSHEET_SOURCES,
      notes: [
        `Built from ${input.ipl.length} IPL matches and ${input.internationals.length} international matches (newest IPL season in the data: ${Math.max(...input.ipl.map((game) => seasonYear(game.info.season)))}).`,
        ...PACK_NOTES,
      ],
      excluded: [...EXCLUDED_SOURCES],
    },
    franchises,
    cricketers: pool.map((candidate, index) => ({
      id: neutralId("c", index, CRICKETER_ID_DIGITS),
      name: candidate.name,
      sourceId: "cricsheet-ipl",
      visible: {
        role: candidate.role,
        country: candidate.country,
        capped: candidate.capped,
        basePriceLakh: basePriceFor(overall[index]),
        overall: overall[index],
      },
      hidden: candidate.hidden,
    })),
    venues: FRANCHISES.map((franchise, index) => ({
      id: neutralId("v", index, SHORT_ID_DIGITS),
      name: VENUES[franchise.code].ground,
      homeFranchiseId: franchises[index].id,
      pitch: VENUES[franchise.code].pitch,
    })),
  };
  const result = validatePack(pack, rules);
  if (!result.ok)
    throw new Error(
      `The pack failed validation: ${result.issues.map((issue) => `${issue.rule} (${issue.record}): ${issue.message}`).join("; ")}`,
    );
  return result.pack;
}
