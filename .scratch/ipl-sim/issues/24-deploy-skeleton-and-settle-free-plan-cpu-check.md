# 24: Deploy the skeleton and settle the free-plan CPU check

**What to build:** Deploy the ticket 01 skeleton to a free Cloudflare account and repeat the latency check against the real Workers CPU limit. This closes the one ticket 01 criterion that local testing cannot settle. Flagged as deliberately deferred: it needs the owner's Cloudflare login, which an agent cannot do.

**Blocked by:**
- 01: Walking skeleton on Astro and Cloudflare Workers

**Status:** done with a caveat: p99 CPU is above the documented limit, follow-up measurements in ticket 05

**Parent:** the spec in the same folder.

- [x] The skeleton is deployed to the free plan with no payment method required, and the steps are written down (see spike 01 findings)
- [ ] The Lobby page renders without a CPU-exceeded error at the 99th percentile over a repeatable run against the deployed Worker (renders fine, no errors, but measured p99 is 33.9 ms against the 10 ms limit: see spike 01 findings)
- [x] The session cookie and Content-Security-Policy header are confirmed on the deployed origin, and the island hydrates
- [x] Results are added to the spike 01 findings and ADR 0005 is confirmed or revisited, with the fallback trigger named if it fails (ADR note added: kept, flagged amber)
- [x] Free-plan quota usage after the run is recorded (about 600 requests)
