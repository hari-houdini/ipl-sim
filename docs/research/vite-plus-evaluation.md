# Vite+ evaluation (ipl-sim)

> **Snapshot.** Written on 2026-12-13, before ticket 26 pinned every dependency exactly, moved to TypeScript 7 and replaced `astro check` with `pnpm typecheck` (ADR 0007). Version ranges and `astro check` mentions below describe that earlier state.

Research date: 2026-12-13. All "accessed" dates are 2026-12-13. Facts come from the Vite+ docs site, the `voidzero-dev/vite-plus` repo (README, `docs/guide/*.md` on `main`, issues, GitHub API), the npm registry and the VoidZero 1.0 post. Repo facts come from files in this checkout. Anything inferred rather than read from a source is labelled **Inference**; gaps are under "Uncertainties".

## Summary and recommendation

**Not now; revisit later. Do not migrate.** Vite+ is real, MIT-licensed, free and 1.x (1.0.0 on 2026-09-28, 1.10.0 on 2026-12-09), and it is version-compatible with this repo's Vite and Vitest. But its headline value (one CLI that runs Vite, Oxlint, Oxfmt, type-check and Vite Task) lands mostly on things this repo has deliberately done differently. Astro owns the dev/build entry points, Biome owns lint/format, and `astro check` owns type-checking of `.astro` files. Vite+ documents no Astro support, and its own tracker has an open request titled "Better Nuxt/Astro integration" since 2026-05-01. The only part that would apply cleanly is `vp test` (same Vitest 5.1.2 we already use), which saves nothing. A full migration would also rewrite the CLAUDE.md tooling rules and add an install step for contributors. The cost is real and the benefit for a small single-package repo is marginal.

## Verdict table

| Question | Verdict | One-line reason |
|---|---|---|
| Is Vite+ stable and free? | **Yes** | 1.x since 2026-09-28, MIT, no paid tier mentioned anywhere I read. |
| Version-compatible with Astro 7.5.1 / adapter 15.0.0? | **Yes on paper** | Bundled Vite 8.4.2 satisfies both `^8.4.2` ranges; bundled Vitest 5.1.2 equals ours. |
| Documented support for Astro? | **No** | Docs name React/Vue/Svelte/"Vite-based frameworks"; Astro appears only in an open integration issue. |
| `vp dev` / `vp build` usable instead of `astro dev` / `astro build`? | **No** | They launch plain Vite, not Astro. Scripts would stay `astro ...`. |
| Replaces Biome? | **Would conflict, optionally** | `vp check` is Oxlint + Oxfmt. Biome is not mentioned; it can only stay as a separate tool. |
| Replaces `astro check`? | **No** | `vp check` type-checks via Oxlint's type-aware path; `.astro` files are not mentioned. |
| Replaces pnpm? | **No** | It selects and launches pnpm, honouring `packageManager`. |
| Real advantages for this repo | **Small** | Single package, one dev, no CI yet; the main wins (task cache, monorepo, remote cache) do not apply. |
| Fit for zero-cost OSS | **Fine on cost** | Licence and price are not a problem; maturity and lock-in are. |
| Recommendation | **Later (not now)** | Revisit when Astro support is documented and the conditions below hold. |

## 1. What Vite+ is today

**Verified facts**

