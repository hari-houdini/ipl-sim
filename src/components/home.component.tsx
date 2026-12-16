import { type FormEvent, useId, useState } from "react";
import type { Timing } from "../server/protocol/protocol.schema";
import { useHydrated } from "./hydration.service";
import { messageFor } from "./lobby-error-message.service";
import type { LobbyTransport } from "./lobby-transport.types";

/** The longest display name the game accepts. */
const NAME_MAX = 24;
/** What a Lobby code looks like: six capitals or digits (without the look-alikes). */
const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;
/** What the screen says when the server cannot be reached. */
const OFFLINE = {
  problem: "Could not reach the game.",
  action: "Check your connection and try again.",
};
/** What the screen says when no display name was typed. */
const NAME_NEEDED = {
  problem: "Enter a display name.",
  action: `Use 1 to ${NAME_MAX} characters.`,
};
/** What the screen says when the typed code cannot be a Lobby code. */
const CODE_BAD = {
  problem: "That code does not look right.",
  action: "A Lobby code is six letters and numbers, such as T3A9Z2.",
};

/** The inputs the Home screen accepts. */
interface HomeProps {
  /** How the screen reaches the game. */
  transport: LobbyTransport;
  /** Called with the code once the person has created or joined a Lobby; the page goes there. */
  onEntered: (code: string) => void;
}

/** A refusal to show: what went wrong and what to do. */
interface Notice {
  /** Which form it belongs to. */
  form: "create" | "join";
  /** What went wrong. */
  problem: string;
  /** What to do next. */
  action: string;
}

/**
 * The Home screen: one form to create a Lobby (name and timing) and one to join with a code and a name. Problems are
 * shown next to the form as an alert that names the problem and the next step.
 *
 * @param props - The transport and the callback for entering a Lobby.
 * @returns The two forms.
 */
export default function Home({ transport, onEntered }: HomeProps) {
  const ids = useId();
  const hydrated = useHydrated();
  const [createName, setCreateName] = useState("");
  const [timing, setTiming] = useState<Timing>("standard");
  const [code, setCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);

  /**
   * Runs a request while the buttons are disabled, turning a network failure into a message.
   *
   * @param form - Which form the request belongs to.
   * @param run - The request; returns an error code to show, or null on success.
   */
  async function attempt(
    form: Notice["form"],
    run: () => Promise<Parameters<typeof messageFor>[0] | null>,
  ) {
    setNotice(null);
    setBusy(true);
    try {
      const error = await run();
      if (error) setNotice({ form, ...messageFor(error) });
    } catch {
      setNotice({ form, ...OFFLINE });
    } finally {
      setBusy(false);
    }
  }

  /**
   * Creates a Lobby.
   *
   * @param event - The form submission.
   */
  function create(event: FormEvent) {
    event.preventDefault();
    const name = createName.trim();
    if (!name) return setNotice({ form: "create", ...NAME_NEEDED });
    return attempt("create", async () => {
      const result = await transport.create({ name, timing });
      if (result.ok) onEntered(result.code);
      return result.ok ? null : result.error;
    });
  }

  /**
   * Joins a Lobby by code.
   *
   * @param event - The form submission.
   */
  function join(event: FormEvent) {
    event.preventDefault();
    const name = joinName.trim();
    const upper = code.trim().toUpperCase();
    if (!CODE_PATTERN.test(upper)) return setNotice({ form: "join", ...CODE_BAD });
    if (!name) return setNotice({ form: "join", ...NAME_NEEDED });
    return attempt("join", async () => {
      const result = await transport.send(upper, { type: "join", name });
      if (result.ok) onEntered(upper);
      return result.ok ? null : result.error;
    });
  }

  /**
   * Shows the alert for one form, if it has a problem.
   *
   * @param form - Which form to show the alert for.
   * @returns The alert, or nothing.
   */
  const alertFor = (form: Notice["form"]) =>
    notice?.form === form ? (
      <p role="alert" className="notice">
        <strong>{notice.problem}</strong> {notice.action}
      </p>
    ) : null;

  return (
    <div className="home" data-hydrated={hydrated}>
      <section className="panel" aria-labelledby={`${ids}-create`}>
        <h2 id={`${ids}-create`}>Create a Lobby</h2>
        <form onSubmit={create} noValidate>
          <label className="field" htmlFor="create-name">
            Your display name
            <input
              id="create-name"
              value={createName}
              maxLength={NAME_MAX}
              autoComplete="nickname"
              onChange={(event) => setCreateName(event.target.value)}
            />
          </label>
          <fieldset className="field">
            <legend>Timing</legend>
            <label>
              <input
                type="radio"
                name="timing"
                checked={timing === "standard"}
                onChange={() => setTiming("standard")}
              />{" "}
              Standard
            </label>
            <label>
              <input
                type="radio"
                name="timing"
                checked={timing === "relaxed"}
                onChange={() => setTiming("relaxed")}
              />{" "}
              Relaxed (every Deadline doubled)
            </label>
          </fieldset>
          {alertFor("create")}
          <button type="submit" className="button" disabled={busy}>
            Create Lobby
          </button>
        </form>
      </section>
      <section className="panel" aria-labelledby={`${ids}-join`}>
        <h2 id={`${ids}-join`}>Join a Lobby</h2>
        <form onSubmit={join} noValidate>
          <label className="field" htmlFor="join-code">
            Lobby code
            <input
              id="join-code"
              value={code}
              maxLength={6}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className="code-input"
              onChange={(event) => setCode(event.target.value.toUpperCase())}
            />
          </label>
          <label className="field" htmlFor="join-name">
            Your display name
            <input
              id="join-name"
              value={joinName}
              maxLength={NAME_MAX}
              autoComplete="nickname"
              onChange={(event) => setJoinName(event.target.value)}
            />
          </label>
          {alertFor("join")}
          <button type="submit" className="button" disabled={busy}>
            Join Lobby
          </button>
        </form>
      </section>
    </div>
  );
}
