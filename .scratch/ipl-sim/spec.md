---
status: ready-for-agent
tracker: local
---

# IPL Sim: a multiplayer IPL auction and season game

## Problem Statement

A group of friends who follow the IPL have no easy way to run their own franchise together. They want to compete in a real auction against each other, pick a team, and watch a whole season play out to a champion, without creating accounts, paying, or installing anything. Existing tools are either solo, account-gated, monetised fantasy products, or spreadsheets. The game also has to work on a phone, be readable in the dark, be usable with a keyboard and a screen reader, and cost nothing to host and maintain.

## Solution

A free, open-source, public browser game. An Admin creates a Lobby and shares a six-character code. Up to ten Participants join with a display name. Each claims and Locks a Franchise, then everyone bids against each other at a timed Auction for real-named Cricketers to build a Squad of fifteen. Each Participant then Locks a Playing XI with an Impact Player. The Admin advances the Lobby through the League Phase, optionally the Eliminators, and finally the Awards. Franchises nobody claims, and Franchises whose Participant leaves, are run by Bots, so there are always ten teams.

Every Phase is a race against time through Deadlines, but only the Admin can move the Lobby from one Phase to the next. The server owns all state, runs the simulation, and shows every Participant exactly the same results at the same moment. Cricketers appear by real name as text only: no logos, photos or crests, and Franchises are identified by their codes (MI, CSK and so on).

## User Stories

### Lobby and identity
1. As a host, I want to create a Lobby and receive a short code, so that I can invite friends quickly.
2. As a friend, I want to join a Lobby with a code and a display name, so that I can play without creating an account.
3. As a Participant, I want to rejoin after a page refresh or a brief connection drop as the same Participant, so that a flaky phone connection does not cost me my team.
4. As a Participant, I want to see who is in the Lobby and who is the Admin while we wait, so that I know when the game can start.
5. As an Admin, I want to start the game only when I am ready, so that nobody is rushed or surprised.
6. As an Admin, I want to remove a Participant before the Auction starts, so that I can deal with someone who should not be there.
7. As an Admin, I want to choose Standard or Relaxed timing when I create the Lobby, so that players who need more time can take part on equal terms.
8. As a Participant, I want to see which timing setting the Lobby uses, so that I know how long I have.
9. As a Participant, I want to be refused when I join with a wrong, full or already-started Lobby code, so that I understand why I cannot get in and what to do.
10. As a site operator, I want Lobby creation and joining rate-limited and the number of active Lobbies capped, so that the free service is not abused.
11. As a Participant, I want inappropriate display names rejected, so that the game stays pleasant in public.
12. As a Participant, I want to send only preset emoji reactions, so that I can react without moderation burdens or free-text abuse.

### Presence
13. As a Participant, I want a short grace period after I disconnect before anything changes, so that a refresh or a dead zone is harmless.
14. As a Participant who left for good, I want a Bot to take over my Franchise, so that the others can continue.
15. As a Participant, I want to know that leaving is permanent and I cannot rejoin once a Bot has taken over, so that I leave only on purpose.
16. As a Participant, I want the Admin role to pass to another human if the Admin leaves, so that the game does not freeze.
17. As a Participant, I want the Lobby to end with a clear message if no humans remain, so that nobody waits for a dead game.
18. As a Participant, I want a clear "this lobby has ended" message if the Lobby was removed, so that I understand what happened.

### Franchise selection
19. As a Participant, I want to pick and Lock a Franchise, so that I have a team to run.
20. As a Participant, I want to see live which Franchises are already taken, so that I do not waste time on a taken one.
21. As a Participant, I want the first to Lock a Franchise to win it, so that the rule is simple and fair.
22. As a Participant, I want to Unlock and choose a different free Franchise before the Deadline, so that I can change my mind.
23. As a Participant who missed the Deadline, I want to be given a random free Franchise, so that I am not left out.
24. As an Admin, I want to advance only once every human has Locked, or the Deadline has passed, so that nobody is skipped.
25. As a Participant, I want Bots to claim the remaining Franchises only after the humans have Locked, so that I am never denied my choice by a Bot.

