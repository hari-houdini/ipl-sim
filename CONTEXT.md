# IPL Sim

A multiplayer browser game in which friends each run an IPL franchise: they buy cricketers at an auction, pick a playing XI, and watch a simulated season play out to a champion and awards. The Admin of a Lobby controls when the game moves from one Phase to the next.

## Language

**Lobby**:
A single game room that a group of Participants join, from creation through to Awards.
_Avoid_: Room, game, session, match (a Match is a cricket match)

**Admin**:
The one Participant who created the Lobby and alone can move it to the next Phase.
_Avoid_: Host, owner, moderator

**Participant**:
A human taking part in a Lobby, identified by a display name only (no accounts).
_Avoid_: Player (collides with cricketer), user, member

**Cricketer**:
A real-world cricket professional who can be bought at the Auction and picked in a Playing XI.
_Avoid_: Player (collides with Participant), athlete

**Franchise**:
One of the IPL teams. A Participant picks one and locks it; it is then theirs for the whole Lobby.
_Avoid_: Team, club, side

**Franchise code**:
The short text abbreviation that stands in for a Franchise's identity everywhere, such as MI for Mumbai Indians. There are no logos or generated crests.
_Avoid_: Crest, badge, logo

**Lock**:
A Participant's commitment of a choice (a Franchise, a Playing XI). It can be undone with an Unlock until the Phase deadline, after which it is final.
_Avoid_: Confirm, submit, finalize

**Bot**:
A computer-controlled stand-in that runs a Franchise no human holds, or one whose Participant left. A Participant replaced by a Bot cannot rejoin.
_Avoid_: AI, CPU, auto-player

**Deadline**:
The time by which a Phase's choices must be Locked. Missing it means the server fills in a default; it never advances the Phase.
_Avoid_: Timeout, countdown (a countdown is the per-lot Auction timer)

## Cricketers and squads

**Squad**:
The fifteen Cricketers a Franchise owns after the Auction.
_Avoid_: Roster, team

**Role**:
A Cricketer's playing category: Batter, Wicketkeeper, All-rounder or Bowler.
_Avoid_: Position, type

**Capped / Uncapped**:
Whether an Indian Cricketer has played for the national team. Uncapped Cricketers count toward a Squad minimum.
_Avoid_: Domestic, rookie

**Overseas**:
A Cricketer who is not Indian. A Squad holds four to six of them; a Playing XI and its Impact Player hold at most four between them.
_Avoid_: Foreign, international

**Base Price**:
The predetermined starting price of a Cricketer at the Auction.
_Avoid_: Reserve price, floor

**Purse**:
The money a Franchise has to spend at the Auction.
_Avoid_: Budget, wallet

**Auction Set**:
A group of Cricketers auctioned together, in this order: Marquee, then Capped, then Uncapped.
_Avoid_: Pool, bucket, category

**Marquee**:
The Auction Set of the thirty highest-rated Cricketers, auctioned first, so a full ten-Franchise Lobby can give every Franchise at least three.
_Avoid_: Star set, premium

**Lot**:
One Cricketer on the block, with a countdown that resets when a bid lands.
_Avoid_: Round, item

## Phases

**Phase**:
One stage of a Lobby's life. Only the Admin can advance a Lobby from one Phase to the next.
_Avoid_: Stage, step, round

**Auction**:
The Phase in which Participants bid against each other for Cricketers to build a squad.
_Avoid_: Draft, bidding round

**Playing XI**:
The eleven Cricketers a Participant selects for their Franchise before the League Phase, plus an Impact Player.
_Avoid_: Lineup, team sheet

**Impact Player**:
A substitute Cricketer named alongside the Playing XI who may replace a member of the XI during a Match.
_Avoid_: Sub, twelfth man

**Captain** and **Vice captain**:
Two different members of a Playing XI. Their Award points count twice (Captain) and one and a half times (Vice captain). Match results and scorecards are not changed.
_Avoid_: Skipper, armband (in text shown to players)

**Match**:
One simulated cricket game between two Franchises. Its ball-by-ball record is always kept, whatever the Participants get to see live.
_Avoid_: Game, fixture (a fixture is a scheduled Match not yet played)

**Skip**:
A decision to jump a Match or the League Phase straight to its result. The League Phase needs a majority of present Participants; an Eliminators Match needs every Participant who is in it.
_Avoid_: Fast-forward, abort

**League Phase**:
The Phase in which every Franchise plays a fixed schedule of Matches and a points table is produced.
_Avoid_: Group stage, regular season

**Eliminators**:
The knockout Phase played by the top-ranked Franchises of the League Phase; run only if at least one Participant's Franchise qualifies.
_Avoid_: Playoffs, knockouts

**Awards**:
The final Phase, showing the champion and individual honours.
_Avoid_: Results, summary
