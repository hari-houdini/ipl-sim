# 13: Auction rules, queue, end and Squad view

**What to build:** Everything around the bidding: the Auction Sets in order (Marquee, Capped, Uncapped) with a read-only upcoming-Lot queue, refusal messages when a Role is at its maximum or a bid would leave too little Purse for the minimums, the quick accelerated round for unsold Cricketers, auto-fill of any shortfall, the Auction-ended waiting screen, and a Squad view showing requirements met and remaining.

**Blocked by:**
- 12: Auction: live Lot and bidding race

**Status:** ready-for-agent

**Parent:** the spec in the same folder.

- [ ] Refused bids explain exactly which rule blocked them
- [ ] The Squad view shows Role, Overseas and Uncapped Indian progress against the minimums
- [ ] The queue shows upcoming Lots in Set order and the accelerated round appears for unsold Cricketers
- [ ] After the Auction, shortfalls are shown as auto-filled and everyone sees a waiting screen until the Admin advances