### Auction
26. As a Participant, I want an empty Squad and the same Purse as everyone else, so that the Auction is fair.
27. As a Participant, I want Cricketers auctioned in Auction Sets, Marquee then Capped then Uncapped, so that the stars come first.
28. As a Participant, I want at least thirty Marquee Cricketers, so that every Franchise in a full Lobby can win at least three.
29. As a Participant, I want the order within each Set to differ per Lobby, so that every Auction feels fresh.
30. As a Participant, I want a three-second preview before each Lot starts, so that I can get ready to bid.
31. As a Participant, I want to see the upcoming Lots in a read-only queue, so that I can plan.
32. As a Participant, I want each Lot to have a countdown that resets when a bid lands, so that bidding is a real race.
33. As a Participant, I want bids ordered by when the server received them, so that ties are decided fairly.
34. As a Participant, I want the last valid bidder to win the Lot, so that the rule is obvious.
35. As a Participant, I want bid increments that grow with the price, so that big bids move quickly.
36. As a Participant, I want each Cricketer to start at a predetermined Base Price, so that bidding has a fixed floor.
37. As a Participant, I want to see for each Cricketer only their Role, capped status, country, Base Price and one overall rating, so that I decide on visible facts and the finer attributes stay hidden.
38. As a Participant, I want to be unable to bid on a Role I have already filled to its maximum, so that I never break the Squad rules.
39. As a Participant, I want bids refused if they would leave me too little Purse to complete the minimums, so that I never end up unable to finish a Squad.
40. As a Participant, I want the Squad minimums (three Batters, two Wicketkeepers, two All-rounders, four Bowlers, at least four Uncapped Indians, four to six Overseas) enforced, so that every Squad is playable.
41. As a Participant, I want to see my remaining Purse, Squad count and remaining requirements at all times, so that I can plan.
42. As a Participant, I want unsold Cricketers offered again in a quick final round, so that I can fill gaps.
43. As a Participant, I want any shortfall auto-filled when the Auction ends, so that I always have fifteen.
44. As a Participant, I want Bots to bid using only what Participants can see, plus some randomness, so that they cannot cheat.
45. As a Participant, I want each bid and sale announced to assistive technology, so that I can play with a screen reader.
46. As a Participant, I want a waiting screen after the Auction until the Admin advances, so that I know what comes next.

### Playing XI
47. As a Participant, I want to choose eleven Cricketers from my Squad, so that I field my best team.
48. As a Participant, I want an Impact Player chosen from my four on the bench, so that I have a tactical substitute.
49. As a Participant, I want the XI and Impact Player limited to four Overseas Cricketers between them and required to include at least five bowling options, so that the team is legal and balanced.
50. As a Participant, I want the Impact Player to respect the overseas limit when it swaps in, so that the rule cannot be dodged.
51. As a Participant, I want to set the batting order, so that I can shape my innings.
52. As a Participant, I want to Lock my XI and Unlock it before the Deadline, so that I can fine-tune it.
53. As a Participant who missed the Deadline, I want an XI auto-picked, so that I can still play.
54. As a Participant, I want a waiting screen after the Playing XI Phase until the Admin advances.

### League Phase
55. As a Participant, I want a fourteen-match schedule per Franchise generated for my Lobby, so that every Lobby has different fixtures.
56. As a Participant, I want home and away venues balanced, so that no team is unfairly favoured.
57. As a Participant, I want a one-line hint about the pitch before a match, so that I feel the conditions without seeing numbers.
58. As a Participant, I want each league match revealed as a result card every two to three seconds, so that the season passes quickly.
59. As a Participant, I want each result card to show who won the toss, the score and wickets of each innings, who won and by how much, and the Man of the Match, so that I get the whole story.
60. As a Participant, I want a live League table with points, Net Run Rate and form, so that I can follow the race.
61. As a Participant, I want to open a full scorecard for any finished match, so that I can look at the detail.
62. As a Participant, I want to vote to skip to the final League table, so that we can move on if bored.
63. As a Participant, I want the skip to need a majority of the humans present, so that one person cannot rush everyone.
64. As a Participant, I want everyone to see the same results at the same moment, so that we can react together.
65. As a Participant, I want to reconnect mid-season and catch up on what I missed, so that a drop does not spoil the game.
66. As a Participant, I want a waiting screen after the League Phase until the Admin advances.
67. As a Participant, I want a clear screen when none of us qualified for the Eliminators, so that I understand why the game jumps ahead.

