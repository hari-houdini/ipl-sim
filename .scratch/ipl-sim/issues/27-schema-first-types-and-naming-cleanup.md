# 27: Schema-first server types, clear names and no magic numbers

**What to build:** Bring the existing code in line with the rules agreed in ADR 0009 and the "Names and numbers" section of `CLAUDE.md`, with no change in behaviour, before ticket 07 builds on the match types. Work test-first where a new check is added.

**Blocked by:**
- 06: Match engine (done)

**Status:** ready-for-agent

**Parent:** the spec in the same folder.

**Where the work is:** about 60 hand-written types and interfaces across 20 files under `src/server/` (the most in `match/match.types.ts`, `match/match-context.types.ts`, `protocol/protocol.schema.ts`, `data-pack/`, `game/`), and about 80 single-letter names across 15 files (the most in `protocol/lobby-contract.harness.ts`, `data-pack/data-pack.service.ts`, `mock/mock-lobby.adapter.ts`, `match/`).

- [ ] A new test (next to `src/file-naming.test.ts`) fails on any hand-written `interface` or object `type` for data under `src/server/` that is not `z.infer` of a schema, unless it carries a one-line JSDoc saying why it is not a schema (behaviour types only)
- [ ] The same test fails on any single-letter identifier in the code, tests included (`ctx` and `rng` are allowed)
- [ ] Biome's `noMagicNumbers` is on as an error, and every case it reports is fixed with a named constant (tests exempt, numbers in named tables allowed)
- [ ] The inline odds multipliers in `match/ball-outcome.engine.ts` and the remaining bare numbers in `match/` are named
- [ ] Match data (input, team sheets, events, result) is defined as Zod schemas with inferred types, in `.schema.ts` files; `match.types.ts` and `match-context.types.ts` go away or hold only the exempt behaviour types
- [ ] `simulateMatch` parses its input once per match with the schema, in place of the hand-written `checkSide`, and keeps the same error messages
- [ ] Seeded logs and calibration numbers are unchanged (the existing determinism and statistics tests pass without edits to their expected values)
- [ ] Coverage stays at 90% or more, and `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm test:e2e` pass
