# Stack and hosting research (ipl-sim)

Research date: 2026-12-13. All "accessed" dates are 2026-12-13 unless the page's own `dateModified` is given. Numbers come from vendor docs fetched on that date. Anything I could not confirm from a primary source is listed under "Uncertainties".

## Summary and recommendation

**Primary: Astro 7 (React islands, SSR) on Cloudflare Workers, plus a separate "game" Worker that hosts one SQLite-backed Durable Object per lobby, reached from the Astro Worker through a service binding (no public backend URL).** Everything stays on the Workers Free plan, which has no card requirement stated in the docs and fails closed at its limits (errors, not overage bills). Astro's hash-based built-in CSP, `checkOrigin` default and low-JS island model fit the security and 150 KB budget; the DO gives server-ordered bids, alarm-driven timers and hibernating WebSockets.

**Fallback: the same Astro app on the Node adapter (standalone) holding lobby state in memory on one always-on box** (Oracle Always Free VM, or a home server behind Cloudflare Tunnel; Render Free as a no-ops variant with a 15-minute spin-down). Switch if the free-plan 10 ms CPU limit or the unverified Astro-on-Workers v15 adapter blocks the BFF, or Cloudflare changes Free terms.

**Biggest risks to spike first:** (1) Workers Free 10 ms CPU per request versus Astro SSR+island render, (2) proxying SSE/WebSocket from the Astro Worker to the DO via service binding, (3) `@astrojs/cloudflare` 15.0.0 is one day old and a breaking major.

## Verdict table

| Item | Verdict | One-line reason |
|---|---|---|
| Astro 7 (React islands) | **Selected** | Ships near-zero JS by default, built-in hash CSP and Origin check, first-class Cloudflare adapter; Cloudflare employs the core team. |
| Next.js 16.5 | **Rejected** | Heavy React/RSC runtime for a 150 KB budget, runs on Workers only via OpenNext, nonce CSP forces dynamic rendering, monthly security-release cadence. |
| SvelteKit 3.5 | **Worth considering** | Likely smallest client JS and good CSP/Cloudflare support, but not React and does not host DO classes in the app Worker. |
| React Router 8.5 | **Worth considering** | Solid SSR/resource routes and Workers guide; no islands model, so more client JS than Astro. |
| TanStack Start 1.x | **Worth considering** | Stable since Oct 2026 (per search results), official Cloudflare partner; young, full-React hydration. |
| Nuxt 4.7 | **Rejected** | Vue stack; no advantage for a React-island plan; Cloudflare Workers details unverified. |
| Cloudflare Workers + Durable Objects (Free) | **Selected** | Free SQLite DOs, hibernating WebSockets, alarms, unmetered DDoS protection, free plan fails closed. |
| Vercel Hobby | **Rejected** (as game host) | Serverless functions cannot hold shared lobby state; 300 s max duration; Hobby is personal/non-commercial only. Fine only as a static frontend host. |
| Netlify Free | **Worth considering** | Credit cap pauses sites (no overage); new "Netlify Server" supports WS/SSE and in-memory state but is Early Access until 2027-01-07. |
| Fly.io | **Rejected** | Card on file required; pay-as-you-go overage. |
| Render Free web service | **Worth considering** | Free, WebSockets work, hard suspend at 750 h; but 15-minute idle spin-down, ~1 min cold start, 0.1 CPU. |
| Railway | **Worth considering** (weak) | $5/month free usage with no card on the Free plan; sleeps when idle; WS support not documented on the pages read. |
| Deno Deploy | **Rejected** | Sunset announced for April 2027 after Cloudflare acquired the Deno team. |
| Google Cloud Run | **Rejected** | Needs billing account, overage is billed (no hard stop); WS limited to 60 min per connection. |
| Oracle Cloud Always Free | **Worth considering** | Free ARM VM (now 2 OCPU / 12 GB per docs) with in-memory state; idle-reclaim risk and full ops burden. |
| Home server + Cloudflare Tunnel | **Worth considering** | Zero cloud cost, outbound-only tunnel; you carry uptime, patching and home-network risk. |

