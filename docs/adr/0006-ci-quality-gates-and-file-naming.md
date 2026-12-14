---
status: accepted
---

# CI quality gates, a draft-to-ready gate and one file naming convention

Every change goes through the same automated checks before a person is asked to review it.

**Checks.** Biome, `astro check` and every kind of test (unit, component, integration, contract, end to end) run in CI, with a 90% coverage gate on lines, branches, functions and statements. Accessibility runs in CI too: axe inside real Chromium, on hydrated pages, at phone and desktop widths and under reduced motion. `pnpm audit` (high severity and above), dependency review and secret scanning run on every PR and weekly.

**Coverage.** Coverage is measured in-process by Vitest. Code that only runs inside the built Worker is reached through HTTP tests and does not count, so logic lives in plain `.ts` modules that tests call directly. `.astro` templates and config files are excluded from the denominator in one explicit list; changing that list needs a stated reason in the PR.

**Draft to ready.** PRs open as drafts. A workflow marks a PR ready for review only when all CI and security checks pass, and returns it to draft if a later push fails any of them. Branch protection requires the same checks to merge.

**Browser job.** The browser job runs inside the official Playwright container image, pinned to the same version as `@playwright/test`, with Chromium only, and is skipped when a PR changes no code, tests or lockfile. Other jobs run on plain Node with a cached pnpm store.

**TDD.** Every ticket is built test first with `/mattpocock-skills:tdd`, starting from the expected use cases, through public interfaces (ADR 0004).

**File naming.** Files are named `<domain>.<subtype?>.<type>.<extension>`; cross-domain files are `global.<type>.<extension>`. Allowed types: `.element`, `.component` (React island), `.page` and `.layout` (Astro), `.template`, `.module`, `.types`, `.const`, `.schema` (Zod), `.service`, `.adapter`, `.engine`, `.animation`, `.plugin`, `.worker`, `.config`, `.test`. Tests sit next to the code they cover. Astro route files keep the name the route needs. No barrel files unless unavoidable. CI enforces the pattern.

The convention was written for a Bun web-component project; the extra suffixes adapt it to Astro, React and Zod rather than dropping those tools.
