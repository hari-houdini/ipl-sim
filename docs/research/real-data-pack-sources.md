# Real data pack sources (ipl-sim)

Research date: 2026-12-17. All pages and headers were read on that day. Only primary sources were used (cricsheet.org, opendatacommons.org, wikidata.org). I did not download any zip; sizes come from HEAD `Content-Length`. Where I could not confirm something it says "unconfirmed". This is not legal advice.

## Summary

- Cricsheet data is under the Open Data Commons Attribution License (ODC-By 1.0): reuse, modification and commercial use are allowed if you attribute and keep the licence notice.
- Cricsheet match JSON has no role, keeper, nationality or capped field. All four must be derived or sourced elsewhere.
- Capped status and country can be derived from the men's international downloads; Role and rating are heuristics from ball-by-ball stats.
- Wikidata (CC0) is the only extra source I could confirm. Others are excluded.

## 1. Cricsheet licence

- Cricsheet says most data is under ODC-By and the XML match data under CC BY 4.0. Source: https://cricsheet.org/licensing/
- The register (people and venues) is stated as ODC-By on https://cricsheet.org/register/ ("available under the Open Data Commons Attribution License"). The licensing page itself does not mention the register (unconfirmed there); the register page is the authority.
- Full licence text: https://opendatacommons.org/licenses/by/1-0/
- Key sentence (section 3.1): "These rights explicitly include commercial use, and do not exclude any field of endeavour." https://opendatacommons.org/licenses/by/1-0/
- Attribution, as the licence words it (section 4.2): if you publicly convey the database or a derivative database you must (a) do so only under this licence, (b) include a copy of the licence or its URI, (c) keep intact copyright and licence notices, (d) if a file cannot hold notices, put them where users would look. https://opendatacommons.org/licenses/by/1-0/
- Section 4.3: publicly using a "Produced Work" needs a notice with the work; merely creating and using one does not need the 4.2 notice. https://opendatacommons.org/licenses/by/1-0/
- Cricsheet summary: "You must attribute any public use of the dataset". https://cricsheet.org/licensing/
- Cricsheet does not give a required credit wording; I found none. Unconfirmed: whether a specific wording is expected.
- Fit for a free, public, unofficial fan game: yes on the licence text, commercial or not. Practical duties: a visible credit ("Match data from Cricsheet.org, ODC-By 1.0", with both URLs), ship the licence URI with the data pack, record "changes made" (derived ratings are a derivative database). The licence disclaims warranty (section 7.1).
- Cricsheet footer says "Site (c) 2009-2026 Cricsheet. All rights reserved." The site text, design and branding are not the data; do not copy site content or logos. https://cricsheet.org/licensing/
- ODC-By covers the database. It does not grant trademark or publicity rights, and does not cover names as such (see section 6).

## 2. Downloads (all from https://cricsheet.org/downloads/ unless noted)

| File | URL | Size (HEAD, 2026-12-17) | Notes |
|---|---|---|---|
| IPL ball-by-ball JSON | https://cricsheet.org/downloads/ipl_json.zip | 5,214,168 B (about 5.0 MB) | 1,243 matches, men's only per the page |
| IPL men's JSON | https://cricsheet.org/downloads/ipl_male_json.zip | 5,214,173 B | same set |
| IPL YAML | https://cricsheet.org/downloads/ipl.zip | 4,636,910 B | |
| IPL CSV (ball-by-ball "csv2") | https://cricsheet.org/downloads/ipl_csv2.zip | 6,856,404 B | file exists (HEAD 200); the downloads page text did not show its link in my fetch, so format details unconfirmed |
| Test matches JSON | https://cricsheet.org/downloads/tests_json.zip | 17,567,151 B | 907 men's |
| ODI JSON | https://cricsheet.org/downloads/odis_json.zip | 22,165,440 B | 2,651 men's |
| T20I JSON | https://cricsheet.org/downloads/t20s_json.zip | 23,698,268 B | 3,685 men's |
| Non-official T20I JSON | https://cricsheet.org/downloads/it20s_json.zip | 1,263,915 B | 240 men's |
| Everything (JSON) | https://cricsheet.org/downloads/all_json.zip | 151,079,356 B | 23,621 matches; avoid |
| People register | https://cricsheet.org/register/people.csv | 1,208,905 B | |
| Alternate names | https://cricsheet.org/register/names.csv | 162,630 B | |

- There is no single "all internationals" file; combine tests, odis, t20s (and optionally it20s). Gender variants use `_male_json.zip` / `_female_json.zip`. Some matches are withheld (counts on the downloads page).
- `people.csv` columns (read from the first bytes): `identifier`, `name`, `unique_name`, then `key_*` columns for other sites, including `key_bcci`, `key_cricbuzz`, `key_cricinfo`, `key_cricketarchive`. https://cricsheet.org/register/
- `names.csv`: `identifier`, `name`, one row per variant name. https://cricsheet.org/register/