### Eliminators
68. As a Participant, I want the top four Franchises to play Qualifier 1, the Eliminator, Qualifier 2 and the Final, so that it feels like the IPL.
69. As a Participant, I want each Eliminators match to play out in about twenty seconds of condensed events (milestones, wickets, over summaries and the result), so that it is exciting but quick.
70. As a Participant, I want to skip a match that involves my Franchise, so that I can get to the result.
71. As a Participant, I want a match with two human Franchises skipped only if both agree, so that nobody's drama is cut short.
72. As a Participant, I want to skip only one match at a time, so that I stay in control of the tension.
73. As a Participant, I want the live simulation to end as soon as no human Franchise remains, so that I am not made to watch bots.
74. As a Participant, I want the rest of the bracket resolved silently so the champion is still decided.
75. As a Participant, I want ties settled by a super over and no rain effects, so that results are always decisive.
76. As a Participant, I want a waiting screen until the Admin advances to the Awards.

### Awards and after
77. As a Participant, I want to see the champion, Orange Cap, Purple Cap, Most Valuable Cricketer, Emerging Cricketer and Best Buy, so that the season has a story.
78. As a Participant, I want a Lobby award for the best-managed Squad for its Purse, so that skill at the Auction is recognised.
79. As a Participant, I want the awards scored by a published formula that weights runs, wickets, catches and match-winning contributions by significance, so that results feel earned.
80. As a Participant, I want to save the results as an image, so that I can share them.
81. As a Participant, I want the Lobby to stay readable for thirty minutes after the Awards, so that I can browse scorecards.
82. As a Participant, I want every Participant to see identical Awards, so that nobody disputes the outcome.

### Experience, access and trust
83. As a phone user, I want a mobile-first layout that widens into side-by-side panels on a desktop, so that it works wherever I play.
84. As a Participant, I want a dark-only interface, so that it is comfortable in the evening.
85. As a keyboard user, I want every action reachable and visibly focused, so that I do not need a mouse.
86. As a screen reader user, I want live updates announced politely, so that I can keep up without being flooded. (A button to pause announcements was removed on 2026-12-22.)
87. As a Participant who is motion sensitive, I want animations replaced by static state changes when I ask for reduced motion, so that I am not made uncomfortable.
88. As a Participant, I want rich, smooth CSS animation when motion is allowed, so that the game feels alive without being heavy.
89. As a Participant on an older or mid-range phone, I want pages to load fast and stay light, so that the game works on my device.
90. As a Participant, I want Franchises shown by their codes such as MI, so that identity is clear without logos.
91. As a Participant, I want a visible notice that the game is an unofficial fan project, so that nobody thinks it is endorsed.
92. As a rights holder, I want a takedown contact and the ability to swap real names for another data pack, so that I can raise concerns.
93. As a Participant, I want hidden ratings never sent to my browser, so that nobody can read or tamper with them.
94. As a Participant, I want the server alone to decide bids, results and timers, so that nobody can cheat.
95. As a contributor, I want the game open source with the data licences recorded, so that I can trust and extend it.

## Implementation Decisions

**Architecture (ADR 0002, 0004, 0005).** The server is the only source of truth. The browser app is Astro with React islands, rendered on Cloudflare Workers. It talks to a separate game service holding one stateful room per Lobby, reached only through an internal binding with no public address. The web layer turns server state into view models and streams events to the browser. The stack is accepted before its spikes have run, so the spikes are the first piece of work and can send the project to the recorded fallback.

