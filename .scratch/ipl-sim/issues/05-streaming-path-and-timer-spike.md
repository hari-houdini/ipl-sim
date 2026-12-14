# 05: Streaming path and timer spike

**What to build:** Spikes 2, 3 and 6 from the stack decision. A browser connects to the Astro Worker, which reaches a Durable Object game room through a service binding, for both server-sent events and WebSocket. A countdown is driven by a single alarm, and a quota burn test estimates free-plan headroom. The result confirms or changes the hosting choice.

**Blocked by:**
- 01: Walking skeleton on Astro and Cloudflare Workers
- 02: Lobby protocol, mock adapter and contract harness

**Status:** done on the local Workers runtime; the deployed-account checks are still open (see `docs/research/spike-05-findings.md`)

**Parent:** the spec in the same folder.

- [x] A client receives numbered deltas end to end and resumes correctly after the Durable Object is evicted (local workerd, SSE and WebSocket, plus a real-browser test under the CSP; not yet on a deployed Worker)
- [x] Auction-style timer resets (15 s down to 8 s) stay within about one second of skew between two clients (local loopback only; real network skew not measured)
- [x] An idle room with only a pending alarm can hibernate, and rehydration restores the timer deadline and the seeded random state deterministically (local workerd)
- [ ] Ten simulated Lobbies of ten bots run for an hour and the duration, request and row-write usage is extrapolated against the free quotas (run and extrapolated locally from our own counters; not read from a Cloudflare dashboard, so not met)
- [x] The findings are written up with a clear pass or fail and the fallback trigger if it fails
