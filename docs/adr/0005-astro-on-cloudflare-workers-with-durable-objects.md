---
status: accepted
---

# Astro with React islands on Cloudflare Workers, game state in Durable Objects

The web app is Astro 7 with React islands, server-rendered on Cloudflare Workers. A separate game Worker holds one SQLite-backed Durable Object per Lobby and is reached from the Astro Worker through a service binding, so it has no public URL. The Astro layer turns server state into view models and pipes the event stream to the browser. We chose it because it is the only option we found that gives free per-Lobby state with timers, free limits that fail closed instead of billing, free DDoS protection and very little client JavaScript. Next.js was rejected for its heavier client runtime, its Worker size risk and nonce-CSP rendering cost.

The fallback is the same Astro app on the Node adapter with Lobbies in memory on an always-on machine. We switch if the free 10 ms CPU limit stops server rendering, if streaming through the service binding fails, if the `@astrojs/cloudflare` 15 adapter proves unstable, or if Cloudflare changes the free terms. SvelteKit is the framework to try next.

Accepted before these spikes have run, so each is a pass or fail gate: render CPU on the free plan, the SSE and WebSocket path with resume after eviction, hibernation with alarm-driven timers, the v15 adapter with a `__Host-` cookie and CSP, the gzip JavaScript budget, and a quota burn test. Evidence and sources are in `docs/research/stack-and-hosting.md`.

## Note, 2026-12-13: free-plan CPU check

The skeleton was deployed to a free account. Dashboard CPU time was p50 2.14 ms, p90 5.71 ms, p99 33.9 ms, p99.9 37.8 ms, against a documented 10 ms free-plan limit, with no failed requests seen. The fallback trigger has not fired, but the p99 is above the limit and unexplained, so this decision stays accepted with that risk open. Re-measure with the real Lobby page in the streaming spike (ticket 05). Details: `docs/research/spike-01-findings.md`.

Update, 2026-12-13: per-request CPU from Workers Logs shows the p99 comes from warm-up, not steady state. After about the first 14 requests on an idle Worker, CPU is 1 to 7 ms; no request failed. Decision stands. Cold-start cost to be re-checked in ticket 05.

## Note, 2026-12-14: streaming path spike (ticket 05)

On the local Workers runtime the whole path works: browser, Astro Worker, service binding, Durable Object, over both server-sent events and WebSocket, with resume after eviction, one-alarm Lot timers, hibernation and a deterministic seeded random state. The SSE and WebSocket path also works in Chromium under our Content-Security-Policy. None of the fallback triggers has fired. **This is a local pass, not a Cloudflare confirmation:** the game Worker has not been deployed, the free-plan quota numbers are a 3-minute local run scaled up (duration binds first, at about 29 Lobby-hours a day) rather than an hour read from the dashboard, and the cold-start CPU re-check from the earlier note is still open. Details and the numbers: `docs/research/spike-05-findings.md`.

