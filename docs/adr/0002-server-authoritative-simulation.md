---
status: accepted
---

# The server is the only source of truth

The server owns all game state, the simulation engine and a secret per-Lobby seed. Hidden ratings never leave it: clients receive only view models that have been stripped of anything a Participant should not see. Every Participant sees identical results because they render the same server-ordered events against one tournament clock.

Letting clients compute anything would be simpler and cheaper to host, but it would leak ratings and let anyone cheat the Auction.