## A. Frameworks

### A1. Versions and platform facts

| Framework | Current stable (release date) | Cloudflare adapter | Notes |
|---|---|---|---|
| Astro | astro 7.5.1 (2026-12-11); 7.0 reported 2026-06-22 (Netlify changelog, search snippet) | `@astrojs/cloudflare` 15.0.0 (2026-12-11) | v15 needs Astro >= 7.4.0, drops Wrangler for the `cf` CLI + `cloudflare.config.ts`, compat date >= 2026-08-04, no Cloudflare Pages. |
| Next.js | 16.5.1 (2026-12-10); 16.5.0 (2026-12-02); 16.0 (2025-10-21) | `@opennextjs/cloudflare` 1.21.0 (2026-12-11) | Official Cloudflare adapter was "in active development" as of 2026-03-25; I did not find a release. Adapter API stable since 16.2. |
| SvelteKit | `@sveltejs/kit` 3.5.2 (2026-12-08) | `@sveltejs/adapter-cloudflare` 10.0.0 (2026-12-08) | Targets Workers Static Assets; `adapter-cloudflare-workers` deprecated. |
| React Router (Remix) | `react-router` 8.5.4 (2026-12-09); 7.18.7 still maintained | Cloudflare Workers guide linked from official deploy page | Official templates: Node/Docker; platform guides for Vercel, Cloudflare, Netlify. |
| TanStack Start | `@tanstack/react-start` 1.170.1 (2026-12-05 release batch); "1.0 stable" 2026-10-13 per search results | Official partner, via `@cloudflare/vite-plugin` | Docs page itself does not state RC/stable; also covers Netlify (partner), Railway (partner), Node via Nitro. |
| Nuxt | 4.7.1 (2026-11-30) | Nitro presets (docs read were Pages-only) | Nuxt 5 not released; Vue, not React. |

Sources: GitHub releases API for each repo, Astro blog, Next.js blog, Cloudflare docs (see Sources).

### A2. SSR / BFF capability and streaming

- **Astro:** on-demand SSR pages, server islands (`/_server-islands/` route prefix, configurable since 7.5.0), actions, API endpoints. A Cloudflare Worker route can return a streaming `Response` (SSE). Bindings are read via `import { env } from "cloudflare:workers"` (Astro 6+ adapter). The adapter docs say Durable Object exports are reached via `Astro.locals.cfContext` and a custom-entrypoint story that is "unclear" for v15, which is another reason to keep the DO in its own Worker.
- **Next.js:** Route Handlers can return a `ReadableStream` (the official streaming guide shows SSE as a use case). No WebSocket server in the documented runtime. On Workers it runs through OpenNext in the Node.js runtime mode; OpenNext supports App Router, route handlers, middleware, ISR, PPR, `'use cache'`, `after`, Turbopack; Node `proxy.ts` (Next 16 middleware) is experimental since 1.20.3. OpenNext's page states Worker size limits of 3 MiB (Free) / 10 MiB (Paid) compressed, which conflicts with Cloudflare's own limits page (see Uncertainties).
- **SvelteKit:** `+server` endpoints return streams; `env` from `cloudflare:workers` gives DO namespaces. Docs state Durable Objects/Workflows needing custom exported classes are not currently supported inside the SvelteKit Worker (separate Worker needed, same as our design). `fs` unavailable on Workers.
- **React Router 8 / TanStack Start / Nuxt:** resource/server routes can stream on Node; TanStack docs read do not mention SSE; I did not verify streaming behaviour on Workers for these three.

### A3. Security headers, CSP and cookies

