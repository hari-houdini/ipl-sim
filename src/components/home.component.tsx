import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { motionIsStill } from "../design/motion-preference.service";
import { CODE_LENGTH, NAME_MAX } from "../server/protocol/lobby-limits.const";
import type { ErrorCode, Timing } from "../server/protocol/protocol.schema";
import Alert from "./alert.component";
import FieldError from "./field-error.component";
import FieldMedal from "./field-medal.component";
import { FIELD_CAPTION } from "./home-field.const";
import {
  checkCreate,
  checkJoin,
  cleanCode,
  type FieldProblems,
  firstToFix,
} from "./home-form.service";
import { useHydrated } from "./hydration.service";
import { type FriendlyMessage, messageFor } from "./lobby-error-message.service";
import type { LobbyTransport } from "./lobby-transport.types";
import { tabForKey } from "./rocker.service";

/** How long the success flare plays before the Lobby opens, in milliseconds. */
const FLARE_MS = 400;
/** What the screen says when the server cannot be reached. */
const OFFLINE: FriendlyMessage = {
  problem: "Could not reach the game.",
  action: "Check your connection and try again.",
};
/** What a screen reader hears once the Lobby is made or joined. */
const ENTERING = "Entering the Lobby.";
/** The forms, in rocker order. */
const FORMS = ["create", "join"] as const;
/** The words on each rocker tab. */
const TAB_LABEL = { create: "Create", join: "Join" } as const;
/** The three steps of a season, in order. */
const STEPS = ["Bid at the Auction", "Pick the Playing XI", "Watch the season"] as const;

/** The two timing cards: the value sent, its title, and a plain note under it. */
const TIMING_CHOICES = [
  ["standard", "Standard", "Normal Deadlines"],
  ["relaxed", "Relaxed", "Every Deadline doubled"],
] as const satisfies readonly (readonly [Timing, string, string])[];

/** Which form is showing. */
type Form = (typeof FORMS)[number];
/** The fields that can take focus. */
type FocusTarget = "create-name" | "join-code" | "join-name";

/** The inputs the Home screen accepts. */
interface HomeProps {
  /** How the screen reaches the game. */
  transport: LobbyTransport;
  /** Called with the code once the person has created or joined a Lobby; the page goes there. */
  onEntered: (code: string) => void;
}

/** A refusal from the game to show as an alert, tied to the form it belongs to. */
interface Notice extends FriendlyMessage {
  /** Which form it belongs to. */
  form: Form;
}

/** A request to move focus to one field once the next render has put it on the page. */
interface FocusRequest {
  /** The field to focus. */
  target: FocusTarget;
  /** A running count, so asking for the same field twice still counts as a new request. */
  count: number;
}

/**
 * Says whether motion should be left out right now, by reading the Pause motion choice and the system setting.
 *
 * @returns True when there should be no flare and no wait.
 */
function motionIsStillNow(): boolean {
  const system =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return motionIsStill(document.documentElement.dataset.motion, system);
}

/**
 * The Home screen: a headline, one plain sentence, the three steps of a season, and a glass card with a rocker switch
 * between Create (name and timing) and Join (code and name). The display name is shared, so it carries over when the
 * rocker moves.
 *
 * Mistakes are shown under their field and tied to it with `aria-describedby` and `aria-invalid`; a failed submit moves
 * focus to the first field to fix. Refusals from the game are shown as an alert. On success a short flare plays and a
 * polite message is announced before the Lobby opens; with motion paused there is no flare and no wait.
 *
 * @param props - The transport and the callback for entering a Lobby.
 * @returns The Home screen.
 */
