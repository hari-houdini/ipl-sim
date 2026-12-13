# 07: Derived results, scorecards and Award statistics

**What to build:** From a ball-by-ball log, derive everything the game shows: the result card (toss, scores and wickets per innings, winner and margin, Man of the Match), the full scorecard, the condensed event list for Eliminators matches, and the statistics for every Award with the weighted points formula defined in one place.

**Blocked by:**
- 06: Match engine

**Status:** ready-for-agent

**Parent:** the spec in the same folder.

- [ ] Results, scorecards and statistics are consistent with the underlying log for every tested seed
- [ ] The condensed event list has about twelve to twenty events covering milestones, wickets, over summaries and the result
- [ ] Orange Cap, Purple Cap, Most Valuable Cricketer, Emerging Cricketer, Best Buy and the Lobby Squad-value award are computed with documented weights and tie-breaks
- [ ] The weights live in one place and a change to them changes the outputs in tests
