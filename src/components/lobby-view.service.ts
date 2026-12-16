import type { Delta, Snapshot } from "../server/protocol/protocol.schema";

/**
 * Brings a snapshot up to date by applying the events that came after it, in order.
 *
 * @param snapshot - The Lobby as last seen.
 * @param deltas - The events received since, oldest first.
 * @returns The updated snapshot, or null when an event is missing from the sequence (ask for a fresh snapshot).
 */
export function applyDeltas(snapshot: Snapshot, deltas: Delta[]): Snapshot | null {
  let current = snapshot;
  for (const delta of deltas) {
    if (delta.seq <= current.seq) continue;
    if (delta.seq !== current.seq + 1) return null;
    current = { ...applyOne(current, delta), seq: delta.seq };
  }
  return current;
}

/**
 * Applies one event to a snapshot.
 *
 * @param snapshot - The Lobby before the event.
 * @param delta - The event.
 * @returns The Lobby after the event (its sequence number is set by the caller).
 */
function applyOne(snapshot: Snapshot, delta: Delta): Snapshot {
  const { participants } = snapshot;
  switch (delta.type) {
    case "joined":
      return { ...snapshot, participants: [...participants, delta.participant] };
    case "left":
    case "removed":
      return { ...snapshot, participants: participants.filter((person) => person.id !== delta.id) };
    case "botTookOver":
      return {
        ...snapshot,
        participants: participants.map((person) =>
          person.id === delta.id ? { ...person, isBot: true } : person,
        ),
      };
    case "adminChanged":
      return {
        ...snapshot,
        participants: participants.map((person) => ({
          ...person,
          isAdmin: person.id === delta.id,
        })),
      };
    case "locked":
      return {
        ...snapshot,
        participants: participants.map((person) =>
          person.id === delta.id ? { ...person, franchise: delta.franchise, locked: true } : person,
        ),
      };
    case "unlocked":
      return {
        ...snapshot,
        participants: participants.map((person) =>
          person.id === delta.id ? { ...person, franchise: null, locked: false } : person,
        ),
      };
    case "phase":
      return { ...snapshot, phase: delta.phase, deadlineAt: delta.deadlineAt, serverNow: delta.at };
  }
}

/**
 * Writes the changes a screen reader should hear as one short sentence per change (Bots that fill the remaining Franchises are summed up in a single sentence).
 *
 * @param before - The Lobby before the events (used to find names of people who have gone).
 * @param deltas - The events just received, oldest first.
 * @returns For example "Bo joined. Ann was removed by the Admin."; empty when nothing is worth announcing.
 */
export function describeChanges(before: Snapshot, deltas: Delta[]): string {
  const names = new Map(before.participants.map((person) => [person.id, person.name]));
  const sentences: string[] = [];
  let botsJoined = 0;
  for (const delta of deltas) {
    if (delta.type === "joined") {
      names.set(delta.participant.id, delta.participant.name);
      if (delta.participant.isBot) botsJoined += 1;
      else sentences.push(`${delta.participant.name} joined.`);
    } else if (delta.type === "locked") {
      sentences.push(`${names.get(delta.id) ?? "Someone"} locked ${delta.franchise}.`);
    } else if (delta.type === "unlocked") {
      sentences.push(`${names.get(delta.id) ?? "Someone"} unlocked.`);
    } else if (delta.type === "left") sentences.push(`${names.get(delta.id) ?? "Someone"} left.`);
    else if (delta.type === "removed") {
      sentences.push(`${names.get(delta.id) ?? "Someone"} was removed by the Admin.`);
    } else if (delta.type === "botTookOver") {
      sentences.push(
        `${names.get(delta.id) ?? "Someone"} left, and a Bot took over their Franchise.`,
      );
    } else if (delta.type === "adminChanged") {
      sentences.push(`${names.get(delta.id) ?? "Someone"} is now the Admin.`);
    }
  }
  if (botsJoined > 0) {
    sentences.push(
      `${botsJoined} ${botsJoined === 1 ? "Bot" : "Bots"} took the remaining Franchises.`,
    );
  }
  return sentences.join(" ");
}
