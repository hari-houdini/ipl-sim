# 02: Lobby protocol, mock adapter and contract harness

**What to build:** The single seam between the UI and the game: versioned Zod v4 schemas, defined once and used only on the server side to validate incoming commands and to build per-viewer view models (the browser gets plain TypeScript types inferred from them with type-only imports, never the Zod runtime), for commands (join, Lock, Unlock, bid, set XI, vote to skip, advance, leave) and for per-viewer view-model snapshots followed by numbered deltas, with resume from a last sequence number. A mock adapter implements the protocol on a fake clock and replays one golden Lobby scenario. A contract test suite proves the adapter satisfies the protocol and is written so the real game core can run the same suite later.

**Blocked by:**
None (can start immediately)

**Status:** ready-for-agent

**Parent:** the spec in the same folder.

- [ ] Zod v4 schemas for commands, snapshots and deltas exist in one place and reject malformed messages on the server side
- [ ] The browser bundle contains no Zod runtime (a test fails if it does); client code uses inferred types only
- [ ] The mock adapter replays a scripted golden scenario deterministically on a fake clock
- [ ] A client that reconnects with its last sequence number receives exactly the deltas it missed, in order
- [ ] Contract tests run against the mock adapter and are structured to be reused against another implementation
- [ ] A redaction test proves no snapshot or delta contains a hidden rating or the Lobby seed
