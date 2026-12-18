# IPL Sim: instructions for agents

Read `CONTEXT.md` for the domain language and `docs/adr/` for decisions before changing anything. The spec and tickets are in `.scratch/ipl-sim/`.

## Tooling

- Use **pnpm**, never npm or yarn. The `packageManager` field pins the version. If a bare `pnpm` command fails on your machine, run it through `npx pnpm@<version>`.
- Lint and format with **Biome v2**: `pnpm lint` to check, `pnpm format` to fix. Do not add ESLint or Prettier.
- Typecheck with `pnpm typecheck`. It covers `.ts` and `.tsx` but not the frontmatter in `.astro` files (see ADR 0007).
- Pin every dependency to an exact version (no `^` or `~`) and every GitHub Action to a full commit SHA with a `# vX.Y.Z` comment. Use the latest stable release that is at least 7 days old; `minimumReleaseAgeExclude` lists exact `name@version` entries, each with its publish date (and an advisory link for urgent security patches); remove an entry once its release is 7 days old. See ADR 0007.
- Test with `pnpm test`. Tests go through public interfaces only (HTTP, the Lobby protocol, the match engine). See ADR 0004.
- Build every ticket test first with `/mattpocock-skills:tdd`, starting from the expected use cases.
- Coverage must stay at 90% or more (lines, branches, functions, statements). Put logic in plain `.ts` modules so tests can reach it.
- Browser tests (accessibility, end to end) live in `e2e/` and run with `pnpm test:e2e` (set `PW_CHANNEL=chrome` to use your own Chrome). Name files `<domain>.<subtype?>.<type>.<extension>` and co-locate `.test.ts` files; no barrel files. See ADR 0006 for the allowed types.
- Open PRs as drafts (`gh pr create --draft`). CI marks a PR ready only when every check passes. Run `pnpm audit` before adding dependencies.
- Build scripts of dependencies are blocked by default. Approve one only if the install needs it (currently only `workerd`), in `pnpm-workspace.yaml`.

## Design and browser support

- **WCAG 2.2 AA** is the accessibility target (it supersedes the 2.1 targets in ticket 04). Text must meet contrast against the worst-case glass backdrop, and glass falls back to an opaque surface without `backdrop-filter`, under reduced transparency, more contrast and forced colours.
- **Browser support** is `"> 0.2%, not dead"`, set once in `package.json` under `browserslist` and used for the CSS build targets. Newer features are enhancements with a working fallback.
- **Fonts** (Barlow Condensed, Barlow, Lora) load only through Astro's Fonts API from the pinned Fontsource packages, with remote fetching off. Never add a font from a CDN.
- **Motion is CSS only**: no three.js, WebGL or animation library. Components animate `transform` and `opacity`; every animation has a static replacement under reduced motion and under the shell's Pause motion toggle.
- **Grounding exemption:** Modern Web Guidance (`pnpm dlx modern-web-guidance@latest`) is run through `dlx` and never added to the project, so the pin and release-age rules do not apply to it. Astro questions go through the Astro docs connector first.
- **Snapshots:** aria snapshots are committed; screenshots are gitignored and local only (ADR 0010).

## Validation and view models

- Use **Zod v4** (`zod`) for every piece of code that runs only on the server: validating incoming commands, parsing cookies and headers, and converting server data into view models.
- **Never import Zod from code that ships to the browser** (React islands, client scripts). Client code uses TypeScript types inferred from the schemas through `import type`. Keep server-only modules under `src/server/`.
- Hidden ratings and the Lobby seed must never appear in a view model (ADR 0002).
- **Server data types come from Zod schemas.** In `src/server/`, never write an `interface` or an object `type` for data (a command, event, team sheet, result, view model). Write the schema, then `export type Player = z.infer<typeof PlayerSchema>;` next to it in the same `.schema.ts` file. Parse a schema at trust boundaries (incoming commands, cookies, headers, data packs, the match engine's input), not on every internal call. See ADR 0009.
- **Exempt:** types that describe behaviour or hold live runtime handles (an interface of methods such as the Lobby adapter, an object holding functions or a `Map` or `Set`). Write these directly, with a one-line JSDoc saying why they are not a schema. Test harness types follow the same rule.
- `.types` files are for browser code and for those exempt behaviour types. A data shape under `src/server/` belongs in a `.schema.ts` file.

## Names and numbers

- **No ambiguous names.** Never use a single-letter name (`i`, `x`, `d`, `p`, `a`, `b`), including short callback parameters: write `(player) => player.bowling`, not `(p) => p.bowling`. Name a variable for what it holds. The common abbreviations `ctx` and `rng` are allowed. Applies to all code, tests included.
- **No magic numbers.** A number in logic gets a named constant that says what it means. `0` and `1` are fine. A number is fine as the value of a named `const` or as a field in a named table (the table's name is the explanation). Expected values in tests are exempt.

## Documentation

- **Every function, method and class gets a JSDoc comment.** This includes exported constants such as schemas, type aliases and test helpers. The `it(...)` and `describe(...)` callbacks inside tests are exempt, because their names already say what they check.
- Write the description for a non-technical reader: one or two short sentences in plain words. If the code uses an engineering term (middleware, hydration, delta, schema, sequence number), keep the term and make the sentence around it clear.
- Use the relevant tags: `@param` (what each input means), `@returns`, `@throws` when it can throw, `@example` when it helps, `@implements` or `@extends` for classes, and `@type` where the type is not obvious. Do not repeat TypeScript types in the tags unless the file is plain JavaScript.
- Update the comment in the same change as the code.