- **Astro:** `security.csp` (added in 6.0, not marked experimental) injects a `<meta http-equiv="content-security-policy">` with SHA-256/384/512 hashes of scripts and styles; extra `directives`, `strictDynamic` option. Limits: dev mode unsupported, external scripts/styles not supported out of the box, `<ClientRouter />` view transitions unsupported, and as a `<meta>` tag it cannot carry `frame-ancestors`, so send the real header from the Worker as well. `security.checkOrigin` defaults to `true` (Origin / `Sec-Fetch-Site` check on unsafe methods for on-demand pages); it does not cover GET SSE upgrades, so check Origin yourself there. Cookies via `Astro.cookies` (supports `httpOnly`, `secure`, `sameSite`); `__Host-` needs `path=/`, no `Domain`. Not separately verified.
- **Next.js:** nonce CSP via `proxy.ts` forces dynamic rendering on every page, disables static optimisation/ISR and is incompatible with PPR; experimental SRI hash mode keeps static rendering. Static headers via `next.config.js`.
- **SvelteKit:** `csp.mode` `auto` (hashes for prerendered, nonces for dynamic), `reportOnly`; `csrf.checkOrigin` is deprecated and removed in 3.0 (use `trustedOrigins`). Custom headers for dynamic responses must be set in endpoints/`handle` (Cloudflare `_headers` only applies to static assets).
- **Others:** not verified (Next/Svelte/Astro are the only ones I read CSP docs for).

### A4. Client JS cost (not primary-sourced)

I could not find an official or measured number for the baseline JS of an Astro React island, a Next.js App Router page, or the other frameworks. The one automated lookup (Bundlephobia for `react-dom` 19.3.1) returned a 1.4 KB gzip figure, which is clearly not the real client runtime, so I discarded it. Directionally: Astro ships zero JS for non-island content and only the island's React runtime when `client:*` is used; Next ships its React/router runtime on every page; Svelte compiles away its runtime. **Treat all of this as unverified and measure in the spike** (build a lobby-like page, run `gzip -c` over initial JS, and check the 150 KB budget). Third-party measurements would be flagged as such if added.

### A5. Cloudflare adapter maturity and known gaps

- **Astro:** adapter v15 is a breaking major released 2026-12-11 (one day before research date). Documented caveats: sessions use a `SESSION` KV namespace (eventually consistent up to 60 s; set `session: false` if unused), `cloudflare-binding` image service default, Node API coverage is partial, `workerd` environment does not support CommonJS, Pages no longer supported, custom entrypoint docs unclear in v15. The Astro Technology Company joined Cloudflare on 2026-01-16 (press release); Cloudflare says Astro stays open source and multi-platform.
- **Next.js:** OpenNext 1.21.0 is active and tracks Next 16; supports "all minor and patch versions of Next.js 16 and the latest minor of Next.js 15". Windows not fully supported. Worker size limits are the main practical risk on Free.
- **SvelteKit:** Workers-first adapter, "supports all SvelteKit features" per docs.

### A6. Licence, ownership, governance (material items only)

- Astro: owner company now part of Cloudflare (acquired 2026-01-16); vendor concentration is the same company as the host. Positive for support, negative if you want host independence; the Node adapter keeps an exit.
- Next.js: Vercel-led; a monthly formal security release cycle (e.g. 2026-11-03, 2026-12-15 scheduled) and several out-of-band critical fixes in Sept/Oct 2026 mean frequent mandatory upgrades, which hurts the "zero maintenance" goal.
- Deno was acquired by Cloudflare (2026-10-09) and Deno Deploy is being shut down; relevant only as a hosting verdict.
- No licence issue found; I did not read licence files.

## B. Realtime game-server hosting

### B1. Cloudflare Workers + Durable Objects (Workers Free)

Confirmed facts:

