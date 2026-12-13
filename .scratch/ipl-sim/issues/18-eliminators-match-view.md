# 18: Eliminators match view

**What to build:** The Eliminators match screen: about twenty seconds of condensed events (milestones, wickets, over summaries and the result), a per-match skip that needs every human Participant in that match to agree (a lone human decides alone), skipping one match at a time, and the live sim stopping as soon as no human Franchise remains alive.

**Blocked by:**
- 06: Match engine
- 15: League simulation

**Status:** ready-for-agent

**Parent:** the spec in the same folder.

- [ ] Condensed events play in sync for everyone over about twenty seconds
- [ ] A match with two human Franchises is skipped only when both agree; a lone human can skip alone
- [ ] Skipping collapses only the current match to its result for everyone
- [ ] When the last human Franchise is knocked out the live sim ends and the rest of the bracket is resolved silently
