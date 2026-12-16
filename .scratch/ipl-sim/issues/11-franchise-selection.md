# 11: Franchise selection

**What to build:** Each Participant picks and Locks a Franchise. Everyone sees live which Franchises are taken. First to Lock wins, a Participant can Unlock and re-pick any free Franchise before the Deadline, anyone who misses the Deadline is given a random free Franchise, and Bots claim what remains only after the humans have Locked. The Admin can advance early only when every human has Locked.

**Blocked by:**
- 03: Data pack schema, validator and dev fixture pack
- 09: Admin advance and waiting-screen pattern

**Status:** done

**Parent:** the spec in the same folder.

- [x] The 'taken' state updates live for all Participants
- [x] Locking a taken Franchise is refused with a clear message; Unlock and re-pick works until the Deadline
- [x] At the Deadline unlocked Participants get a random free Franchise and Bots claim the rest afterwards
- [x] The advance control becomes available early only when every human has Locked
- [x] Franchises display as names and codes only, with no logos