- DOs are available on the Free plan, **SQLite-backed only** (key-value backend needs Paid). (Pricing page, dateModified 2026-12-11; announcement 2025-04-07.)
- Free quotas, reset daily 00:00 UTC: **100,000 DO requests/day; 13,000 GB-s/day duration; 5 M SQLite rows read/day; 100,000 rows written/day; 5 GB total SQLite storage.** Exceeding "may cause further operations to fail" (no overage billing on Free).
- WebSocket billing: connection creation = 1 request; **incoming messages billed 20:1** (100 messages = 5 requests); **outgoing messages free**; protocol pings free.
- Hibernation: idle, hibernation-eligible DOs are not billed for duration; using `setTimeout`/`setInterval` or standard (non-hibernatable) `accept()` WebSockets keeps the DO billed. On wake the constructor re-runs; in-memory state is lost, so rebuild from storage. `serializeAttachment` per socket, max 16,384 bytes.
- Alarms: **one alarm per DO**, at-least-once, exponential backoff retry from 2 s up to 6 retries. Pending alarms prevent hibernation. (Alarms page 2026-11-18.)
- Limits page (Free and Paid): soft ~1,000 requests/s per object; WebSocket received message size 32 MiB; per-DO SQLite storage listed as 10 GB in the table while a FAQ says 1 GB on Free (conflict); no WebSocket-connection cap stated ("thousands").
- Workers Free (the BFF Worker): 100,000 requests/day, **10 ms CPU per request**, **50 subrequests/request**, 128 MB isolate memory, 1 s startup. Past the daily cap Cloudflare returns error 1027 or bypasses the Worker depending on route fail mode. Static asset requests are free and unlimited. (Limits page; static-assets billing page 2026-11-12.)
- Service bindings: call another Worker via `env.BINDING`, RPC via `WorkerEntrypoint`, no public URL, same thread by default, "don't increase costs". Each call counts toward the subrequest limit.
- Security: unmetered L3-7 DDoS protection on all plans including Free (page 2026-12-02); TLS and secrets handled by Cloudflare (Worker secrets); no card requirement stated in the docs I read, though I did not read the signup flow.

Fit at ~10 lobbies x ~10 humans (my arithmetic, assumptions flagged):

- Requests: page loads ~1 Worker request each (assets free); incoming bids/picks are sparse. Even 10,000 incoming WS messages/day is ~500 billed requests. Well inside 100k/day.
- Duration: a lobby kept active by SSE/an alarm chain for 1 h at 128 MB ~ 0.125 GB x 3,600 s = 450 GB-s (assuming duration is billed at 128 MB; not verified). 10 lobbies x 1 h ~ 4,500 GB-s, under 13,000. Roughly 29 lobby-hours/day is the ceiling.
- Rows written: auction + season deltas persisted per event could burn 100,000 writes/day if each event is a row; batch writes or only snapshot at phase boundaries (in-memory is acceptable per brief).
- Failure mode: hard stop (operations fail, Error 1027) when a daily cap is hit, resets at 00:00 UTC. Matches the zero-cost promise; a viral day makes the game briefly unavailable rather than costly.

### B2. Other hosts

