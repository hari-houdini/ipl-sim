# 24: Deploy the skeleton and settle the free-plan CPU check

**What to build:** Deploy the ticket 01 skeleton to a free Cloudflare account and repeat the latency check against the real Workers CPU limit. This closes the one ticket 01 criterion that local testing cannot settle. Flagged as deliberately deferred: it needs the owner's Cloudflare login, which an agent cannot do.

**Blocked by:**
- 01: Walking skeleton on Astro and Cloudflare Workers

**Status:** ready-for-agent (needs the owner to log in with the `cf` CLI and approve the deploy)

**Parent:** the spec in the same folder.

- [ ] The skeleton is deployed to the free plan with no payment method required, and the steps are written down
- [ ] The Lobby page renders without a CPU-exceeded error at the 99th percentile over a repeatable run against the deployed Worker
- [ ] The session cookie and Content-Security-Policy header are confirmed on the deployed origin, and the island hydrates
- [ ] Results are added to the spike 01 findings and ADR 0005 is confirmed or revisited, with the fallback trigger named if it fails
- [ ] Free-plan quota usage after the run is recorded
