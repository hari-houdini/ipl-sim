import type { PackRules } from "../../src/server/data-pack/validate";

type Role = "Batter" | "Wicketkeeper" | "All-rounder" | "Bowler";
type Hidden = [
  batting: number,
  bowling: number,
  fielding: number,
  consistency: number,
  clutch: number,
];

/**
 * Builds one fictional Cricketer in a single readable line.
 *
 * @param n - Number used to make the neutral id and name.
 * @param role - The Cricketer's Role.
 * @param country - Home country; anything other than India counts as Overseas.
 * @param capped - Whether they have played for the national team.
 * @param basePriceLakh - Starting price in lakh.
 * @param overall - The one visible rating, 1 to 100.
 * @param h - Hidden skills: batting, bowling, fielding, consistency, clutch.
 * @returns A Cricketer record in the data pack format.
 */
function c(
  n: number,
  role: Role,
  country: string,
  capped: boolean,
  basePriceLakh: number,
  overall: number,
  h: Hidden,
) {
  const id = `c-${String(n).padStart(3, "0")}`;
  return {
    id,
    name: `Fixture Cricketer ${n}`,
    sourceId: "fixture",
    visible: { role, country, capped, basePriceLakh, overall },
    hidden: { batting: h[0], bowling: h[1], fielding: h[2], consistency: h[3], clutch: h[4] },
  };
}

/**
 * A tiny, fictional data pack for tests. It uses made-up names and ids, so it never depends on
 * the real (licence-sensitive) pack.
 */
export const devPack = {
  meta: {
    name: "Dev fixture pack",
    version: 1,
    sources: [
      {
        id: "fixture",
        name: "Invented for tests",
        url: "https://example.invalid/fixture",
        licence: "CC0-1.0",
      },
    ],
  },
  franchises: [
    { id: "f-01", code: "AK", name: "Alpha Kings" },
    { id: "f-02", code: "BR", name: "Bravo Riders" },
    { id: "f-03", code: "CS", name: "Charlie Stars" },
    { id: "f-04", code: "DT", name: "Delta Titans" },
  ],
  cricketers: [
    c(1, "Batter", "India", true, 200, 95, [95, 10, 70, 80, 85]),
    c(2, "Batter", "Australia", true, 200, 93, [92, 12, 75, 78, 80]),
    c(3, "Batter", "India", true, 150, 88, [88, 8, 72, 70, 75]),
    c(4, "Batter", "England", true, 100, 80, [80, 15, 65, 66, 70]),
    c(5, "Batter", "India", false, 30, 60, [62, 5, 60, 55, 50]),
    c(6, "Batter", "India", false, 20, 55, [57, 5, 58, 50, 48]),
    c(7, "Batter", "India", true, 75, 72, [74, 6, 66, 62, 60]),
    c(8, "Wicketkeeper", "India", true, 150, 90, [86, 0, 85, 77, 82]),
    c(9, "Wicketkeeper", "South Africa", true, 100, 82, [80, 0, 82, 70, 72]),
    c(10, "Wicketkeeper", "India", false, 20, 52, [54, 0, 70, 48, 45]),
    c(11, "Wicketkeeper", "India", true, 50, 66, [66, 0, 74, 60, 58]),
    c(12, "All-rounder", "India", true, 200, 94, [84, 82, 80, 82, 88]),
    c(13, "All-rounder", "New Zealand", true, 150, 86, [76, 78, 74, 72, 74]),
    c(14, "All-rounder", "India", false, 30, 58, [54, 56, 60, 52, 50]),
    c(15, "All-rounder", "West Indies", true, 100, 78, [72, 70, 70, 66, 68]),
    c(16, "All-rounder", "India", true, 50, 68, [62, 64, 66, 60, 58]),
    c(17, "Bowler", "India", true, 200, 92, [20, 92, 70, 84, 86]),
    c(18, "Bowler", "Afghanistan", true, 150, 87, [10, 88, 68, 78, 80]),
    c(19, "Bowler", "India", true, 100, 79, [12, 80, 64, 70, 72]),
    c(20, "Bowler", "India", false, 30, 59, [8, 60, 58, 52, 50]),
    c(21, "Bowler", "India", false, 20, 54, [6, 56, 56, 48, 46]),
    c(22, "Bowler", "Sri Lanka", true, 75, 73, [10, 74, 62, 64, 62]),
    c(23, "Bowler", "India", true, 50, 67, [9, 68, 60, 58, 56]),
    c(24, "Bowler", "India", false, 20, 51, [5, 54, 55, 46, 44]),
  ],
  venues: [
    { id: "v-01", name: "Alpha Ground", homeFranchiseId: "f-01", pitch: "flat" },
    { id: "v-02", name: "Bravo Park", homeFranchiseId: "f-02", pitch: "spin" },
    { id: "v-03", name: "Charlie Oval", homeFranchiseId: "f-03", pitch: "pace" },
    { id: "v-04", name: "Delta Dome", homeFranchiseId: "f-04", pitch: "flat" },
  ],
};

/** Small-scale requirements for the fixture pack: the same rules as the real pack, with smaller counts. */
export const FIXTURE_RULES: PackRules = {
  franchises: 4,
  cricketers: 24,
  marquee: 6,
  perRole: { Batter: 5, Wicketkeeper: 3, "All-rounder": 3, Bowler: 6 },
  uncappedIndians: 4,
  overseas: 4,
  venues: 1,
};
