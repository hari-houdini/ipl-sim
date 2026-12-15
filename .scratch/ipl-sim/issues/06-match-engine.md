# 06: Match engine

**What to build:** A pure function from two Playing XIs, hidden ratings, venue and pitch tendency, toss and a seed to a complete ball-by-ball log, including Impact Player use and a super over when scores tie. This is the second test seam.

**Blocked by:**
- 03: Data pack schema, validator and dev fixture pack

**Status:** done: `simulateMatch` in `src/server/match/`. Calibrated numbers are in the commit message; derived results, scorecards and Award statistics are ticket 07.

**Parent:** the spec in the same folder.

- [x] The same inputs and seed always produce the same log
- [x] Logs obey the rules: six legal balls an over, ten wickets maximum, correct innings and super-over handling
- [x] An Impact Player swap never breaks the four-Overseas limit
- [x] Over many seeds, stronger XIs win more often and scores stay within a believable range
- [x] Match noise for form, pitch and toss is present and seeded
