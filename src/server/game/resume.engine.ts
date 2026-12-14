/** What a room holds: the oldest and newest delta numbers it still has (`headSeq` is 0 when empty). */
export interface LogRange {
  oldestSeq: number;
  headSeq: number;
}

/** What to send a connecting client: the deltas from a number onward, or a full snapshot. */
export type ResumePlan = { kind: "deltas"; from: number } | { kind: "snapshot" };

/**
 * Decides how to bring a (re)connecting client up to date. It gets exactly the deltas it missed when
 * it can, and a full snapshot when it has no history, is ahead of the room, or missed deltas that were trimmed.
 *
 * @param input - The room's delta range and the last delta number the client saw (if any).
 * @returns Either "send deltas from this number" or "send a snapshot".
 */
export function planResume(input: LogRange & { lastSeq: number | undefined }): ResumePlan {
  const { oldestSeq, headSeq, lastSeq } = input;
  if (lastSeq === undefined || lastSeq > headSeq || lastSeq < oldestSeq - 1) {
    return { kind: "snapshot" };
  }
  return { kind: "deltas", from: lastSeq + 1 };
}
