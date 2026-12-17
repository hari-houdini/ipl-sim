// Plain data only. The sources behind the real pack, the ones left out, and the notes recorded in its manifest.
import type { Pack } from "./data-pack.schema";
import { MIN_STUMPINGS, RECENT_SEASONS } from "./pack-build.const";

/** The licence every Cricsheet source is used under. */
const ODC_BY =
  "Open Data Commons Attribution License v1.0 (ODC-By 1.0), https://opendatacommons.org/licenses/by/1-0/";

/**
 * The sources the pack is built from, each with the licence that permits reuse (including commercial use, with attribution).
 *
 * @returns One entry for the IPL matches and one for the international matches.
 */
export function cricsheetSources(): Pack["meta"]["sources"] {
  return [
    {
      id: "cricsheet-ipl",
      name: "Cricsheet: Indian Premier League matches, ball by ball (JSON)",
      url: "https://cricsheet.org/downloads/ipl_json.zip",
      licence: ODC_BY,
    },
    {
      id: "cricsheet-intl",
      name: "Cricsheet: men's Test, ODI and T20I matches, ball by ball (JSON), used only to tell who is capped and for which country",
      url: "https://cricsheet.org/downloads/",
      licence: ODC_BY,
    },
  ];
}

/** Sources looked at and not used, because their licence could not be confirmed as allowing reuse, or they were not needed. */
export const EXCLUDED_SOURCES: Pack["meta"]["excluded"] = [
  {
    name: "ESPNcricinfo statistics",
    url: "https://www.espncricinfo.com/",
    reason: "No open licence found; its terms are not confirmed to allow reuse of its data.",
  },
  {
    name: "Cricbuzz statistics",
    url: "https://www.cricbuzz.com/",
    reason: "No open licence found; its terms are not confirmed to allow reuse of its data.",
  },
  {
    name: "CricketArchive",
    url: "https://cricketarchive.com/",
    reason: "A paid, proprietary database; reuse is not permitted.",
  },
  {
    name: "Wikipedia text and tables",
    url: "https://en.wikipedia.org/",
    reason: "Share-alike licence (CC BY-SA); not used so the pack does not take on that condition.",
  },
  {
    name: "Wikidata",
    url: "https://www.wikidata.org/",
    reason:
      "CC0 and would be permitted, but not needed: country and capped status come from Cricsheet's international matches.",
  },
];

/** The notes recorded in the pack's manifest, in plain words. */
export const PACK_NOTES: readonly string[] = [
  "Contains data from Cricsheet (https://cricsheet.org), made available under the Open Data Commons Attribution License v1.0.",
  "Roles, capped status, countries, ratings and Base Price tiers are worked out by this project's build script from those matches; Cricsheet does not publish them, and they are not official ratings.",
  "Capped means the player appears in a men's Test, ODI or T20I match in Cricsheet's data. A player with no international is treated as an Uncapped Indian, which would be wrong for a rare overseas player who never played an international.",
  `Only the newest ${RECENT_SEASONS} IPL seasons in the data count. A Wicketkeeper is a player credited with at least ${MIN_STUMPINGS} stumpings in them, because Cricsheet has no wicketkeeper flag.`,
  "Names are real people's names, used as text only. The pack holds no logos, photos or likenesses of anyone.",
  "Nothing is fetched at runtime. Rebuild the pack offline with the data-pack build script; the same input files always give the same pack.",
  "Before any public launch, have an Indian IP lawyer review this pack (real names, Franchise names and the not-affiliated notice), as ADR 0001 advises.",
];
