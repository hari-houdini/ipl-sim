import { describe, expect, it } from "vitest";
import { planResume } from "./resume.engine";

describe("resuming a stream after a drop", () => {
  const log = { oldestSeq: 1, headSeq: 10 };

  it("replays exactly what the client missed", () => {
    expect(planResume({ ...log, lastSeq: 7 })).toEqual({ kind: "deltas", from: 8 });
  });

  it("replays nothing when the client is already up to date", () => {
    expect(planResume({ ...log, lastSeq: 10 })).toEqual({ kind: "deltas", from: 11 });
  });

  it("sends a full snapshot to a client with no history", () => {
    expect(planResume({ ...log, lastSeq: undefined })).toEqual({ kind: "snapshot" });
  });

  it("sends a snapshot when the client is ahead of the room (stale or foreign number)", () => {
    expect(planResume({ ...log, lastSeq: 11 })).toEqual({ kind: "snapshot" });
  });

  it("sends a snapshot when the missed deltas were already trimmed away", () => {
    expect(planResume({ oldestSeq: 5, headSeq: 10, lastSeq: 2 })).toEqual({ kind: "snapshot" });
    expect(planResume({ oldestSeq: 5, headSeq: 10, lastSeq: 4 })).toEqual({
      kind: "deltas",
      from: 5,
    });
  });

  it("starts an empty room at the beginning", () => {
    expect(planResume({ oldestSeq: 1, headSeq: 0, lastSeq: 0 })).toEqual({
      kind: "deltas",
      from: 1,
    });
  });
});