- A unified toolchain with one `vp` CLI plus one npm package, `vite-plus`. It bundles Vite, Rolldown, Vitest, Oxlint, Oxfmt, a type checker, tsdown (`vp pack`) and Vite Task (`vp run`, cached task runner). Configuration is a single `vite.config.ts`. Sources: https://viteplus.dev/ and https://viteplus.dev/guide/ (accessed 2026-12-13); https://github.com/voidzero-dev/vite-plus (README, accessed 2026-12-13).
- Commands seen in docs: `vp create`, `vp migrate`, `vp install/add/remove`, `vp env`, `vp dev`, `vp check`, `vp lint`, `vp fmt`, `vp test`, `vp build`, `vp run`, `vp pack`, `vp staged`, `vpx`. Source: https://viteplus.dev/guide/ (accessed 2026-12-13).
- Two parts: a global `vp` binary (manages Node and package managers; installed by `curl -fsSL https://vite.plus | bash`, Homebrew, or a Windows installer) and the project-local `vite-plus` npm package, which contains a local `vp` and the toolchain. The local package "requires an existing Node.js runtime and package manager". Sources: https://viteplus.dev/guide/ ; https://raw.githubusercontent.com/voidzero-dev/vite-plus/main/docs/guide/local-cli.md (accessed 2026-12-13).
- Versions (npm registry, https://registry.npmjs.org/vite-plus, accessed 2026-12-13): `latest` = 1.10.0 (published 2026-12-09). Release timeline: 1.0.0-rc.0 on 2026-09-22, 1.0.0 on 2026-09-28, then 1.1.0 (10-07), 1.2.0 (10-14), 1.3.0 (10-16), 1.4.0 (10-23), 1.5.0 (11-04), 1.5.1 (11-09), 1.6.0 (11-11), 1.7.0 (11-17), 1.8.0 (11-24), 1.9.0 (12-03), 1.10.0 (12-09). That is roughly one minor release a week. An `alpha` dist-tag still points at 0.1.21-alpha.7.
- Maturity: VoidZero's 1.0 post (2026-09-28) calls it a stable 1.0 but says it is "far from feature-complete", and lists remote caching, deeper monorepo diagnostics, `vp release` and `vp docs` as planned. Source: https://voidzero.dev/posts/announcing-vite-plus-1-0 (accessed 2026-12-13, via page summary).
- The Q4 2026 roadmap issue (progress as of 2026-12-02) shows "5 of 12 roadmap tasks complete" and remote caching still open with CI support described as experimental. Source: https://github.com/voidzero-dev/vite-plus/issues/3277 (accessed 2026-12-13).
- Repo activity: created 2025-03-06, last push 2026-12-13, about 6.8k stars, 159 open issues/PRs per the GitHub API (accessed 2026-12-13): https://github.com/voidzero-dev/vite-plus.
- `vite-plus@1.10.0` dependencies (npm registry, 2026-12-13): `vite` = `npm:@voidzero-dev/vite-plus-core@8.4.2000`, `vitest` = `5.1.2` (exact), `oxlint` 1.97.0, `oxfmt` 0.82.0, `tsrs` 7.1.0-rc.1, Node engines `^22.18.0 || ^24.11.0 || >=26.0.0`. Prebuilt binaries: Tier 1 Linux x64/arm64 glibc, macOS x64/arm64, Windows x64; install fails if no binary exists for the platform (https://viteplus.dev/guide/).

## 2. Licence and pricing

**Verified**

- MIT. `LICENSE` reads "MIT License, Copyright (c) 2026-present, VoidZero Inc."; the npm `license` field for 1.10.0 is `MIT`; GitHub API reports `mit`. Sources: https://raw.githubusercontent.com/voidzero-dev/vite-plus/main/LICENSE ; https://registry.npmjs.org/vite-plus/latest (both accessed 2026-12-13).
- The homepage says "Free and open source under the MIT license"; the 1.0 post says free; neither mentions a paid tier. Sources: https://viteplus.dev/ ; https://voidzero.dev/posts/announcing-vite-plus-1-0 (accessed 2026-12-13).
- Contributors: no CLA or contributor terms were read (the issue template links a CONTRIBUTING.md; I did not open it). See Uncertainties.
- Remote caching exists as a documented feature (guide page `remote-caching.md`) and the roadmap says VoidZero's own docs build uses a Cloudflare Workers backend. I did not establish whether a hosted remote cache will be paid. **Not verified**.

## 3. How it manages Node and the package manager; migration path

**Verified**

- `vp env` manages the Node.js runtime and one package manager (npm, pnpm, Yarn or Bun) separately, via shims for `node`, `npm`, `pnpm`, `yarn`, `bun`. Managed mode is on by default; `vp env off` switches to system-first. Source: https://raw.githubusercontent.com/voidzero-dev/vite-plus/main/docs/guide/env.md and https://viteplus.dev/guide/env (accessed 2026-12-13).
- Package-manager selection order: explicit override, `VP_PACKAGE_MANAGER`, the top-level **`packageManager` field**, `devEngines.packageManager`, then lockfiles/config. Node version order: `.node-version` first, then `devEngines.runtime`, `engines.node`, `.nvmrc`. So Vite+ respects `pnpm@12.29.0` and does not replace pnpm. Source: same env guide.
- pnpm caveat: pnpm 11+ has its own version/runtime management that can fight Vite+; the docs tell you to set `runtimeOnFail: ignore` and `pmOnFail: ignore` in `pnpm-workspace.yaml` if you want Vite+ to control versions. Source: env.md (above). Pnpm 12 is exercised by Vite+'s own tracker (issue 2690 about pnpm 12 on Windows, closed), but I found no statement of pnpm 12 support in the docs.
- **The global CLI is optional.** Contributors can run package.json scripts that call `vp` without installing it; the docs recommend such scripts for open-source projects. Source: https://raw.githubusercontent.com/voidzero-dev/vite-plus/main/docs/guide/local-cli.md (accessed 2026-12-13).
- Manual installation (what `vp migrate` automates) adds `vite-plus` as a dev dependency and adds overrides in `pnpm-workspace.yaml`: `vite@*: npm:@voidzero-dev/vite-plus-core@<ver>` and `vitest@*: <ver>`. That is, **every package in the tree that imports `vite` (Astro, the Cloudflare adapter, `@astrojs/react`) would be resolved to VoidZero's fork/build of Vite**, not upstream Vite. Source: local-cli.md.
- `vp migrate` (https://raw.githubusercontent.com/voidzero-dev/vite-plus/main/docs/guide/migrate.md and `migrate-rules.md`, accessed 2026-12-13): requires Vite 7+ and Vitest 4+ already; "Most projects will require further manual adjustments"; merges tool configs into `vite.config.ts`; rewrites scripts and imports to the Vite+ surface; formats the project; updates the lockfile via install. `--full` also converts ESLint, Prettier, tsup, git hooks, editor config, agent files. Migration shows its plan first and is idempotent. Per issue 2546 (closed 2026-08-23), the first-party/third-party configs it migrates are Vite, Vitest, tsdown, Oxlint, Oxfmt, ESLint, Prettier and tsup; a Biome warning was considered and the author said it would probably be dropped.
- Biome is not mentioned in the migration or check guides (page summaries, accessed 2026-12-13). **Inference:** `vp migrate` would leave `biome.json` and the Biome dependency alone.

## 4. Fit with this repo

Repo facts read from this checkout: `package.json` (astro ^7.5.1, @astrojs/cloudflare ^15.0.0, @astrojs/react ^7.1.10, vitest ^5.1.2, @biomejs/biome 2.6.11, typescript ^6.0.3, `packageManager: pnpm@12.29.0`, scripts `astro dev/build/preview/check`, `vitest run`, `biome check`), `astro.config.mjs` (cloudflare adapter, react, CSP), `vitest.config.ts`, `tests/global-setup.ts` (calls Astro's `build()` and `preview()` before tests), `pnpm-workspace.yaml` (`allowBuilds: workerd`), and `biome.json`. There is no `.github/workflows` directory, so no CI yet. Installed locally: vite 8.4.2, rolldown 1.4.0, vitest 5.1.2, Node 26.13.1.

### (a) Astro and the Cloudflare adapter

- Version fit (**verified from npm registry, 2026-12-13**): `astro@7.5.1` depends on `vite ^8.4.2`; `@astrojs/cloudflare@15.0.0` depends on `vite ^8.4.2` and `@cloudflare/vite-plugin ^2.0.3`; `vite-plus@1.10.0` pins Vite via core `8.4.2000` (core version encodes Vite 8.4.2, per local-cli.md). `8.4.2000` satisfies `^8.4.2` under semver, and Vite+ roadmap item "Align the core version with Vite" (done in 1.7.0) exists precisely so peer ranges pass. **Inference:** the override would install and resolve cleanly today, but Astro and the adapter pin Vite on their own cadence; every Astro minor that bumps Vite past what Vite+ bundles would produce peer warnings or force a wait for a new `vite-plus` release (about weekly, so likely short).
- Product fit (**not documented**): the docs list no Astro support. Issue 1506 "Better Nuxt/Astro integration" (open since 2026-05-01) says the two "provide two different interfaces that don't talk to each other": Astro config cannot carry Vite+ config, and `vp dev`/`vp build` do not call the framework's commands. A maintainer replied that bare `vp dev` under Nuxt only prompts you to run `vpr dev`. PR/issue 3104 "suggest framework commands for bare vp dev" is still open (updated 2026-12-13). Source: https://github.com/voidzero-dev/vite-plus/issues/1506 (accessed 2026-12-13).
- **Inference:** Astro builds its own Vite config and does not read a root `vite.config.ts`, so Vite+'s single `vite.config.ts` would hold only `lint`, `fmt`, `check`, `run` and test settings, not the app's Vite config. `astro dev`, `astro build`, `astro preview` and the Workerd/Cloudflare plugin stay as they are. `tests/global-setup.ts` uses Astro's JS API, which Vite+ does not touch.
- Cloudflare-specific: no Vite+ docs or issues I read cover `@cloudflare/vite-plugin` or Workers. The GitHub issue search for "cloudflare" returned only unrelated commits. **Not verified** whether the adapter's `@cloudflare/vite-plugin` has any peer or runtime conflict with the aliased Vite (it should not, same major).

### (b) Replace or conflict with Biome, pnpm, Vitest, `astro check`

| Tool | Effect | Basis |
|---|---|---|
| pnpm 12.29.0 | Kept; `vp` launches it and honours `packageManager`. Optional `pmOnFail: ignore` setting if you want Vite+ to control the version. | Verified (env guide). |
| Biome 2.6.11 | Can stay. `vp check`/`vp lint`/`vp fmt` would be Oxlint/Oxfmt, a second lint/format stack unless `check` is configured off (`check: { fmt: false }` and `--no-lint` are documented). Using both would duplicate rules and styles; the Oxlint/Biome rule sets and formats differ. | Verified (check guide) + Inference. |
| Vitest 5 | Same version (5.1.2). `vp test` runs the bundled copy; the `vitest` override pins it. `vitest.config.ts` would be merged into `vite.config.ts` by migrate (tests import from `vite-plus/test` after rewrite). Global setup via Astro API should work unchanged. | Verified (versions), Inference (global setup). |
| `astro check` / `@astrojs/check` | Not replaced. `vp check` type-checks via Oxlint's type-aware path ("tsrs"), only when `lint.options.typeAware` and `typeCheck` are on; `.astro` is not mentioned. TypeScript 6 stays for the Astro language server. | Verified (check guide: no `.astro` mention); Inference (cannot replace). |
| ESLint / Prettier | None here, and CLAUDE.md forbids them; `vp migrate --full` would otherwise convert them. | Verified. |
| Zod / React islands | Unaffected. | Inference. |

### (c) Advantages versus costs

**Advantages (real but small here)**

- One entry point for `check`/`test`/`build`/`run` and a task cache for custom tasks. This repo has about 9 scripts and one package; Vite Task's value is mostly for monorepos (guide pages on caching are about `vp run`). **Inference.**
- Speed claims (10-100x for Rust tools; `vp check` 2x over separate lint plus type-check) are VoidZero's own, unverified (https://viteplus.dev/guide/why, accessed 2026-12-13). Biome is already a Rust tool, so the lint/format gain is small.
- Node/tool version management through `.node-version` and `vp env`. Useful, but already covered by `engines`/Corepack-style pinning and pnpm 12's own handling. Vite+ itself says pnpm and Vite+ can conflict here.
- Single `vite.config.ts` for Vite+-managed tools. Does not include Astro's config (see (a)).

**Costs and risks**

- Maturity: 1.0 only 11 weeks old; weekly minors; "far from feature-complete"; 159 open issues/PRs. Astro integration is an open feature request.
- Supply chain / lock-in: `vite` becomes a VoidZero-built alias (`@voidzero-dev/vite-plus-core`) for the whole tree, including Astro and the adapter. Tied to VoidZero's release lag behind Vite. A bug in Astro on stock Vite would not be directly reproducible by Astro maintainers. **Inference.**
- Contributors: global `vp` optional if scripts call `vp`, but then `package.json` scripts and docs diverge from `astro ...`. Windows installer is unsigned (guide page). Platforms without a prebuilt binary (e.g. some musl) fail to install.
- Conflict surface: pnpm 11+ `pmOnFail` and `runtimeOnFail` interplay, needing extra `pnpm-workspace.yaml` settings next to the existing `allowBuilds: workerd`.
- CLAUDE.md rewrites required if adopted: the Tooling section (pnpm/Biome/Vitest/`astro check` lines), "Do not add ESLint and Prettier" (would need a stance on Oxlint/Oxfmt vs Biome), the build-script approvals note, and likely ADR 0004's "tests go through public interfaces" is unaffected. A new ADR would be needed. The `docs`-excluded Biome config would map to an Oxfmt ignore list.
- CI: none exists yet, so this is not a migration cost, but any future workflow would use `setup-vp` pinned to an exact version (the README says not to use the `v1` tag).
- Dependency bots: Vite+ docs warn Renovate/Dependabot can bump `vite-plus`, the `vite` alias and the `vitest` pin independently and break installs (issue 2356 cited in local-cli.md).

### (d) Fit for a zero-cost open-source project

- Cost and licence: no issue (MIT, free, no paid tier found).
- Governance: a single company (VoidZero Inc.) owns it; the repo is public and active. No contributor agreement was read.
- Operational fit: a tiny repo with a deliberate, documented minimal toolchain does not gain much; the main risk is spending time on an integration that upstream has not designed for Astro.

## 5. Recommendation

**Later, not now.** Stay on the current stack (pnpm, Biome, Vitest, `astro check`, Astro's own CLI).

Conditions that would change this to "adopt":

1. Vite+ documents Astro support (a guide section or CI-tested example), or issue 1506 / PR 3104 ship, so `vp dev`/`vp build` call Astro's commands or Astro config can host Vite+ settings.
2. An Astro 7 + `@astrojs/cloudflare` 15 project (with the Workers runtime) is shown building and previewing under the Vite+ overrides, by Vite+ CI or a credible third-party report, and we confirm it with a throwaway-branch trial.
3. `vp check` handles `.astro` files, or we decide to drop `.astro` type checking from the gate (unlikely) and keep `astro check` separately.
4. A concrete need appears that Vite+ solves and we do not: a monorepo (for example splitting the game Worker into its own package), task caching in CI that is slow enough to matter, or Node-version drift among contributors.
5. A decision to prefer Oxlint/Oxfmt over Biome, recorded in an ADR, with a plan for the rule differences (Biome 2 and Oxc are not rule-compatible).
6. Remote caching (if wanted) leaves "experimental" and its terms are clear for free-tier use.
7. Vite+ has passed several months without breaking-change migrations, for example no `vp migrate`-required config changes across about four minor releases (it already needed tsdown option rewrites and cache config moves in recent rules).

Cheap hedge now: none required. The existing Vitest 5.1.2 matches the Vite+ bundle, so adopting `vp test` later would not be a version jump.

## 6. Hypothetical migration outline (only if adopted; do not execute)

1. Create a throwaway branch; keep `pnpm-lock.yaml` for comparison. Run `pnpm test`, `pnpm lint`, `pnpm exec astro check` and `pnpm build` first to record a baseline (including test count and build output size).
2. Install the global CLI (or only `pnpm add -D vite-plus` for the local one). Run `vp migrate` interactively and read its plan; do not accept ESLint/Prettier/hook conversion (none exist here). Alternatively apply the manual steps: `vite-plus` dev dep and the two `pnpm-workspace.yaml` overrides (`vite@*` alias, `vitest@*` pin).
3. Decide Biome vs Oxlint/Oxfmt. Default plan: keep Biome, set `check: { lint: false, fmt: false }` (or avoid `vp check` entirely); keep `astro check` in scripts.
4. Leave `astro dev/build/preview` scripts in place. Do not use bare `vp dev`/`vp build` (they start plain Vite). Optionally route scripts through `vp run`.
5. Move `vitest.config.ts` into `vite.config.ts` only if you want one config file; confirm that `tests/global-setup.ts` still imports Astro's `build`/`preview` and that tests still hit Workerd. Otherwise leave `vitest.config.ts` alone.
6. Add `pmOnFail: ignore` / `runtimeOnFail: ignore` to `pnpm-workspace.yaml` only if you want Vite+ to control pnpm/Node versions; add `.node-version`.
7. Verify: clean install (`rm -rf node_modules`), `pnpm ls vite vitest` shows only the Vite+ aliases and no duplicate Vite, `pnpm test` passes with the same test count, `astro check` clean, `pnpm build` output matches (diff the `dist` listing and Worker bundle size), `pnpm preview` serves under Workerd, CSP hashes still injected, Biome `lint` unchanged, no new peer warnings, and `git status` shows no stray files.
8. Update CLAUDE.md (Tooling section), add an ADR, and add a CI workflow using `setup-vp` pinned to an exact version.
9. Roll back if any of the checks fail; the overrides are the only repo-wide change, so reverting them and `vite-plus` restores the state.

## Uncertainties

- I did not run `vp migrate` or install Vite+ in this repo (read-only task), so every compatibility statement about Astro/Cloudflare is **inference from version ranges and docs**, not a tested result.
- The docs I read (homepage, guide index, why, check, env, migrate, local-cli, migrate-rules) do not mention Astro, Biome, `.astro` files or Cloudflare Workers. Absence of mention is not proof of non-support.
- Some pages were read through a summarising fetch tool, not raw text: homepage, README, `check`, `why`, `migrate`, `env` (the raw `env.md`, `local-cli.md`, `migrate-rules.md` were read directly). Quotes and claims there should be re-checked before relying on exact wording.
- The VoidZero 1.0 post was read by summary only; the "far from feature-complete" and "planned" lists are from that summary.
- Whether remote caching will be a paid hosted product is unknown. Contributor/CLA terms were not read (CONTRIBUTING.md not opened).
- Compatibility of Vite+ with pnpm 12.29.0 specifically is not stated; only pnpm 11+ behaviour and a closed pnpm 12 issue were seen.
- I did not verify whether `@cloudflare/vite-plugin` 2.x or `@astrojs/react`'s plugin declare a `vite` peer that would warn under the alias, or how Astro's own `vite` peer/override behaves with `8.4.2000`.
- The 10-100x and 2x speed claims are VoidZero's own and untested here.
- Some of the weekly-cadence and "11 weeks old" figures are computed from npm publish timestamps, not from release notes.

## Sources (all accessed 2026-12-13)

- https://viteplus.dev/ , https://viteplus.dev/guide/ , https://viteplus.dev/guide/why , https://viteplus.dev/guide/check , https://viteplus.dev/guide/env , https://viteplus.dev/guide/migrate
- https://github.com/voidzero-dev/vite-plus (README, LICENSE, releases API: v1.10.0 published 2026-12-09)
- https://raw.githubusercontent.com/voidzero-dev/vite-plus/main/docs/guide/env.md , `local-cli.md` , `migrate-rules.md`
- https://github.com/voidzero-dev/vite-plus/issues/1506 , /2546 , /3277
- https://registry.npmjs.org/vite-plus and `/latest` (1.10.0); https://registry.npmjs.org/astro (7.5.1), `@astrojs/cloudflare` (15.0.0), `@astrojs/react` (7.1.10)
- https://voidzero.dev/posts/announcing-vite-plus-1-0 (2026-09-28)
- Repo files: `package.json`, `astro.config.mjs`, `vitest.config.ts`, `biome.json`, `pnpm-workspace.yaml`, `tests/global-setup.ts`, `CLAUDE.md`, `docs/adr/*`, `docs/research/stack-and-hosting.md`
