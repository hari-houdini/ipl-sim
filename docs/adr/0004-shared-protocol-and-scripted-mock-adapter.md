---
status: accepted
---

# Build the UI against a shared protocol and a scripted mock adapter

The UI talks to the server only through versioned view-model snapshots and numbered deltas defined by shared schemas. Until a backend exists, a mock adapter speaks the same protocol and plays deterministic "golden lobby" scenarios on a fake clock. Contract tests (the shared harness in `src/server/protocol/lobby-contract.harness.ts`, run next to each adapter) later prove that the real server satisfies the same schemas.

This lets us do test-first UI work now without a backend, at the cost of designing the protocol early.
