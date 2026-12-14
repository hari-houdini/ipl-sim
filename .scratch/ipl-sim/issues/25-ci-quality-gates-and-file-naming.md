# 25: CI quality gates and file naming convention

**What to build:** The checks and rules in ADR 0006. Order: rules docs, CI workflows, file renames, coverage gate. Done before ticket 05.

**Blocked by:**
None

**Status:** done (branch protection must be switched on by the owner in GitHub settings)

**Parent:** the spec in the same folder.

- [x] CI runs Biome, `pnpm typecheck` (`astro check` until ticket 26) and all tests on every PR, with a 90% coverage gate on four metrics and a listed set of exclusions
- [x] An accessibility job runs axe in Chromium (pinned Playwright image) on hydrated pages at phone and desktop widths and under reduced motion
- [x] A security workflow runs `pnpm audit`, dependency review and secret scanning on PRs and weekly
- [x] A ready-gate workflow marks a draft PR ready only when all checks pass, and returns it to draft when a later push fails one
- [x] Every existing file follows the naming convention, tests are co-located, and CI fails on a name that does not
- [x] CLAUDE.md and ADR 0004 reflect the new test location and rules
