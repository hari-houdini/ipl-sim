import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { CricsheetDelivery, CricsheetMatch } from "./cricsheet.schema";
import { type PackRules, validatePack } from "./data-pack.service";
import { BALLS_PER_OVER } from "./pack-build.const";
import { buildPack } from "./pack-build.engine";

/** Small requirements so a hand-made league can pass. */
const SMALL_RULES: PackRules = {
  franchises: 10,
  cricketers: 12,
  marquee: 3,
  perRole: { Batter: 2, Wicketkeeper: 1, "All-rounder": 1, Bowler: 2 },
  uncappedIndians: 2,
  overseas: 2,
  venues: 5,
};

/** Balls in one made-up innings, enough for every player to clear the "played enough" limits. */
const BALLS_PER_INNINGS = 120;

/**
 * Names the registry id of a made-up player.
 *
 * @param name - The player's name.
 * @returns A stable fake id.
 */
const idOf = (name: string) => `id-${name.replaceAll(" ", "")}`;

/** How one side plays in a made-up innings. */
const SideSchema = z.object({
  team: z.string(),
  batters: z.array(z.string()),
  bowlers: z.array(z.string()),
  /** Runs the batter scores off each ball; missing means 1. */
  runsPerBall: z.record(z.string(), z.number()).optional(),
  /** A wicket falls every this many balls (0 or missing means never). */
  wicketEvery: z.number().optional(),
  /** Who stumps the batter when a wicket falls; missing means bowled. */
  keeper: z.string().optional(),
});
/** One made-up side, as a TypeScript type. */
type Side = z.infer<typeof SideSchema>;

/**
 * Plays one made-up innings: batters take turns, bowlers bowl an over each in turn.
 *
 * @param batting - The side batting, who also names the bowling side's keeper through `keeper`.
 * @param bowling - The side bowling.
 * @returns Every ball, grouped into overs of six.
 */
function innings(batting: Side, bowling: Side) {
  const deliveries: CricsheetDelivery[] = [];
  for (let ball = 0; ball < BALLS_PER_INNINGS; ball++) {
    const batter = batting.batters[ball % batting.batters.length];
    const bowler = bowling.bowlers[Math.floor(ball / BALLS_PER_OVER) % bowling.bowlers.length];
    const runs = batting.runsPerBall?.[batter] ?? 1;
    const falls = bowling.wicketEvery ? (ball + 1) % bowling.wicketEvery === 0 : false;
    deliveries.push({
      batter,
      bowler,
      runs: { batter: runs, extras: 0, total: runs },
      ...(falls
        ? {
            wickets: [
              bowling.keeper
                ? { kind: "stumped", player_out: batter, fielders: [{ name: bowling.keeper }] }
                : { kind: "bowled", player_out: batter },
            ],
          }
        : {}),
    });
  }
  const overs = [];
  for (let start = 0; start < deliveries.length; start += BALLS_PER_OVER)
    overs.push({ deliveries: deliveries.slice(start, start + BALLS_PER_OVER) });
  return { team: batting.team, overs };
}

/**
 * Makes one made-up match between two sides.
 *
 * @param season - The season label.
 * @param home - One side.
 * @param away - The other side.
 * @returns The match in Cricsheet's shape.
 */
function match(season: number | string, home: Side, away: Side): CricsheetMatch {
  /** Lists each player in a side once. */
  const everyone = (side: Side) => [
    ...new Set([...side.batters, ...side.bowlers, ...(side.keeper ? [side.keeper] : [])]),
  ];
  const players = { [home.team]: everyone(home), [away.team]: everyone(away) };
  const registry = Object.fromEntries(
    [...everyone(home), ...everyone(away)].map((name) => [name, idOf(name)]),
  );
  return {
    info: { season, teams: [home.team, away.team], players, registry: { people: registry } },
    innings: [innings(home, away), innings(away, home)],
  };
}

/** Made-up matches played in each season of the made-up league. */
const MATCHES_PER_SEASON = 3;

