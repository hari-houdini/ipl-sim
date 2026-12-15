---
status: accepted
---

# Match engine rules the spec leaves open

The spec asks for a seeded, rule-abiding match engine but leaves some rules open. These are the choices the engine makes. Each is a named constant in `src/server/match/match.const.ts`, so changing one is a one-line edit.

- **Super over tie-break.** A tie goes to a super over, and a tied super over repeats. After five level super overs the engine stops and a seeded coin picks the winner, flagged by `decidedByCoin`. Reason: a Match must always end, and five level rounds is rare enough that a coin is acceptable.
- **Impact Player window.** The swap may happen from the start of the eleventh over (`IMPACT_FROM_OVER`, counting from 0) and only if the Impact Player beats the player replaced by at least five points of batting plus bowling (`IMPACT_MARGIN`). It never breaks the four-Overseas limit or the five-bowling-options rule, and a Wicketkeeper is never taken off. These are the "simple situation rules"; they look at ratings and the over, not the score.
- **Bowling option.** A Cricketer with a bowling rating of 40 or more counts as a bowling option (`BOWLING_OPTION_MIN`).
- **Pitch tendency.** Pace and spin pitches both lower batting scores by the same amount. They differ only in how often the toss winner chooses to field. Players have no pace or spin attribute yet; revisit when they do.
- **Home edge.** The home side gets a very small edge (`HOME_EDGE`), so equal sides win about half each.
- **Super over bowler and batters.** The best bowler bowls every super over; the first three of the XI bat.

These are all tunable without changing the engine's shape. Calibration against many seeds is in the commit message of ticket 06.