| Host | Holds per-lobby memory + timers + fan-out? | Limits that bite | Card needed? | Over free limit | Security posture |
|---|---|---|---|---|---|
| **Vercel Hobby** | No. Functions are per-request microVMs, no shared state; docs say `/tmp` is per instance. Max duration **300 s** on Hobby, so SSE must reconnect every <=5 min. WebSocket support is not listed on the runtimes/limits pages (so treat as unsupported). | 1M invocations, 4 CPU-hrs, 360 GB-hrs/month | Not stated | Team can be **paused**; usually wait 30 days | Terms: Hobby "only ... for your personal or non-commercial use"; "commercial" is undefined. DDoS mitigation on by default. |
| **Netlify Free** | Functions: no long-lived state (functions limit 15 min per Server docs). **Netlify Server** (Early Access, GA 2027-01-07): WS and SSE, in-memory state, but 1 instance on Free, scales to zero after ~5 min idle, frameworks do not run on it yet. | 300 credits/month (about 30 GB-h compute) | Not stated | **All projects paused** until next cycle; no auto-recharge on Free | Standard TLS/CDN; not read in detail. Accounts created on/after 2026-12-16 are charged credits for Server from day one. |
| **Fly.io** | Yes (Machines) | Free plan: $1 credit, up to 3 Machines | **Yes** for the $5/month allowance; docs say all orgs need a card | Pay-as-you-go | TLS/anycast; not read. |
| **Render Free web service** | Yes, single instance; WS messages count as traffic. | 750 h/month, 0.1 CPU, 512 MB; **spins down after 15 min without traffic**, ~1 min wake | Not stated on page | Services **suspended** until next month; bandwidth overage bills if a payment method exists | TLS included; not read further. |
| **Railway Free** | Yes (1 replica, 0.5 GB, 1 vCPU) | $5 usage/month; can sleep when idle | "No credit card" for Free plan | Not described on page read | Not read. WebSocket support not on page read. |
| **Deno Deploy** | Long-lived not covered on page read | Free: 1M req, 20 GiB egress, 10 h CPU, KV 1 GiB | Not stated | Not stated | **Sunset April 2027**; Deno KV data lost at shutdown per secondary sources. |
| **Google Cloud Run** | Yes; WebSockets supported, each stream is a request limited to max **60 min** (default 5 min); clients must reconnect; 1,000 concurrent connections per container; state not shared across instances. | Free (request-based): 2M requests, 180,000 vCPU-s, 360,000 GiB-s, 1 GB NA egress. Open WS means instance-based billing, whose free amounts the pages read do not give. | **Billing account required** | **Billed** on paid accounts (no hard cap) | Google-managed TLS/IAM; Google can change free limits with 30 days' notice. |
| **Oracle Always Free** | Yes (a VM). | A1.Flex: first 1,500 OCPU-h and 9,000 GB-h/month = **2 OCPU / 12 GB** (page says so; older material says 4/24); 2 x AMD micro (1 GB); 10 TB egress/month | Page read does not say | Always Free resources stay free; idle instances may be reclaimed (p95 CPU, network (and memory on A1) all <20% over 7 days) | You own OS patching, TLS (e.g. Caddy), firewall, secrets, DDoS. |
| **Home server + Cloudflare Tunnel** | Yes | Your hardware, uptime and upstream bandwidth | No | n/a | `cloudflared` is outbound-only, so no open inbound ports; Tunnel pricing and WS/SSE behaviour not stated on the page read. |

## C. Architecture options

Common requirements: server-only truth; hidden ratings never reach clients; opaque session ID in `__Host-` HttpOnly Secure SameSite=Lax cookie; Origin check on SSE/WS upgrade; numbered deltas with `Last-Event-ID`-style resume; mock adapter implements the same protocol.

### C1. Astro (or Next.js) on Workers + Durable Object game server via service binding. **Verdict: Recommended (with Astro).**

- **View models:** Astro SSR routes call the game Worker over RPC and map server state into view-model objects before render; the SSE endpoint is a same-origin Astro route that authenticates the cookie, checks `Origin`, resolves seat -> lobby, then pipes the DO stream. The DO should itself emit only viewer-safe deltas (ratings stay in DO storage), so a BFF bug cannot leak them; BFF adds a second whitelist mapping.
- **Secrets:** ratings, RNG seed and full state live only in the game Worker's DO; the game Worker has no public route (service binding only; keep `workers_dev`/routes off). Session secrets via Worker secrets.
- **Durability:** SQLite storage inside each DO survives eviction/hibernation; 24 h idle TTL via alarm + `deleteAll()`. Within free storage (5 GB).
- **Failure modes:** DO eviction wipes in-memory state (rehydrate from SQLite; persist RNG state and timer deadlines); free daily caps -> hard stop; 10 ms Worker CPU may fail SSR on heavy pages (spike); SSE through a Worker + DO keeps the DO billed; WebSocket hibernation is cheaper than SSE for idle lobbies but alarm-driven auction timers prevent hibernation only while pending.
- **Test fit:** mock adapter implements the same TypeScript protocol (snapshot + numbered deltas + resume); run the UI against it in Vitest/Playwright; run the same contract tests against the DO using workerd locally (`vite preview`/Wrangler-equivalent).
- **If Next.js instead:** same shape via OpenNext, but heavier Worker, Next-specific caching/bundle-size risks and nonce-CSP dynamic rendering. Not recommended.

