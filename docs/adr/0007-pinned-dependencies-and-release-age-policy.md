---
status: accepted
---

# Pin every dependency exactly and wait 7 days before adopting a release

Most supply-chain attacks are caught within days of a malicious release. So nothing floats and nothing brand new gets installed.

- **Exact pins.** `package.json` lists one exact version per dependency, never `^` or `~`. `savePrefix: ""` makes `pnpm add` save exact versions.
- **Actions by commit SHA.** Every GitHub Action is pinned to the full commit SHA of a release, with the release named in a `# vX.Y.Z` comment. The CI job container is pinned by image digest.
- **Seven-day wait.** `pnpm-workspace.yaml` sets `minimumReleaseAge` to 7 days, `trustPolicy: no-downgrade`, `blockExoticSubdeps` and `strictDepBuilds`. Dependabot waits 7 days too (`cooldown`); its security updates ignore the cooldown.
- **Always the latest stable.** We run the newest stable release of each dependency that has passed the 7-day wait, and Dependabot or a manual bump brings each new release in. If a tool in the chain does not support the newest version of another, that is the only reason to hold back, and it is written down here.
- **Urgent security patch.** Add the exact version to `minimumReleaseAgeExclude` with a comment that links the advisory and the publish date. Once the release is 7 days old pnpm no longer needs the exemption. `src/supply-chain.test.ts` waits a further 7 days of grace, then fails until the entry is removed.
- **Guard test.** `src/supply-chain.test.ts` fails on a `^` or `~` range, an action not pinned to a SHA, an image not pinned by digest, a missing safety setting, an exemption without a publish date and a stale exemption. CI also checks that the pinned container digest is the one the registry serves for the installed Playwright version.

When this was adopted several versions already in use (the Astro 7.5.1 family, Biome 2.6.11, jsdom, Playwright) were under 7 days old. They are exempted by exact version with their publish dates. The earliest can be removed from 2026-12-15 and the last by 2026-12-21; the test starts failing a week after each. This is an adoption exemption, not an urgent security patch, and the same list serves both.

**TypeScript 7 and `astro check`.** TypeScript 7 is the latest stable version, and `@astrojs/check` supports only TypeScript 5 and 6. We took TypeScript 7 and replaced `astro check` with `pnpm typecheck` (`astro sync && tsc --noEmit`). This type-checks every `.ts` and `.tsx` file, including the generated Astro types, but not the frontmatter inside `.astro` files. Add `.astro` checking back when `@astrojs/check` supports TypeScript 7.