## 3. Match JSON fields (format v1.3.0, https://cricsheet.org/format/json/)

- Players: names only in `info.players` (team to list of names, including substitutes). The 8-character registry id is in `info.registry.people` (name to id). Ball events refer to players by name, so map name to id per match.
- Teams: `info.teams`. Also `team_type` (international or club), `gender`, `match_type`, `season`, `event`, `dates`, `toss`, `outcome`, `player_of_match`.
- Venue: `info.venue`, `info.city`, `registry.venues` for venue ids.
- Per ball: `batter`, `non_striker`, `bowler`; `runs` (`batter`, `extras`, `total`, optional `non_boundary`); `extras` (byes, legbyes, noballs, penalty, wides); `wickets` (`kind`, `player_out`, optional `fielders` as objects with `name`); optional `review`, `replacements`.
- Absent: no role, no wicketkeeper flag, no nationality, no capped field. The doc says keepers can only be inferred from `fielders` in stumpings. I did not open a sample match file, so extra keys such as a fielder `substitute` flag are unconfirmed.

## 4. Deriving fields from Cricsheet alone

- **Capped:** a player is capped if their registry id appears in any men's match in tests, odis or t20s with `team_type: international` (id from `registry.people`, so name clashes do not matter). Limits: only matches Cricsheet has (some are withheld; very old and some associate matches are missing); `it20s` should not count as capped; "capped" for an IPL game could also mean "capped by India only". Squad members who never played are missed.
- **Country:** the international `teams` entry for the match where they appear (most frequent team, most recent wins ties). Limits: players who changed country get the latest; uncapped players have no international team, so country is unknown. Fallback: Wikidata (section 5) or a manual override table in the pack.
- **Role:** compute from IPL and international ball data. Rough rules: a keeper is anyone named as the fielder in stumpings, or in many catches where they are not a regular bowler (weak signal; catches do not say "keeper"). Bowler: bowled many balls and batted little. Batter: bats high, rarely bowls. All-rounder: both above thresholds. Limits: keepers who rarely stump are missed; part-time bowlers misclassify; thresholds are my suggestion, not from Cricsheet.
- **Rating:** from career batting average, strike rate, balls faced, bowling average, economy, strike rate, with shrinkage toward a league mean for small samples. Limits: Cricsheet has no fielding quality, form, pitch or opposition strength fields; a rating is a design choice that must be recorded as "derived by this project" in the pack's change notice.
- All of the above only needs the downloads in section 2; the IPL zip is about 5 MB, the three international zips about 63 MB together.

## 5. Other sources

| Source | Licence | Use | URL |
|---|---|---|---|
| Wikidata | CC0: structured data "released into the public domain under Creative Commons Zero" | Nationality (citizenship), birth date, playing role if present. Join through the `key_cricinfo` column in people.csv. Property id for the Cricinfo player id is unconfirmed here. Coverage of players is unconfirmed | https://www.wikidata.org/wiki/Wikidata:Licensing |

Excluded (licence not confirmed as allowing reuse; I did not fetch their terms, so the reason is "not confirmed"):

- ESPNcricinfo / Statsguru stats and profiles, Cricbuzz, CricketArchive, BCCI/IPL official sites: no open licence found, and Cricsheet only stores their ids as join keys, not as licensed data.
- Third-party Kaggle or GitHub IPL datasets: licences vary per upload and most derive from Cricsheet; use Cricsheet directly.
- Wikipedia article text: CC BY-SA (share-alike) and not checked here; excluded to keep the pack simple.

## 6. Real names as text

- The licences above cover the database. They do not say anything about names as personality rights or franchise trademarks; Cricsheet's own licensing page says "other rights such as publicity, privacy, or moral rights may limit how you use the material" (this sentence is in its CC BY section, but it is the only mention). https://cricsheet.org/licensing/
- Beyond ADR 0001 (text only, separable pack, not-affiliated notice, takedown contact), new points: (1) attribution is a licence duty, not optional; (2) derived ratings are changes to the data and should be labelled as such; (3) franchise names such as team names are trademarks outside the data licence; (4) registry ids and `key_*` ids are identifiers from other sites and should not be published as a copy of their databases. Recommend an Indian IP lawyer review before launch, as ADR 0001 already says.

## Recommendation

- Build the pack from Cricsheet only: `ipl_json.zip`, `tests_json.zip`, `odis_json.zip`, `t20s_json.zip`, `people.csv`. Skip `all_json.zip`.
- Derive capped and country from the men's international files by registry id; derive Role and rating with documented thresholds; keep an override file for corrections.
- Add Wikidata (CC0) only as an optional nationality fallback, after confirming its Cricinfo id property and coverage.
- Ship a `SOURCES` entry in the pack and a visible credit: Cricsheet.org, ODC-By 1.0 URI, "ratings, roles and capped flags derived by this project".
- Get the Indian IP lawyer review before public launch.