**Protocol.** The browser and the game core communicate only through versioned view-model snapshots followed by numbered deltas, plus commands from the Participant (join, Lock, Unlock, bid, set XI, vote to skip, advance, leave). A reconnecting client sends its last sequence number and receives what it missed. View models are per-viewer and contain only what that Participant may see. The same message schemas are shared by the server, the mock adapter and the tests.

**Tooling conventions.** The package manager is pnpm. Linting and formatting use Biome v2. Zod v4 is used for anything that can run server-side only, including validating incoming commands and building per-viewer view models from server data. Zod is never shipped to the browser: client code uses types inferred from the schemas through type-only imports.

**Game core.** A Lobby is a state machine over Phases: waiting, Franchise selection, Auction, Playing XI, League Phase, Eliminators (skipped to a silent resolution when no human qualifies), Awards. Only the Admin command advances a Phase. Deadlines fill in defaults and never advance a Phase. Waiting screens exist after the Auction, Playing XI, League Phase and Eliminators. A single tournament clock, owned by the server, schedules every timed event so all Participants see the same moment.

**Session and abuse (ADR 0003).** Identity is an opaque random session ID in a `__Host-` cookie that is HttpOnly, Secure and SameSite Lax, mapped to a Participant on the server. Streaming connections check the request origin. Lobby codes are six characters. Creation and joining are rate-limited, active Lobbies are capped, display names are profanity-filtered, and the Admin can remove a Participant, who is replaced by a Bot, before the Auction starts. Reactions are a fixed set of emoji and are rate-limited. Bots can never be Admin.

**Lobby rules.**
- Two to ten human Participants; Bots fill the remaining Franchises so there are always ten. Joining closes when the Admin starts Franchise selection; there are no spectators. A reconnect within the grace period restores the same Participant. After that, or on Leave, a Bot takes over and the person cannot rejoin. If the Admin goes, the role passes to another human; if no human is connected for five minutes the Lobby ends. After the Awards the Lobby stays read-only for thirty minutes and is then deleted. Lobbies also expire after twenty-four hours of inactivity. Nothing is stored after deletion.
- Timing is Standard or Relaxed (Deadlines doubled), chosen by the Admin at creation. Auction Lot countdowns are the same in both settings. Proposed defaults: Franchise selection 90 seconds, Playing XI 3 minutes, reconnect grace period 60 seconds.

**Franchise selection.** First to Lock wins and each Franchise belongs to one Participant. Participants can Unlock and re-pick any free Franchise until the Deadline. Missing the Deadline assigns a random free Franchise. Bots claim the remainder only after humans have Locked. The Admin can advance early only when every human has Locked.

**Auction.**
- Empty Squads, no retentions and no Right-to-Match. Squad of exactly fifteen. Purse and price ladder: a ₹100 crore Purse, Base Prices tiered from ₹20 lakh to ₹2 crore by rating, and increments of ₹5 lakh up to ₹1 crore, ₹10 lakh up to ₹2 crore and ₹25 lakh above that. The final numbers are to be reviewed against current IPL rules before launch.
- Squad composition: minimums of three Batters, two Wicketkeepers, two All-rounders and four Bowlers, with four flexible slots, so maximums are Batters 7, Wicketkeepers 6, All-rounders 6 and Bowlers 8. At least four Uncapped Indians and four to six Overseas Cricketers. A Participant at a Role maximum cannot bid on that Role. A bid is rejected if afterwards the remaining Purse cannot cover the Base Prices of the Cricketers still needed to reach the minimums.
- Auction Sets in order: Marquee (the thirty highest-rated Cricketers, any Role), Capped, then Uncapped. Order within a Set is shuffled by the Lobby seed. Each Lot has a three-second preview, then a fifteen-second countdown that resets to eight seconds on every bid. The server orders bids by arrival time and the last valid bid wins. Unsold Cricketers return in one accelerated round. The Auction ends when every Squad is full or the pool is exhausted; any shortfall is auto-filled.
- The pool needs about 220 or more real Cricketers so ten Squads of fifteen can be built with the Role spread.
- Bots see only the visible facts, add randomness, bid up to a rating-based value cap, and respect every Squad and reserve rule.

