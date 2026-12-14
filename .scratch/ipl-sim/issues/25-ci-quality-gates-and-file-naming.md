# 25: CI quality gates and file naming convention

**What to build:** The checks and rules in ADR 0006. Order: rules docs, CI workflows, file renames, coverage gate. Done before ticket 05.

**Blocked by:**
None

**Status:** ready-for-agent

**Parent:** the spec in the same folder.

- [ ] CI runs Biome, `astro check` and all tests on every PR, with a 90% coverage gate on four metrics and a listed set of exclusions
- [ ] An accessibility job runs axe in Chromium (pinned Playwright image) on hydrated pages at phone and desktop widths and under reduced motion
- [ ] A security workflow runs `pnpm audit`, dependency review and secret scanning on PRs and weekly
- [ ] A ready-gate workflow marks a draft PR ready only when all checks pass, and returns it to draft when a later push fails one
- [ ] Every existing file follows the naming convention, tests are co-located, and CI fails on a name that does not
- [ ] CLAUDE.md and ADR 0004 reflect the new test location and rules