/** The first made-up side: a star batter, a steady one, a keeper, an all-rounder and three bowlers. */
const SIDE_A: Side = {
  team: "Team A",
  batters: ["Star Bat", "Steady Bat", "Keeper Kay", "Allround Al"],
  bowlers: ["Allround Al", "Quick Bo", "Tidy Tom", "Spinner Sam"],
  runsPerBall: { "Star Bat": 2, "Steady Bat": 1, "Keeper Kay": 1, "Allround Al": 1 },
  wicketEvery: 24,
  keeper: "Keeper Kay",
};
/** The second made-up side: young and overseas players. */
const SIDE_B: Side = {
  team: "Team B",
  batters: ["Young Gun", "Overseas Ollie", "Overseas Ozzy", "Tail Ender"],
  bowlers: ["Overseas Ozzy", "Young Quick", "Tail Ender", "Overseas Ollie"],
  runsPerBall: { "Young Gun": 1, "Overseas Ollie": 2, "Overseas Ozzy": 1, "Tail Ender": 1 },
  wicketEvery: 30,
};

/** Every season's matches for the made-up league, oldest and newest. */
const IPL: CricsheetMatch[] = [2019, 2020, 2021, 2022, 2023, 2024, 2025].flatMap((season) =>
  Array.from({ length: MATCHES_PER_SEASON }, () => match(season, SIDE_A, SIDE_B)),
);

/** Internationals: Ollie and Ozzy play for Australia, Star Bat and Steady Bat for India. */
const INTERNATIONALS: CricsheetMatch[] = [
  match(
    2024,
    { team: "India", batters: ["Star Bat", "Steady Bat"], bowlers: ["Quick Bo"] },
    { team: "Australia", batters: ["Overseas Ollie", "Overseas Ozzy"], bowlers: ["Overseas Ozzy"] },
  ),
];

