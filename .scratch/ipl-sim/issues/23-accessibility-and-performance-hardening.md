# 23: Accessibility and performance hardening

**What to build:** A full pass over the finished UI: a WCAG 2.1 AA audit, keyboard-only play through every Phase, a screen-reader test script, and checks against the performance budgets. Every fix is grounded in current documentation fetched through the two sources below, not in memory.

**Blocked by:**
- 20: Awards

**Status:** ready-for-agent

**Parent:** the spec in the same folder.

## Grounding rules (to avoid guessing)

Web APIs and Astro change quickly, so agent memory is not an accepted source for any fix in this ticket.

- **Astro questions** (hydration directives, islands, prefetch, view transitions, Cloudflare adapter, build output, bundle size): query the **Astro docs MCP connector** (`search_astro_docs`) first. Cite the docs URL in the commit or PR for each Astro-specific change. If the connector is unavailable, stop and say so; do not fall back to memory.
- **HTML, CSS and client-side JavaScript questions** (focus management, dialogs and popovers, live regions, forms, reduced motion, colour contrast, `content-visibility`, fetch priority, image loading, view transitions, scroll-driven animation, INP, LCP, CLS): run the **`modern-web-guidance` skill from the latest installed plugin version** before writing the code. Note the plugin version used in the PR. It is a tool for agents, not a project dependency, so the pinning rules in ADR 0007 do not apply to it.
- Where the two sources disagree, or neither covers the question, prefer the WCAG 2.1 text and MDN, and record the gap under the list of remaining gaps.
- The spec's rule stands: newer browser features (view transitions, anchor positioning, scroll-driven animation) are enhancements with a working fallback. Check "widely available" status through the guidance skill before using any of them as core behaviour.

## Work

1. **Automated audit.** Run the existing accessibility browser tests (`pnpm test:e2e`) against every screen reachable through the mock adapter, including the unofficial notice and takedown page. Record the failures first, then fix.
2. **Keyboard-only play.** Play a full Lobby through every Phase (Lobby, Franchise selection, Auction, Playing XI, League, Eliminators, Awards) with the keyboard only. Check focus order, visible focus, no traps, and that each timed or live change is reachable.
3. **Screen-reader script.** Write a short manual script (one page, in `docs/`) covering each Phase: what is announced, in what order, and how the announcements are paused. Run it with VoiceOver on iOS or macOS and one other reader if available, and record the results.
4. **Reduced motion and pausable announcements.** Check every animation honours `prefers-reduced-motion` with a static replacement, and the pause toggle for live announcements works on every screen that has them.
5. **Performance budgets.** Measure on the mid-range Android profile over 4G: initial JavaScript at or under 150 KB gzipped, LCP under 2.5 s, INP under 200 ms, CLS under 0.1. Use Astro's island directives on each React island as the first lever, choosing the lightest directive that still keeps the screen usable, and confirm against the Astro docs.
6. **Gaps.** Anything not fixed is listed with an owner and a reason.

## Acceptance criteria

- [ ] No WCAG 2.1 AA failures remain on any screen in an automated and a manual keyboard and screen-reader pass
- [ ] Reduced motion and the pausable announcements work on every screen
- [ ] Initial JavaScript is at or under 150 KB gzipped, LCP under 2.5 s, INP under 200 ms and CLS under 0.1 on the mid-range Android profile
- [ ] Every Astro-specific change cites the Astro docs page it came from, and every HTML, CSS or client JavaScript change notes that `modern-web-guidance` was consulted and which plugin version
- [ ] The measured numbers and the tools and profile used are recorded, not just "passes"
- [ ] Remaining gaps, if any, are listed with owners
