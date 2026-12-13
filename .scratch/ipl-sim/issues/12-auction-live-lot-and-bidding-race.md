# 12: Auction: live Lot and bidding race

**What to build:** The live Auction view for one Lot at a time: a three-second preview, then a fifteen-second countdown that resets to eight seconds on each bid, bids on the growing price ladder, last valid bidder wins, and the Participant's Purse and Squad counters. Cricketers show only Role, capped status, country, Base Price and overall rating. Bid and sale announcements reach screen readers politely.

**Blocked by:**
- 03: Data pack schema, validator and dev fixture pack
- 09: Admin advance and waiting-screen pattern

**Status:** ready-for-agent

**Parent:** the spec in the same folder.

- [ ] A Participant can bid and sees the new price, leader and reset countdown instantly for everyone
- [ ] Bid increments follow the ladder and the winner is the last valid bidder when the countdown ends
- [ ] Only the permitted Cricketer facts are shown, never finer attributes
- [ ] Announcements are polite and can be paused; the view works with keyboard only
- [ ] Animations respect reduced motion
