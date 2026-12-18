# 0010: Aria snapshots are committed, screenshots stay local

**Status:** accepted

**Context.** The UI redesign changes how every screen looks, but must not change what a screen reader hears. Visual screenshots differ by operating system, font rendering and GPU, so committed screenshots would fail on machines other than the one that wrote them and would bloat the repository.

**Decision.** Aria snapshots (Playwright `toMatchAriaSnapshot`, written inline in the test) are committed and written before the styling of a view, so a styling change alone never alters them. Screenshots are never committed: `e2e/screenshots/` is gitignored. The five-width helper in `e2e/screenshots.harness.ts` writes them at 360, 768, 1280, 1440 and 2560 pixels. Refresh them locally with `pnpm test:screenshots` (set `PW_CHANNEL=chrome` to use your own Chrome). CI skips that test.

**Consequences.** Structure is guarded automatically; appearance is reviewed by a person looking at the local screenshots, at the five widths, before a view is marked done.
