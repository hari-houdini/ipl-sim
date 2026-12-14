# Spike 01 findings: Astro 7 on Cloudflare Workers

Run on 2026-12-13 with astro 7.5.1, @astrojs/cloudflare 15.0.0, @astrojs/react 7.1.10, on the local Workers runtime (workerd 1.20261208.1, via `astro preview`). **Nothing was deployed to Cloudflare**: that needs an account login, so every "free plan" claim below is still unverified.

## Result per criterion

| Criterion | Result | Evidence |
|---|---|---|
| Renders without a CPU-exceeded error, p99 over a repeatable run | **Not met: only a local proxy exists** | `pnpm measure:latency` (committed) sends 500 sequential requests after 50 warm-ups to workerd. Typical result: p50 1.2 ms, p95 2.0 ms, p99 2.5 to 2.9 ms. That is wall time including the local HTTP round trip. It is not CPU time, and local workerd does not enforce the free plan's 10 ms limit, so it says nothing certain about the limit. The real Lobby page will also be heavier. The criterion needs a deployed Worker. |
| Session cookie is HttpOnly, Secure, SameSite Lax, `__Host-` prefixed, survives a refresh | **Pass** | Automated tests at the HTTP seam check the attributes, a 256-bit base64url value, distinct values per visitor, no reissue when a valid cookie is sent back, and replacement of a malformed value. Browser persistence was checked by hand: in Chromium the cookie was stored (`__Host-sid`, httpOnly, secure, Lax, path `/`). |
| CSP is a real response header and the island still hydrates | **Pass** | With `security.csp` on, Astro 7.5.1 sends the policy as a `Content-Security-Policy` header on on-demand pages (the docs only describe a meta tag), so no copy step is needed. A test checks that every inline script's SHA-256 appears in the header, and that there is no `unsafe-inline` or `unsafe-eval`. Hydration is **only checked by hand**: in Chromium the island hydrated with zero `securitypolicyviolation` events. The automated test only proves the island's scripts are served. The header behaviour is specific to Astro 7.5.1 and the documentation describes a meta tag, so the test is what protects it. |
| Initial JS in gzip vs 150 KB; LCP on a throttled mid-range Android profile | **JS: pass (automated). LCP: measured once by hand, weak evidence** | `tests/budget.test.ts` sums the gzip size of every client script the build emits plus the inline scripts: about 71 KB (68,983 B emitted, 2,070 B in two inline scripts) against a 150,000 B budget. It is an upper bound, since the page may not load every emitted file. LCP was measured by hand in Chromium with 4x CPU throttle, 1.6 Mbit/s, 150 ms latency and a 412 px viewport: 188 to 204 ms warm, 808 ms cold. This is an emulation on one laptop, not a device profile, the LCP element is a server-rendered heading on a placeholder page, and the method is not committed. Treat LCP as unmeasured until a real page exists. |
| Written up | This file | |

## Other things learned

- **The v15 adapter works with Astro 7.5.1** for build, on-demand rendering, middleware, a React island and preview. The `cf` CLI is installed but unused, since deploying needs a login.
- **The adapter auto-enables a KV namespace for sessions and an Images binding.** Both are disabled (`session: false`, `imageService: "passthrough"`) so nothing extra is provisioned on the free plan.
- **Worker bundle:** about 1.0 MiB of JavaScript, 258 KiB as a gzipped tarball of the bundle folder (about 342 KiB once Zod was added for server-side validation). The research file found conflicting figures for the free-plan size limit (see its uncertainties), so I have not claimed a pass against it.
- **Build output** goes to `.cloudflare/`, not `dist/`.
- **Typechecking** needed TypeScript 6 and `@astrojs/check` when this was written, because `astro check` rejects TypeScript 7. Ticket 26 moved to TypeScript 7 and `pnpm typecheck` (ADR 0007).
- **Tests:** run the build and preview in-process through Astro's JavaScript API. Spawning `astro preview` as a child leaves an orphaned server behind, because the CLI re-launches itself detached.
- **`pnpm audit` / `npm audit` reports 5 moderate issues**, all in a chain under Astro's own SVG tooling (`css-what`, `css-select`, `svgo`). They are build-time dependencies; I did not force a fix.
- The session ID is random but not yet mapped to a Participant. That mapping belongs to the game core.

## What to change

- Add the deploy step and rerun the latency check on a real Cloudflare account (see open items).
- Keep `session: false` and `imageService: "passthrough"` until something uses them.
- Pin Astro and the adapter versions exactly while the v15 adapter is new, since the CSP header behaviour is version-specific.
- Replace the hand-checked hydration and LCP with a committed browser test once a real page exists.

## What is still open for the stack decision

1. Deploy once to a free Cloudflare account and repeat the p99 render check against the real 10 ms CPU limit.
2. Re-measure with the real Lobby page and a realistic number of islands.
3. Streaming path and timers are ticket 05.

