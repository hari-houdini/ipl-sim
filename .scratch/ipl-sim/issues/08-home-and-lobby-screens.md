# 08: Home and Lobby screens

**What to build:** A host creates a Lobby and gets a six-character code; friends join with a code and a display name, no account. The Lobby screen shows who has joined and who is Admin, lets the Admin choose Standard or Relaxed timing at creation, start the game, and remove a Participant before the Auction. Wrong, full or already-started codes give clear recoveries. Built against the mock adapter.

**Blocked by:**
- 02: Lobby protocol, mock adapter and contract harness
- 04: Design foundation and app shell

**Status:** ready-for-agent

**Parent:** the spec in the same folder.

- [ ] Create and join flows work end to end against the mock adapter
- [ ] The Lobby list updates live as Participants join or are removed
- [ ] Bad, full and started codes show distinct, actionable messages
- [ ] Display names are length-limited and profanity-filtered, and the whole flow is keyboard and screen-reader usable
- [ ] Only the Admin sees the start and remove controls