export default function Home({ transport, onEntered }: HomeProps) {
  const ids = useId();
  const hydrated = useHydrated();
  const [mode, setMode] = useState<Form>("create");
  const [name, setName] = useState("");
  const [timing, setTiming] = useState<Timing>("standard");
  const [code, setCode] = useState("");
  const [problems, setProblems] = useState<FieldProblems>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [entering, setEntering] = useState(false);
  const [flaring, setFlaring] = useState(false);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const tabs = useRef<Partial<Record<Form, HTMLButtonElement | null>>>({});
  const fields = useRef<Partial<Record<FocusTarget, HTMLInputElement | null>>>({});
  const requests = useRef(0);
  const enterTimer = useRef(0);

  useEffect(() => {
    if (focusRequest) fields.current[focusRequest.target]?.focus();
  }, [focusRequest]);
  useEffect(() => () => window.clearTimeout(enterTimer.current), []);

  /**
   * Asks for focus to move to a field after the next render.
   *
   * @param target - The field to focus.
   */
  function focusField(target: FocusTarget) {
    requests.current += 1;
    setFocusRequest({ target, count: requests.current });
  }

  /**
   * Shows one form, starting it clean: old mistakes and alerts belong to the form that was left. While a request is out
   * the rocker stays put, so the answer is always shown on the form that asked.
   *
   * @param next - The form to show.
   */
  function show(next: Form) {
    if (busy || entering) return;
    setMode(next);
    setProblems({});
    setNotice(null);
  }

  /**
   * Handles keys on the rocker: arrows, Home and End select a tab and move focus to it.
   *
   * @param event - The key press.
   */
  function onTabKey(event: KeyboardEvent) {
    const next = tabForKey(event.key, FORMS.indexOf(mode), FORMS.length);
    if (next === null) return;
    event.preventDefault();
    const form = FORMS[next] ?? mode;
    show(form);
    tabs.current[form]?.focus();
  }

  /**
   * Runs a request while the buttons are disabled, turning a network failure into a message.
   *
   * @param form - Which form the request belongs to.
   * @param run - The request; returns an error code to show, or null on success.
   */
  async function attempt(form: Form, run: () => Promise<ErrorCode | null>) {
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
   * Opens the Lobby: with motion, a short flare first; without, straight away. Either way a polite message is announced.
   *
   * @param lobbyCode - The code of the Lobby to open.
   */
  function enter(lobbyCode: string) {
    setEntering(true);
    if (motionIsStillNow()) return onEntered(lobbyCode);
    setFlaring(true);
    enterTimer.current = window.setTimeout(() => onEntered(lobbyCode), FLARE_MS);
  }

  /**
   * Checks a form, and if it is fine, sends it. If not, shows the mistakes and focuses the first one to fix.
   *
   * @param form - Which form was submitted.
   * @returns A handler for that form's submit event.
   */
  const submit = (form: Form) => (event: FormEvent) => {
    event.preventDefault();
    if (busy || entering) return;
    const found = form === "create" ? checkCreate(name) : checkJoin(code, name);
    const first = firstToFix(found);
    setProblems(found);
    setNotice(null);
    if (first) return focusField(first === "code" ? "join-code" : `${form}-name`);
    const trimmed = name.trim();
    if (form === "create") {
      return attempt("create", async () => {
        const result = await transport.create({ name: trimmed, timing });
        if (result.ok) enter(result.code);
        return result.ok ? null : result.error;
      });
    }
    const upper = cleanCode(code.trim());
    return attempt("join", async () => {
      const result = await transport.send(upper, { type: "join", name: trimmed });
      if (result.ok) enter(upper);
      return result.ok ? null : result.error;
    });
  };

  /**
   * Builds the shared display name field for the form that is showing.
   *
   * @param form - The form the field sits in.
   * @returns The labelled field with its mistake, if any.
   */
  const nameField = (form: Form) => {
    const errorId = `${ids}-${form}-name-error`;
    return (
      <div className="field">
        <label htmlFor={`${form}-name`}>Your display name</label>
        <input
          id={`${form}-name`}
          ref={(element) => {
            fields.current[`${form}-name`] = element;
          }}
          value={name}
          maxLength={NAME_MAX}
          autoComplete="nickname"
          aria-invalid={problems.name ? true : undefined}
          aria-describedby={problems.name ? errorId : undefined}
          onChange={(event) => {
            setName(event.target.value);
            setProblems((old) => ({ ...old, name: undefined }));
          }}
        />
        {problems.name ? <FieldError id={errorId} message={problems.name} /> : null}
      </div>
    );
  };

  /**
   * Shows the alert for one form, if the game refused it.
   *
   * @param form - Which form to show the alert for.
   * @returns The alert, or nothing.
   */
  const alertFor = (form: Form) => (notice?.form === form ? <Alert message={notice} /> : null);

  const locked = busy || entering;
  const codeHintId = `${ids}-code-hint`;
  const codeErrorId = `${ids}-code-error`;

  return (
    <div className="home" data-hydrated={hydrated} data-flare={flaring ? "true" : undefined}>
      <div className="home-intro">
        <h1>Run your own IPL season</h1>
        <p className="home-lede">
          Bid for players with your friends, pick your Playing XI and watch a full season play out.
        </p>
        <div className="trail">
          <span className="trail-rail" aria-hidden="true">
            <span className="trail-ball" />
          </span>
          <ol aria-label="How it works">
            {STEPS.map((step, index) => (
              <li key={step}>
                <span className="step-number" aria-hidden="true">
                  {index + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="home-card glass-raised">
        <FieldMedal field={mode} />
        <p className="field-caption">{FIELD_CAPTION[mode]}</p>
        <div className="rocker" role="tablist" aria-label="Lobby" data-mode={mode}>
          <span className="rocker-thumb" aria-hidden="true" />
          {FORMS.map((form) => (
            <button
              key={form}
              ref={(element) => {
                tabs.current[form] = element;
              }}
              type="button"
              role="tab"
              id={`${ids}-tab-${form}`}
              aria-selected={mode === form}
              tabIndex={mode === form ? 0 : -1}
              onClick={() => show(form)}
              onKeyDown={onTabKey}
            >
              {TAB_LABEL[form]}
            </button>
          ))}
        </div>

        {mode === "create" ? (
          <div role="tabpanel" aria-labelledby={`${ids}-tab-create`} className="home-panel">
            <form onSubmit={submit("create")} noValidate>
              {nameField("create")}
              <fieldset className="timing">
                <legend>Timing</legend>
                {TIMING_CHOICES.map(([value, title, note]) => (
                  <label key={value} className="timing-card">
                    <input
                      type="radio"
                      name={`${ids}-timing`}
                      value={value}
                      checked={timing === value}
                      onChange={() => setTiming(value)}
                    />
                    <span className="timing-title">{title}</span>
                    <span className="timing-note">{note}</span>
                  </label>
                ))}
              </fieldset>
              {alertFor("create")}
              <button type="submit" className="button home-submit" disabled={locked}>
                Create Lobby
              </button>
            </form>
            <p className="home-swap">
              Have a code?{" "}
              <button
                type="button"
                className="button-quiet"
                onClick={() => {
                  show("join");
                  focusField("join-code");
                }}
              >
                Join a Lobby
              </button>
            </p>
          </div>
        ) : (
          <div role="tabpanel" aria-labelledby={`${ids}-tab-join`} className="home-panel">
            <form onSubmit={submit("join")} noValidate>
              <div className="field">
                <label htmlFor="join-code">Lobby code</label>
                <input
                  id="join-code"
                  ref={(element) => {
                    fields.current["join-code"] = element;
                  }}
                  className="code-input"
                  value={code}
                  maxLength={CODE_LENGTH}
                  inputMode="text"
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={problems.code ? true : undefined}
                  aria-describedby={problems.code ? `${codeHintId} ${codeErrorId}` : codeHintId}
                  onChange={(event) => {
                    setCode(cleanCode(event.target.value));
                    setProblems((old) => ({ ...old, code: undefined }));
                  }}
                />
                <p id={codeHintId} className="field-hint">
                  Six letters and numbers, such as T3A9Z2.
                </p>
                {problems.code ? <FieldError id={codeErrorId} message={problems.code} /> : null}
              </div>
              {nameField("join")}
              {alertFor("join")}
              <button type="submit" className="button home-submit" disabled={locked}>
                Join Lobby
              </button>
            </form>
            <p className="home-swap">
              Starting fresh?{" "}
              <button
                type="button"
                className="button-quiet"
                onClick={() => {
                  show("create");
                  focusField("create-name");
                }}
              >
                Create a Lobby
              </button>
            </p>
          </div>
        )}
        <p role="status" className="home-status">
          {entering ? ENTERING : ""}
        </p>
      </div>
    </div>
  );
}
