# 15: League simulation

**What to build:** The League Phase screen: seventy matches revealed as result cards every two to three seconds on one shared tournament clock, each card showing the toss, scores and wickets per innings, the winner and margin and the Man of the Match, plus a live League table with points, Net Run Rate and form. Every Participant sees the same card at the same moment.

**Blocked by:**
- 07: Derived results, scorecards and Award statistics
- 09: Admin advance and waiting-screen pattern

**Status:** done

**Parent:** the spec in the same folder.

- [x] Result cards appear on the server-style tournament clock, in sync across two clients in tests
- [x] Each card shows every required field
- [x] The League table updates after each card with points and Net Run Rate
- [x] A Participant's own Franchise matches are highlighted
- [x] The view is usable with keyboard and screen reader and respects reduced motion
