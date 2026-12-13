# 01: Walking skeleton on Astro and Cloudflare Workers

**What to build:** An empty Lobby page is deployed on the Cloudflare free plan using Astro with one React island. It sets the opaque session cookie and the security headers, and it reports how it performs against the free-plan limits and the JavaScript budget. This is spike 1 from the stack decision: it passes or it sends the project to the recorded fallback.

**Blocked by:**
None (can start immediately)

**Status:** done locally; the free-plan deploy and CPU check is deferred to ticket 24

**Parent:** the spec in the same folder.

- [ ] The page renders on the Workers free plan without a CPU-exceeded error at the 99th percentile over a repeatable test run (not met: only a local wall-time proxy exists, p99 about 2.5 to 2.9 ms; needs a deployed Worker and a Cloudflare login)
- [x] The session cookie is HttpOnly, Secure, SameSite Lax, has the `__Host-` prefix, and survives a refresh
- [x] A Content-Security-Policy is delivered as a real response header and the island still hydrates
- [x] Initial JavaScript is measured in gzip and compared with the 150 KB budget; LCP is measured on a throttled mid-range Android profile (JS budget is an automated test; LCP was a single manual emulation, weak evidence)
- [x] The result is written up (pass or fail per item, plus what to change) so the stack decision can be confirmed or revisited
