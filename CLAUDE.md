# IPL Sim: instructions for agents

Read `CONTEXT.md` for the domain language and `docs/adr/` for decisions before changing anything. The spec and tickets are in `.scratch/ipl-sim/`.

## Tooling

- Use **pnpm**, never npm or yarn. The `packageManager` field pins the version. If a bare `pnpm` command fails on your machine, run it through `npx pnpm@<version>`.
- Lint and format with **Biome v2**: `pnpm lint` to check, `pnpm format` to fix. Do not add ESLint or Prettier.
- Typecheck with `pnpm exec astro check`. It needs TypeScript 6, so do not upgrade TypeScript past 6.
- Test with `pnpm test`. Tests go through public interfaces only (HTTP, the Lobby protocol, the match engine). See ADR 0004.
- Build scripts of dependencies are blocked by default. Approve one only if the install needs it (currently only `workerd`), in `pnpm-workspace.yaml`.

## Validation and view models

- Use **Zod v4** (`zod`) for every piece of code that runs only on the server: validating incoming commands, parsing cookies and headers, and converting server data into view models.
- **Never import Zod from code that ships to the browser** (React islands, client scripts). Client code uses TypeScript types inferred from the schemas through `import type`. Keep server-only modules under `src/server/`.
- Hidden ratings and the Lobby seed must never appear in a view model (ADR 0002).