Verdict: nothing here argues for the fallback. The one unverified item (free-plan CPU) is the next thing to check.

## Deploy check on the free plan (ticket 24, 2026-12-13)

Deployed with `cf deploy --prebuilt` to a free account as Worker `ipl-sim` (static assets plus the Worker, 338.81 KiB gzipped; Cloudflare reported a Worker startup time of 32 ms). No payment method was needed.

Verified on the live origin:
- Page returns 200 with the `__Host-sid` cookie (`Path=/; HttpOnly; Secure; SameSite=Lax`).
- The Content-Security-Policy header and the three other security headers are present.
- In Chromium the island hydrates ("Lobby is live") with no CSP violation. The only console error is a 404 for `/favicon.ico`.
- `TARGET_URL=<url> pnpm measure:latency`, 500 requests from one laptop (London edge): p50 191 ms, p95 248 ms, p99 323 ms, max 661 ms. This is wall time including the network, **not CPU time**.
- Quota use for the whole check: about 600 requests, under 1% of the 100,000 a day shared across the account.

Not verified: CPU time per request. `cf observability tail` showed no events because Workers observability is not enabled on this Worker, and turning it on changes account settings, which was not done. **To close the criterion, read the p99 CPU time from the Cloudflare dashboard (Workers & Pages, ipl-sim, Metrics) after a run of the script and compare with the 10 ms free-plan limit.** Until that number is recorded the CPU gate is open, but nothing so far argues for the fallback: the Worker deploys, starts in 32 ms and serves the page with no errors (no Error 1102 seen).

### CPU time read from the dashboard (2026-12-13)

Cloudflare dashboard, Worker `ipl-sim`, after about 600 requests (500 from the latency script plus checks): **p50 2.14 ms, p90 5.71 ms, p99 33.9 ms, p99.9 37.8 ms.** A further 300 requests afterwards all returned 200, so no non-200 response was seen in about 900 requests, including no Error 1102.

How to read this (inference, not verified):
- The documented free-plan limit is 10 ms of CPU per HTTP request ([Workers limits](https://developers.cloudflare.com/workers/platform/limits/#cpu-time)). The typical request is far under it, but **p99 is above it**, so the criterion "no CPU-exceeded error at p99" is **not cleanly met**.
- The jump from p90 (5.7 ms) to p99 (33.9 ms) with p99.9 close behind (37.8 ms) looks like a separate slow group of about 1 to 2 percent of requests, most likely cold starts (a new isolate loading the 342 KiB Worker bundle with Zod). That is a guess until we can see per-request logs.
- Why none of those requests failed with 1102 is unexplained. We should not rely on it.

Next steps:
1. Enable Workers observability on a test Worker (account setting, needs the owner's approval) to see which requests are slow.
2. Measure again with the real Lobby page and the first Durable Object call in ticket 05, since real requests do more work than this skeleton.
3. If the slow group is cold starts, try trimming the Worker bundle (for example keep Zod out of the page path).

Verdict for ADR 0005: the fallback trigger ("the free 10 ms CPU limit stops server rendering") has **not** fired, but the stack is **not fully confirmed**. Keep it accepted, flagged amber.

### Per-request CPU from Workers Logs (2026-12-13)

With Workers Logs turned on for `ipl-sim`, 150 requests (curl, one after another, after a few idle minutes) were read back with `cf o11y telemetry query --view events`. Each event carries `cpuTimeMs` and `wallTimeMs`. Every outcome was `ok`.

- CPU time across the 150: p50 3 ms, p90 7 ms, p99 33 ms, max 41 ms. 11 of 150 (7%) were over 10 ms.
- **The slow ones are at the start.** In request order the first 14 requests had CPU of 41, 23, 4, 33, 3, 3, 18, 24, 2, 27, 36, 3, 25, 22 ms. After about request 14 nearly everything is 1 to 7 ms, with a few stray 9, 10, 15 and 22 ms values (the 15 and 22 are at requests 31 and 33). The tail over 10 ms after the warm-up is 2 of about 136.
- **Reading (inference):** the high p99 is a warm-up effect on a Worker that has been idle (cold isolate: loading the bundle and running code for the first time), not the steady cost of rendering the page. Steady-state CPU is about 1 to 3 ms, far under the 10 ms limit.
- Over-limit requests were **not** cut off (`outcome: ok`, status 200), so the free-plan limit did not visibly bite at this size. Do not treat that as a guarantee.
- Caveats: one client, one region (LHR), 150 events, one session. Scheduler details of when Cloudflare starts new isolates are not verified.

Verdict: the free-plan CPU gate is **passed for steady state** and **at risk for cold starts**. For a game, Lobbies are busy for hours, so a warm Worker is the normal case, but the first request after idle will be slow. The fallback trigger has not fired. Plan: keep the stack, re-measure after the real Lobby page lands (ticket 05), and consider trimming the Worker bundle (Zod is about 80 KiB of its 342 KiB gzipped) to cut warm-up cost.