### C2. Frontend on Vercel/Netlify + separate Node game server on a free VM/PaaS. **Verdict: Not recommended.**

- Two origins: cookie `__Host-` prefix cannot be shared across origins, so the browser must reach the game server through a frontend proxy (Vercel limits 300 s per request) or you give up the BFF-hides-backend property; CORS/Origin handling doubles.
- View models: frontend functions transform data fine, but the long-lived SSE has to be proxied through a short-lived function or opened directly to the VM (a public backend URL).
- Durability: game server in-memory only; Oracle reclaim and Render spin-down both lose lobbies. Failure modes multiply (two vendors, two quotas, Hobby pause).
- Test fit: fine (protocol is host-agnostic).

### C3. Single Node server (Astro or Next standalone) with in-memory lobbies on one free VM. **Verdict: Fallback.**

- **View models:** SSR/BFF and game logic in one process, so transformation is a function call and no network hop to secure; ratings never leave the process.
- **Secrets:** env vars on the box; you run TLS, firewall, patching, DDoS (put Cloudflare proxy in front).
- **Durability:** none by design (acceptable per brief); a restart or Oracle reclaim ends all lobbies. Render Free adds a 15-minute spin-down.
- **Failure modes:** single point of failure, idle reclaim (Oracle), ops burden, no horizontal scale (fine for 10 lobbies).
- **Test fit:** best; one process, same protocol, trivially testable.

### C4. Static-ish frontend + SSE/WS served directly from DOs, no SSR BFF. **Verdict: Worth considering only for a minimal v0.**

- **View models:** transformation must happen inside the DO (per-viewer redaction), and the static pages hydrate from JSON. Meets "browser only gets what it may see", but loses a separate BFF layer and any server-rendered first paint (LCP depends on JS).
- **Secrets:** same DO isolation; but the DO/game Worker is publicly reachable, so it needs its own cookie/Origin/rate-limit hardening and `__Host-` cookie is set by the same Worker (feasible if same origin via routes).
- **Durability/failure:** same as C1; fewer Worker CPU-limit concerns because no SSR.
- **Test fit:** good; the protocol is the app boundary.

## D. Recommendation

**Primary stack + host:** Astro 7 + React islands (SSR on Workers) -> service binding -> game Worker with one SQLite DO per lobby, all on Cloudflare Workers Free. Use Hibernation WebSockets (or SSE) for fan-out, alarms for auction and season timers, SQLite for rehydration, CSP via Astro `security.csp` plus a real header from the Worker.

**Fallback:** the same Astro app with `@astrojs/node` standalone, lobbies in memory, on an Oracle Always Free VM or home server behind Cloudflare's proxy/Tunnel (Render Free if you accept spin-down).

**Why:** only Cloudflare combines (a) free stateful per-lobby compute with timers, (b) fail-closed free limits, (c) free DDoS protection, (d) a no-public-backend binding model. Astro has the lowest JS-by-default and built-in hash CSP.

### Spike before committing (each a pass/fail)

1. **CPU:** deploy an Astro SSR lobby page with one React island to Workers Free; check no error 1102/CPU-exceeded at p99 (10 ms limit). If fail: prerender shells, render view models as JSON, hydrate client-side.
2. **Streaming path:** browser -> Astro Worker -> service binding RPC/fetch -> DO, for both SSE and WebSocket; measure that 8 s auction resets stay under ~1 s skew, that a Worker proxy is not billed per message, and that resume with last sequence works after DO eviction.
3. **Hibernation vs alarms:** confirm the auction timer pattern (single alarm per DO, deadline in SQLite) lets an idle lobby hibernate, and that the constructor rehydrates seeded RNG state deterministically.
4. **Adapter v15:** build/deploy with `@astrojs/cloudflare` 15.0.0 and the `cf` CLI; confirm bindings, `finalize()` cookies/headers, and whether `__Host-` cookie + CSP header work. If broken, pin v14.x or use SvelteKit.
5. **JS budget:** measure gzip initial JS and LCP on a throttled mid-Android profile against the 150 KB / 2.5 s targets.
6. **Quota burn test:** replay 10 lobbies x 10 bots for an hour and read DO duration/rows-written from the dashboard to extrapolate against 13,000 GB-s and 100,000 writes.

