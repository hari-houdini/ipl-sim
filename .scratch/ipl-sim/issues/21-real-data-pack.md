# 21: Real data pack

**What to build:** An offline build script turns open-licensed historical data into the committed data pack of real-named Cricketers (text names only) with Roles, capped status, countries, ratings, Base Price tiers and at least thirty Marquee candidates, plus a manifest recording each source and its licence. No scraping at runtime.

**Blocked by:**
- 03: Data pack schema, validator and dev fixture pack

**Status:** ready-for-agent

**Parent:** the spec in the same folder.

- [ ] The pack passes the validator with 220 or more Cricketers and at least thirty Marquee
- [ ] Every source has a licence entry showing reuse is permitted; any source whose licence cannot be confirmed is excluded and listed
- [ ] Ratings and Base Price tiers are reproducible from the script
- [ ] The pack contains names and stats only: no logos, photos or likenesses
- [ ] A recommendation to review the pack with an Indian IP lawyer is recorded in the manifest notes
