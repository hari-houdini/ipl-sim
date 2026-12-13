# 03: Data pack schema, validator and dev fixture pack

**What to build:** A defined format for the data pack (franchises, Cricketers with Role, capped status, country, Base Price tier and overall rating, hidden finer attributes, venues with pitch tendency) plus a validator and a small fixture pack that every test can use. The engine and UI use neutral IDs only.

**Blocked by:**
None (can start immediately)

**Status:** ready-for-agent

**Parent:** the spec in the same folder.

- [ ] The schema captures every field the spec needs and the hidden attributes are clearly separate from the visible ones
- [ ] The validator checks counts, Role spread, thirty Marquee Cricketers, capped and Overseas ratios and a licence entry for every source
- [ ] The fixture pack passes the validator in tests and is small enough to read in a diff
- [ ] Validation failures name the offending record and rule