### What would change the recommendation

- Spike 1 or 2 fails -> SvelteKit on Workers (smaller render cost) or fallback C3.
- Cloudflare changes Free DO terms, or requires a card -> fallback C3 on Oracle/home.
- Adapter v15 is unstable for weeks -> pin an older adapter or switch frameworks (SvelteKit 3 / TanStack Start).
- Netlify Server reaches GA with free WS/SSE and framework support -> candidate alternative host.
- Next.js becomes mandatory (team preference) -> use OpenNext on Workers only after the CPU/size spike passes, or Node standalone as in C3.

## Uncertainties and things to verify with a spike

- **Worker size limit conflict:** Cloudflare limits page says 64 MiB uncompressed on both plans; OpenNext docs say 3 MiB (Free) / 10 MiB (Paid) compressed. Verify which applies before considering Next.js.
- **Per-DO SQLite size on Free:** limits table says 10 GB; a FAQ line says 1 GB on Free. Immaterial for this project.
- **DO CPU time on Free:** the DO limits page lists 30 s CPU per request for both plans; I did not confirm that the 10 ms Worker limit does not also apply inside a DO on Free.
- **DO duration billing basis:** assumed 128 MB per DO (0.125 GB) for the GB-s estimate; not confirmed on the pages read.
- **Subrequests for DOs and service-binding billing:** DO limits page lists none; service-binding page says no extra cost but does not state whether calls count as DO requests on Free.
- **Cross-script DO binding (`script_name`):** the field exists in config docs, but no page I read shows a worked example or confirms Free-plan behaviour; service-binding RPC to a `WorkerEntrypoint` that owns the DO is the safer pattern.
- **Astro 7.0 release date:** reported 2026-06-22 (Netlify changelog / search snippets, one source says July 7). The Astro blog index I fetched did not list a 7.0 post. 7.1 was on 2026-07-16.
- **TanStack Start 1.0 date (2026-10-13):** from search-result summaries only; I did not read the official post body. The hosting docs page does not say RC/stable.
- **Client JS cost per framework:** no primary or reliable measured source found; measure.
- **React Router 8 CSP/SSE and Nuxt on Workers/Nitro/WebSocket:** not confirmed from docs I could read (a React Router metadata blurb mentioned them, the page body did not).
- **Vercel "commercial" definition and open-source eligibility:** Terms say Hobby is for personal or non-commercial use but do not define it; the Fair Use page's example lists did not render. WebSocket non-support is inferred from absence in docs, not an explicit statement.
- **Netlify:** free-plan card requirement, function timeout/streaming limits, and commercial-use terms not found; Netlify Server details are Early Access and may change.
- **Credit-card requirement** for Cloudflare Workers Free, Render, Oracle, Deno, Netlify: not stated on the pages read (Fly and Cloud Run explicitly require one; Railway Free says none).
- **Deno Deploy shutdown date:** the Deno blog (2026-10-09) says six months; the pricing page banner says April 2027; Deno KV fate comes from secondary sources only.
- **Cloudflare Tunnel:** free pricing and WebSocket/SSE pass-through not stated on the page read; Cloudflare's Next.js "official" adapter release status unknown.
- **Oracle:** Always Free A1 allowance (2 OCPU/12 GB) conflicts with commonly cited 4/24; I used the current docs page.
- **Cloud Run:** free-tier amounts shown are for request-based billing only; free amounts for instance-based billing (needed for open WebSockets) were not found.
- **Astro cookie `__Host-` behaviour and Astro CSP + inline island hydration scripts:** not tested; verify in the spike.

