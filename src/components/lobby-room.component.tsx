import { useCallback, useEffect, useRef, useState } from "react";
import type { Snapshot } from "../server/protocol/protocol.schema";
import { useHydrated } from "./hydration.service";
import { messageFor } from "./lobby-error-message.service";
import type { LobbyTransport } from "./lobby-transport.types";
import { applyDeltas, describeChanges } from "./lobby-view.service";

/** How often the screen asks the game for news, in milliseconds. The real game core will stream instead. */
export const POLL_MS = 1500;
/** The longest display name the game accepts. */
const NAME_MAX = 24;

/** The inputs the Lobby screen accepts. */
interface LobbyRoomProps {
  /** The Lobby code from the address. */
  code: string;
  /** How the screen reaches the game. */
  transport: LobbyTransport;
  /** How often to ask for news, in milliseconds (tests make it short). */
  pollMs?: number;
}

/** A problem to show: what went wrong and what to do. */
interface Problem {
  /** What went wrong. */
  problem: string;
  /** What to do next. */
  action: string;
}

/**
 * The Lobby screen: the code, the timing, who has joined and who is Admin, updated live. The Admin also gets Start
 * and Remove controls; someone who is not in the Lobby yet gets a join form.
 *
 * @param props - The code, the transport and the polling interval.
 * @returns The Lobby screen.
 */
export default function LobbyRoom({ code, transport, pollMs = POLL_MS }: LobbyRoomProps) {
  const hydrated = useHydrated();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [missing, setMissing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);
  const [joinName, setJoinName] = useState("");
  const latest = useRef<Snapshot | null>(null);
  const wasMember = useRef(false);

  /** Asks the game for news and folds it into what is shown. */
  const refresh = useCallback(async () => {
    try {
      const current = latest.current;
      let reply = await transport.connect(code, current?.seq);
      if (reply.kind === "missing") return setMissing(true);
      let next: Snapshot | null = null;
      if (reply.kind === "snapshot") next = reply.snapshot;
      else if (current) {
        next = applyDeltas(current, reply.deltas);
        if (next)
          setAnnouncement(
            (before) =>
              describeChanges(current, reply.kind === "deltas" ? reply.deltas : []) || before,
          );
        else {
          // An event went missing: start again from a full snapshot.
          reply = await transport.connect(code);
          if (reply.kind === "snapshot") next = reply.snapshot;
        }
      }
      setOffline(false);
      if (!next) return;
      const member = next.participants.some((person) => person.id === next.you);
      if (wasMember.current && !member) setRemoved(true);
      wasMember.current = member;
      latest.current = next;
      setSnapshot(next);
    } catch {
      setOffline(true);
    }
  }, [code, transport]);

  useEffect(() => {
    if (removed || missing) return;
    refresh();
    const timer = setInterval(refresh, pollMs);
    return () => clearInterval(timer);
  }, [refresh, pollMs, removed, missing]);

  /**
   * Sends a command and shows the refusal, if any, then refreshes.
   *
   * @param command - The command to send.
   */
  async function act(command: Parameters<LobbyTransport["send"]>[1]) {
    setProblem(null);
    try {
      const result = await transport.send(code, command);
      if (!result.ok) setProblem(messageFor(result.error));
    } catch {
      setOffline(true);
    }
    await refresh();
  }

  const home = <a href="/">Back to Home</a>;
  if (missing) {
    const message = messageFor("lobby_not_found");
    return (
      <div data-hydrated={hydrated}>
        <p role="alert" className="notice">
          <strong>{message.problem}</strong> {message.action}
        </p>
        <p>{home}</p>
      </div>
    );
  }
  if (removed) {
    return (
      <div data-hydrated={hydrated}>
        <p role="alert" className="notice">
          <strong>The Admin removed you from this Lobby.</strong> You cannot rejoin it.
        </p>
        <p>{home}</p>
      </div>
    );
  }
  if (!snapshot) {
    return (
      <p data-hydrated={hydrated} className="muted">
        {offline ? "Reconnecting…" : "Loading the Lobby…"}
      </p>
    );
  }

  const me = snapshot.participants.find((person) => person.id === snapshot.you);
  const started = snapshot.phase !== "lobby";
  const timing =
    snapshot.timing === "relaxed" ? "Relaxed timing (Deadlines doubled)" : "Standard timing";
  return (
    <div data-hydrated={hydrated}>
      <p className="muted">
        Lobby code <strong className="code">{snapshot.code}</strong>. Share it with friends so they
        can join.
      </p>
      <p>
        {timing}. {snapshot.participants.length} of {snapshot.capacity} places taken.
      </p>
      {offline ? <p className="muted">Reconnecting…</p> : null}
      <p role="status" className="visually-hidden">
        {announcement}
      </p>
      <section className="panel" aria-labelledby="people-heading">
        <h2 id="people-heading">Participants</h2>
        <ul aria-label="Participants" className="people">
          {snapshot.participants.map((person) => (
            <li key={person.id}>
              <span>{person.name}</span>
              {person.id === snapshot.you ? <span className="muted"> (you)</span> : null}
              {person.isAdmin ? <span className="badge">Admin</span> : null}
              {me?.isAdmin && !started && person.id !== snapshot.you ? (
                <button
                  type="button"
                  className="button button-quiet"
                  onClick={() => act({ type: "remove", id: person.id })}
                >
                  Remove {person.name}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      {problem ? (
        <p role="alert" className="notice">
          <strong>{problem.problem}</strong> {problem.action}
        </p>
      ) : null}
      {started && !me ? (
        <p role="alert" className="notice">
          <strong>{messageFor("lobby_started").problem}</strong>{" "}
          {messageFor("lobby_started").action}
        </p>
      ) : started ? (
        <p>The game has started. Franchise selection comes next.</p>
      ) : me?.isAdmin ? (
        <button type="button" className="button" onClick={() => act({ type: "advance" })}>
          Start game
        </button>
      ) : me ? (
        <p className="muted">Waiting for the Admin to start the game.</p>
      ) : (
        <JoinForm
          name={joinName}
          onName={setJoinName}
          onJoin={() => act({ type: "join", name: joinName.trim() })}
        />
      )}
    </div>
  );
}

/** The inputs of the join form shown to someone opening a Lobby link. */
interface JoinFormProps {
  /** The name typed so far. */
  name: string;
  /** Called when the name changes. */
  onName: (name: string) => void;
  /** Called when the form is submitted. */
  onJoin: () => void;
}

/**
 * A small form asking for a display name, for someone who opened a Lobby link but has not joined.
 *
 * @param props - The name, its setter and the join callback.
 * @returns The form.
 */
function JoinForm({ name, onName, onJoin }: JoinFormProps) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onJoin();
      }}
    >
      <label className="field" htmlFor="room-join-name">
        Your display name
        <input
          id="room-join-name"
          value={name}
          maxLength={NAME_MAX}
          autoComplete="nickname"
          onChange={(event) => onName(event.target.value)}
        />
      </label>
      <button type="submit" className="button">
        Join Lobby
      </button>
    </form>
  );
}
