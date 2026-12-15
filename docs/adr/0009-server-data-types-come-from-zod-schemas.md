---
status: accepted
---

# Server data types are inferred from Zod schemas

Every data shape on the server (commands, events, team sheets, results, view models) is defined once as a Zod schema, and its TypeScript type is `z.infer` of that schema, written next to it in the same `.schema.ts` file. We do not hand-write an `interface` or object `type` for data under `src/server/`.

- **Why.** One definition cannot drift from itself: the type and the runtime check are the same thing. Browser code already imports these types with `import type`, so the shape the server validates is the shape the client sees.
- **Inference only, not parsing everywhere.** A schema is parsed at trust boundaries: incoming commands, cookies and headers, the data pack, and the match engine's input (once per match). Values the engine builds itself, such as each delivery event, are not parsed again. The engine plays about 250 deliveries a match and the tests play thousands of matches, so parsing each one would cost time and catch nothing.
- **Exempt: behaviour, not data.** An interface of methods (the Lobby adapter), an object holding functions or live `Map` and `Set` handles (the match context, the random source) is written directly, with a one-line JSDoc saying why it is not a schema. A schema can describe these only awkwardly (`z.custom`, `z.map`) and would add nothing.
- **Cost.** Schemas are a little more verbose than an interface, and the exempt cases need a judgement call. `src/server/` gets a test that fails on a hand-written data type, so the rule does not rely on memory.
- **Not chosen:** parsing every value at every module boundary (slow and redundant inside the engine), and hand-written types kept in step with schemas by convention (they drift).

This changes ADR 0006 slightly: `.types` files stay allowed, but only for browser code and the exempt behaviour types.