## Sources (all accessed 2026-12-13)

Cloudflare
- https://developers.cloudflare.com/durable-objects/platform/pricing/ (dateModified 2026-12-11)
- https://developers.cloudflare.com/durable-objects/platform/limits/
- https://developers.cloudflare.com/workers/platform/limits/ (incl. #worker-size)
- https://developers.cloudflare.com/workers/platform/pricing/ (dateModified 2026-12-08)
- https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/ (2026-11-12)
- https://developers.cloudflare.com/durable-objects/best-practices/websockets/ (2026-11-18)
- https://developers.cloudflare.com/durable-objects/api/alarms/ (2026-11-18)
- https://developers.cloudflare.com/durable-objects/get-started/
- https://developers.cloudflare.com/changelog/2025-04-07-durable-objects-free-tier/ (2025-04-07)
- https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/ (2026-11-12)
- https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/rpc/ (2026-11-12)
- https://developers.cloudflare.com/ddos-protection/ (2026-12-02)
- https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/ (2026-11-18)
- https://developers.cloudflare.com/workers/framework-guides/web-apps/astro/ (2026-11-30)
- https://www.cloudflare.com/press/press-releases/2026/cloudflare-acquires-astro-to-accelerate-the-future-of-high-performance-web-development/ (2026-01-16)

Frameworks
- https://api.github.com/repos/vercel/next.js/releases/latest
- https://api.github.com/repos/withastro/astro/releases?per_page=15
- https://api.github.com/repos/sveltejs/kit/releases?per_page=10
- https://api.github.com/repos/remix-run/react-router/releases?per_page=8
- https://api.github.com/repos/nuxt/nuxt/releases?per_page=6
- https://api.github.com/repos/TanStack/router/releases?per_page=6
- https://nextjs.org/blog (index, read 2026-12-13)
- https://nextjs.org/blog/nextjs-across-platforms (2026-03-25)
- https://nextjs.org/docs/app/guides/content-security-policy (2026-11-16)
- https://nextjs.org/docs/app/guides/streaming (2026-12-01)
- https://opennext.js.org/cloudflare (undated)
- https://github.com/opennextjs/opennextjs-cloudflare/releases
- https://astro.build/blog/ ; https://astro.build/blog/astro-7/ (found via search; not read in full)
- https://www.netlify.com/changelog/2026-06-22-astro-7/ (search snippet)
- https://docs.astro.build/en/reference/configuration-reference/
- https://docs.astro.build/en/guides/integrations-guide/cloudflare/
- https://svelte.dev/docs/kit/adapter-cloudflare
- https://svelte.dev/docs/kit/configuration
- https://reactrouter.com/start/framework/deploying
- https://tanstack.com/start/latest/docs/framework/react/guide/hosting
- https://tanstack.com/blog/tanstack-start-1-0 (search result only)
- https://nuxt.com/deploy/cloudflare (Pages-only content)

Hosts
- https://vercel.com/docs/limits/fair-use-guidelines (2026-11-12)
- https://vercel.com/docs/plans/hobby (2026-11-12)
- https://vercel.com/docs/functions/limitations (2026-08-24)
- https://vercel.com/docs/functions/runtimes (2026-08-12)
- https://vercel.com/legal/terms
- https://www.netlify.com/pricing/
- https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/
- https://docs.netlify.com/build/server/
- https://docs.netlify.com/build/functions/overview/
- https://docs.fly.io/about/pricing
- https://render.com/docs/free
- https://docs.railway.com/reference/pricing/plans
- https://deno.com/deploy/pricing
- https://deno.com/blog/cloudflare (2026-10-09)
- https://docs.cloud.google.com/free/docs/free-cloud-features
- https://docs.cloud.google.com/run/docs/triggering/websockets
- https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