**Playing XI.** Eleven from the Squad, Impact Player from the four on the bench. At most four Overseas Cricketers among the XI and the Impact Player together, and at least five bowling options. The Participant names a captain (Award points twice) and a vice captain (one and a half times). The Participant sets the batting order. Bowling plans are automatic. The simulator decides when the Impact Player is used, by simple situation rules, and the overseas limit holds after the swap. Bots pick by rating within the same limits.

**Data pack (ADR 0001).** Real franchise and Cricketer names as text only, with no logos, photos or generated crests. Ratings, Roles, capped status, countries and Base Price tiers are built offline from open-licensed historical data into a committed pack with a manifest recording each source and licence. There is no scraping at runtime. The game engine uses neutral IDs, so the pack can be swapped for a fictional one. The product carries an unofficial-fan-project notice and a takedown contact.

**Match engine.** A pure function of the two Playing XIs, hidden ratings, venue and pitch tendency, toss, and a seed. It produces a complete ball-by-ball log, and results, condensed events, scorecards and Award statistics are all derived from that log. Each Match seed is derived from a secret per-Lobby seed that never leaves the server. Match noise covers form, pitch and toss. Ratings influence the outcome; the finer attributes stay hidden from Participants. Ties go to a super over, and there is no rain or DLS.

**League Phase.** Fourteen matches per Franchise, seventy in total, with fixtures generated from the Lobby seed and balanced home and away. Venue is the home Franchise's ground name; each venue has a hidden pitch tendency (pace, spin or flat) shown only as a one-line hint. Points are 2 for a win and 1 each for no result, with Net Run Rate as tie-break. Whole matches are simulated and revealed as result cards (toss, scores, winner and margin, Man of the Match) every two to three seconds. A skip needs a majority of the humans currently present, and jumps to the final table.

**Eliminators.** The four-match IPL playoff shape. Each match streams roughly twelve to twenty condensed events over about twenty seconds. A match is skipped by every human Participant in it, and a lone human decides alone. Only one match can be skipped at a time. When no human Franchise remains alive the live simulation stops and the rest of the bracket is resolved silently. If no human qualifies the bracket is resolved silently and a "nobody qualified" screen is shown with a short summary.

**Awards.** Champion; Orange Cap (most runs); Purple Cap (most wickets); Most Valuable Cricketer; Emerging Cricketer (best Uncapped); Best Buy (value above price paid); a Lobby award for the Squad with the best value for its Purse. Most Valuable Cricketer and Best Buy use one weighted points formula (runs, wickets, catches, match-winning contributions, each weighted by significance) defined in one place. Ties split by strike rate and economy. A client-side "save results as image" is offered.

**UI and delivery.** Dark mode only. Mobile-first with a wider side-by-side match centre on desktop. WCAG 2.2 AA, full keyboard use, screen-reader-friendly live regions with a pause toggle, and reduced-motion handling. Rich vanilla CSS animation is encouraged (CSS only: no WebGL, no three.js and no animation library). Fonts are Barlow Condensed (names and codes), Barlow (controls and live numbers) and Lora (headings and reading text), self-hosted through Astro's Fonts API. Visual direction is a "stadium at night" look, built as the "Turf" design: glass panels over drifting mowing stripes, with one accent per Franchise in our own palette, and Franchise codes instead of logos. Browser support follows "greater than 0.2%, not dead", set once in package.json and used for the CSS build targets. Modern Web Guidance is run through `dlx` and is exempt from the pin and release-age rules. Targets on a mid-range Android phone over 4G: LCP under 2.5 seconds, INP under 200 ms, CLS under 0.1, and initial JavaScript under 150 KB gzipped. Core features use widely available browser features; newer ones (view transitions, anchor positioning, scroll-driven animation) are enhancements with a working fallback.

**Release plan.** v1: Home (create and join) and Lobby. v1.1: Franchise selection, Auction, Auction ended, Squad view, Playing XI, Playing XI ended. v1.2: League simulation, League table, Scorecard, League ended (including nobody-qualified). v1.3: Eliminators, Bracket, Eliminators ended. v1.4: Awards. The UI for every release is built first against the scripted mock adapter; the real server comes later behind the same protocol.

