# 26: Pinned dependencies and release-age policy

**What to build:** The rules in ADR 0007: exact npm pins, Actions pinned by commit SHA, a 7-day release-age wait in pnpm and Dependabot, everything at its latest stable version, and the six open Dependabot PRs replaced by one change.

**Blocked by:**
- 25: CI quality gates and file naming convention

**Status:** done

**Parent:** the spec in the same folder.

- [x] No `^` or `~` in `package.json`; every Action pinned to a commit SHA with its release in a comment; the CI image pinned by digest
- [x] `pnpm-workspace.yaml` sets `minimumReleaseAge` to 7 days plus trust, exotic-subdependency and build-script settings; Dependabot has a 7-day cooldown
- [x] Every dependency is at its latest stable version, TypeScript 7 included, with `astro check` replaced by `pnpm typecheck`
- [x] A test fails on loose ranges, unpinned Actions, missing settings and expired exemptions
- [x] The six Dependabot PRs are closed in favour of this change