describe("building the real pack from open data", () => {
  const pack = buildPack({ ipl: IPL, internationals: INTERNATIONALS }, SMALL_RULES);
  /** Finds a Cricketer in the built pack by name, failing the test if absent. */
  const byName = (name: string) => {
    const found = pack.cricketers.find((cricketer) => cricketer.name === name);
    if (!found) throw new Error(`no ${name}`);
    return found;
  };

  it("passes the validator", () => {
    expect(validatePack(pack, SMALL_RULES)).toEqual({ ok: true, pack: expect.anything() });
  });

  it("gives every Cricketer a neutral id, with real names only as text", () => {
    expect(pack.cricketers.every((cricketer) => /^c-\d{3}$/.test(cricketer.id))).toBe(true);
    expect(byName("Star Bat").id).not.toContain("Star");
  });

  it("works out each Role from what the player did", () => {
    expect(byName("Keeper Kay").visible.role).toBe("Wicketkeeper");
    expect(byName("Star Bat").visible.role).toBe("Batter");
    expect(byName("Quick Bo").visible.role).toBe("Bowler");
    expect(byName("Allround Al").visible.role).toBe("All-rounder");
  });

  it("marks anyone who played an international as capped, with that country", () => {
    expect(byName("Star Bat").visible).toMatchObject({ capped: true, country: "India" });
    expect(byName("Overseas Ollie").visible).toMatchObject({ capped: true, country: "Australia" });
  });

  it("treats a player with no internationals as an Uncapped Indian", () => {
    expect(byName("Young Gun").visible).toMatchObject({ capped: false, country: "India" });
  });

  it("rates the better player higher and keeps every rating in range", () => {
    expect(byName("Star Bat").visible.overall).toBeGreaterThan(
      byName("Steady Bat").visible.overall,
    );
    for (const cricketer of pack.cricketers) {
      expect(cricketer.visible.overall).toBeGreaterThanOrEqual(1);
      expect(cricketer.visible.overall).toBeLessThanOrEqual(100);
      for (const value of Object.values(cricketer.hidden)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(100);
      }
    }
  });

  it("puts better players in higher Base Price tiers", () => {
    const best = byName("Star Bat").visible;
    const worst = [...pack.cricketers].sort(
      (first, second) => first.visible.overall - second.visible.overall,
    )[0].visible;
    expect(best.basePriceLakh).toBeGreaterThan(worst.basePriceLakh);
  });

  it("is reproducible: the same data in any order builds the identical pack", () => {
    const again = buildPack(
      { ipl: [...IPL].reverse(), internationals: INTERNATIONALS },
      SMALL_RULES,
    );
    expect(again).toEqual(pack);
  });

  it("only counts the most recent seasons", () => {
    const old = match(2008, { ...SIDE_A, batters: ["Old Timer", "Star Bat"] }, SIDE_B);
    const built = buildPack({ ipl: [...IPL, old], internationals: INTERNATIONALS }, SMALL_RULES);
    expect(built.cricketers.some((cricketer) => cricketer.name === "Old Timer")).toBe(false);
  });

  it("does not give a country to a player who only appeared for a World XI", () => {
    const worldXi = match(
      2024,
      { team: "ICC World XI", batters: ["Young Gun"], bowlers: ["Quick Bo"] },
      { team: "India", batters: ["Star Bat"], bowlers: ["Steady Bat"] },
    );
    const built = buildPack(
      { ipl: IPL, internationals: [...INTERNATIONALS, worldXi] },
      SMALL_RULES,
    );
    const youngGun = built.cricketers.find((cricketer) => cricketer.name === "Young Gun");
    expect(youngGun?.visible).toMatchObject({ capped: false, country: "India" });
  });

  it("does not let a short hot streak outrank a long career", () => {
    const flash: Side = {
      ...SIDE_A,
      team: "Team C",
      batters: ["Cameo Carl", "Cameo Cy", "Cameo Cal", "Cameo Cub"],
      runsPerBall: { "Cameo Carl": 6, "Cameo Cy": 6, "Cameo Cal": 6, "Cameo Cub": 6 },
      keeper: undefined,
      bowlers: ["Quick Bo"],
    };
    const cameos = Array.from({ length: 5 }, () => match(2025, flash, SIDE_B));
    const built = buildPack(
      { ipl: [...IPL, ...cameos], internationals: INTERNATIONALS },
      { ...SMALL_RULES, cricketers: 16 },
    );
    /** Reads a Cricketer's overall rating by name. */
    const rating = (name: string) =>
      built.cricketers.find((cricketer) => cricketer.name === name)?.visible.overall ?? 0;
    expect(rating("Star Bat")).toBeGreaterThan(rating("Cameo Carl"));
  });

  it("lets a hand-entered nationality win over the match data", () => {
    const youngGunId = idOf("Young Gun");
    const built = buildPack({ ipl: IPL, internationals: INTERNATIONALS }, SMALL_RULES, {
      [youngGunId]: { country: "Afghanistan", capped: true },
    });
    const youngGun = built.cricketers.find((cricketer) => cricketer.name === "Young Gun");
    expect(youngGun?.visible).toMatchObject({ capped: true, country: "Afghanistan" });
  });

  it("reads season labels such as 2020/21 by their first year", () => {
    const labelled = IPL.map((game) => ({
      ...game,
      info: { ...game.info, season: `${game.info.season}/${String(game.info.season).slice(2)}` },
    }));
    expect(buildPack({ ipl: labelled, internationals: INTERNATIONALS }, SMALL_RULES)).toEqual(pack);
  });

  it("notes how much data it was built from, so a rebuild can be checked", () => {
    expect(pack.meta.notes[0]).toBe(
      `Built from ${IPL.length} IPL matches and ${INTERNATIONALS.length} international matches (newest IPL season in the data: 2025).`,
    );
  });

  it("asks for the Cricsheet credit and states the changes made", () => {
    const notes = pack.meta.notes.join("\n");
    expect(notes).toMatch(/Credit to show/);
    expect(notes).toMatch(/Changes made/);
  });

  it("records each source with its licence, and the sources it left out", () => {
    expect(pack.meta.sources.length).toBeGreaterThan(0);
    for (const source of pack.meta.sources) expect(source.licence).toMatch(/ODC-By/);
    expect(pack.meta.excluded.length).toBeGreaterThan(0);
    for (const left of pack.meta.excluded) expect(left.reason).toMatch(/\S/);
  });

  it("records the attribution and the advice to see an Indian IP lawyer", () => {
    const notes = pack.meta.notes.join("\n");
    expect(notes).toMatch(/Cricsheet/);
    expect(notes).toMatch(/Indian IP lawyer/);
  });

  it("holds names and stats only: there is no field for a logo, photo or likeness", () => {
    /**
     * Lists every field name used anywhere in a value.
     *
     * @param value - Any JSON value.
     * @returns All the object keys inside it.
     */
    const keysOf = (value: unknown): string[] =>
      Array.isArray(value)
        ? value.flatMap(keysOf)
        : value && typeof value === "object"
          ? Object.entries(value).flatMap(([key, inner]) => [key, ...keysOf(inner)])
          : [];
    expect(keysOf(pack).filter((key) => /logo|photo|image|crest|likeness/i.test(key))).toEqual([]);
  });

  it("fails clearly when the data cannot fill the pack", () => {
    expect(() => buildPack({ ipl: [], internationals: [] }, SMALL_RULES)).toThrow(/Cricketers/);
  });
});