## Testing Decisions

**What a good test looks like.** It drives the system through its public protocol or its pure engine function and asserts what a Participant or the next layer would observe: visible state, accepted or rejected commands, ordering and timing. It never asserts private state, internal module structure or CSS classes. UI tests use accessible roles and names. Tests use a fake clock and fixed seeds so they are deterministic.

**Seam 1: the Lobby protocol.** This is the single highest seam. Everything user-visible lives on or behind it: the Phase machine, Franchise selection, Auction rules and timers, Bots, presence and Admin handover, fixtures, skip votes, Awards and per-viewer redaction.
- The scripted mock adapter implements the same protocol and replays golden Lobby scenarios (for example an Auction with a bid war and a reserve-rule rejection, a Participant leaving mid-League and being replaced by a Bot, nobody qualifying for the Eliminators, a human eliminated in the Qualifier). The UI is tested against it with component and browser tests plus accessibility checks.
- Contract tests assert the same behaviours against the mock adapter now and the real game core later, so one suite certifies both.
- Redaction tests assert that no snapshot or delta ever contains a hidden rating or the Lobby seed.

**Seam 2: the match engine.** A pure function from inputs and a seed to a ball-by-ball log.
- Determinism tests: the same inputs and seed give the same log.
- Rule tests: legal outcomes (ten wickets, six balls an over, super over on a tie), Impact Player swap respecting the overseas limit, and consistency of derived scorecards and Award statistics with the log.
- Statistical tests over many seeds: stronger XIs win more often, and scores stay within a believable range.

**The data pack** is checked by schema and manifest validation only: counts, Role spread, thirty Marquee Cricketers, capped and Overseas ratios, and a licence entry for every source. It is not a seam.

**Spikes** are pass or fail experiments, not unit tests: free-plan render CPU, the streaming path with resume after eviction, timers with hibernation, the Cloudflare adapter with the session cookie and CSP, the JavaScript budget, and a quota burn test.

**Prior art.** None; the repository is new. The first slice sets the conventions.

## Out of Scope

- Accounts, sign-in, saved history, persistence beyond a Lobby's life, and leaderboards across Lobbies.
- Real logos, photos, crests or any likeness; any monetisation, prizes, donations or ads.
- Free-text chat or moderation tools.
- Retentions, Right-to-Match, mid-season trades, injuries, rain or DLS, and in-match tactical decisions by Participants.
- Spectators and joining after the game has started.
- A light theme.
- WebGL, three.js, or shader effects.
- The production backend implementation; this spec covers the protocol it must satisfy, the UI, and the game core's behaviour, with the real server arriving after the mock-driven UI.

## Further Notes

- Terms follow `CONTEXT.md`: Lobby, Admin, Participant, Cricketer, Franchise, Lock, Phase, Auction, Auction Set, Marquee, Lot, Squad, Role, Capped and Uncapped, Overseas, Base Price, Purse, Playing XI, Impact Player, League Phase, Eliminators, Match, Skip, Bot, Deadline, Awards, Franchise code.
- Decisions recorded in `docs/adr/` (0001 to 0005) and the evidence in `docs/research/stack-and-hosting.md` apply to this spec.
- Proposed defaults not explicitly confirmed by the product owner: the ₹100 crore Purse and the price ladder, the sixty-second reconnect grace period, the Deadline lengths, the matchday grouping, and the Award points weights. They should be confirmed or tuned during the Auction and engine slices.
- The legal screen scored real names as text YELLOW and logos or photos RED. Review by an Indian IP lawyer before a public launch with real names is recommended.
- Stack spikes could send the project to the recorded fallback (Astro on Node with in-memory Lobbies) or to SvelteKit; nothing else in this spec depends on that choice.
- Decided after ticketing: the game core (Phase machine, Auction rules, Bots, fixtures and orchestration, skip logic) and its Cloudflare hosting get their own tickets, but only after a second spec that is written once the UI tickets and the match engine exist. The contract tests from the protocol ticket will be run against it then.
