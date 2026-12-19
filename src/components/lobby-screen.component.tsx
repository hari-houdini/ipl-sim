import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { SQUAD_SIZE } from "../server/protocol/auction-rules.const";
import { FRANCHISE_CODES } from "../server/protocol/franchise.const";
import { leagueTable, qualifiersOf } from "../server/protocol/league-table.service";
import { NAME_MAX } from "../server/protocol/lobby-limits.const";
import { PHASE_BLURBS, PHASE_LABELS } from "../server/protocol/phase-flow.const";
import { nextPhase } from "../server/protocol/phase-flow.service";
import type { Command, Snapshot } from "../server/protocol/protocol.schema";
import AdvanceControl from "./advance-control.component";
import { advanceBlockReason, stageIsOver } from "./advance-rule.service";
import Alert from "./alert.component";
import AuctionLot from "./auction-lot.component";
import { championOf } from "./bracket.service";
import ConfirmDialog from "./confirm-dialog.component";
import { useCountdown } from "./countdown.service";
import DeadlineCountdown from "./deadline-countdown.component";
import Eliminators from "./eliminators.component";
import FranchisePicker from "./franchise-picker.component";
import { useHydrated } from "./hydration.service";
import Invite from "./invite.component";
import League from "./league.component";
import { type FriendlyMessage, LEFT_MESSAGE, messageFor } from "./lobby-error-message.service";
import type { LobbyTransport } from "./lobby-transport.types";
import { applyDeltas, describeChanges } from "./lobby-view.service";
import { formatLakh } from "./money.service";
import ParticipantRow from "./participant-row.component";
import PlayingXi from "./playing-xi.component";
import SquadView from "./squad-view.component";
import WaitingForAdmin from "./waiting-for-admin.component";

/**
 * Says how long Deadlines are in this Lobby, in words.
 *
 * @param timing - "relaxed" or "standard", as the Lobby view reports it.
 * @returns The phrase shown to people.
 */
function timingLabel(timing: string): string {
  return timing === "relaxed" ? "Relaxed timing (Deadlines doubled)" : "Standard timing";
}

/** The Awards screen, loaded only when the Awards start so it does not count towards the initial JavaScript. */
const Awards = lazy(() => import("./awards.component"));

/** How often the screen asks the game for news, in milliseconds. The real game core will stream instead. */
export const POLL_MS = 1500;

/** Why this screen stopped showing the Lobby: it is not there, it ended, a Bot took the viewer's place, the Admin removed them, or they left. */
type GoneReason = "missing" | "ended" | "replaced" | "removed" | "left";

/** What each way of being gone tells the person, and what to do next. */
const GONE_MESSAGES: Record<GoneReason, FriendlyMessage> = {
  missing: messageFor("lobby_not_found"),
  ended: messageFor("lobby_ended"),
  replaced: messageFor("replaced"),
  removed: messageFor("removed"),
  left: LEFT_MESSAGE,
};

/** The inputs the Lobby screen accepts. */
interface LobbyScreenProps {
  /** The Lobby code from the address. */
  code: string;
  /** How the screen reaches the game. */
  transport: LobbyTransport;
  /** How often to ask for news, in milliseconds (tests make it short). */
  pollMs?: number;
  /** Reads this device's clock in milliseconds (tests pass a controllable one). */
  now?: () => number;
  /** How often the Deadline countdown refreshes, in milliseconds. */
  clockTickMs?: number;
}

/**
 * The Lobby screen: the code, the timing, who has joined and who is Admin, updated live. The Admin also gets Start
 * and Remove controls; someone who is not in the Lobby yet gets a join form.
 *
 * @param props - The code, the transport and the polling interval.
 * @returns The Lobby screen.
 */
export default function LobbyScreen({
  code,
  transport,
  pollMs = POLL_MS,
  now,
  clockTickMs,
}: LobbyScreenProps) {
  const hydrated = useHydrated();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [offline, setOffline] = useState(false);
  const [gone, setGone] = useState<GoneReason | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [paused, setPaused] = useState(false);
  const [problem, setProblem] = useState<FriendlyMessage | null>(null);
  const [joinName, setJoinName] = useState("");
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const latest = useRef<Snapshot | null>(null);
  const wasParticipant = useRef(false);
  const remaining = useCountdown(snapshot?.deadlineAt ?? null, snapshot?.serverNow ?? 0, {
    now,
    tickMs: clockTickMs,
  });

  /** Asks the game for news and folds it into what is shown. */
  const refresh = useCallback(async () => {
    try {
      const current = latest.current;
      // Someone not in the Lobby yet has no id to keep up to date, so they always get a fresh snapshot.
      let reply = await transport.connect(code, current?.you ? current.seq : undefined);
      // A Lobby that was showing and is now unknown has been taken down, which is the same to the viewer as ending.
      if (reply.kind === "missing") return setGone(current ? "ended" : "missing");
      if (reply.kind === "ended" || reply.kind === "replaced") return setGone(reply.kind);
      // The Admin's removal arrives as an event naming this viewer; anything else that takes them out is leaving.
      if (
        reply.kind === "deltas" &&
        reply.deltas.some((delta) => delta.type === "removed" && delta.id === current?.you)
      )
        return setGone("removed");
      let next: Snapshot | null = null;
      if (reply.kind === "snapshot") next = reply.snapshot;
      else if (current) {
        const { deltas } = reply;
        next = applyDeltas(current, deltas);
        // Count down from what the server's clock says now, not from the older snapshot.
        if (next) next = { ...next, serverNow: reply.serverNow };
        setAnnouncement((before) => describeChanges(current, deltas) || before);
        if (!next) {
          // An event went missing: start again from a full snapshot.
          reply = await transport.connect(code);
          if (reply.kind === "snapshot") next = reply.snapshot;
        }
      }
      setOffline(false);
      if (!next) return;
      const isParticipant = next.participants.some((person) => person.id === next.you);
      if (wasParticipant.current && !isParticipant) setGone("left");
      wasParticipant.current = isParticipant;
      latest.current = next;
      setSnapshot(next);
    } catch {
      setOffline(true);
    }
  }, [code, transport]);

  useEffect(() => {
    if (gone) return;
    refresh();
    const timer = setInterval(refresh, pollMs);
    return () => clearInterval(timer);
  }, [refresh, pollMs, gone]);

  /**
   * Sends a command and shows the refusal, if any, then refreshes.
   *
   * @param command - The command to send.
   */
  async function act(command: Command) {
    setProblem(null);
    try {
      const result = await transport.send(code, command);
      if (!result.ok) setProblem(messageFor(result.error));
    } catch {
      setOffline(true);
    }
    await refresh();
  }

  /** The link every dead end offers. */
  const home = <a href="/">Back to Home</a>;
  if (gone) {
    return (
      <div data-hydrated={hydrated}>
        <Alert message={GONE_MESSAGES[gone]} />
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
  const choosing = snapshot.phase === "lobby" || snapshot.phase === "franchise-selection";
  // Friends can join, and the Admin can remove people, until the Deadline settles Franchise selection.
  const gathering = choosing && remaining !== 0;
  const started = !gathering;
  // Bots are only stand-ins for empty Franchises, so while people are still choosing the list is just the humans.
  const visible = choosing
    ? snapshot.participants.filter((person) => !person.isBot)
    : snapshot.participants;
  const timing = timingLabel(snapshot.timing);
  return (
    <div
      data-hydrated={hydrated}
      className={snapshot.phase === "franchise-selection" ? "lobby lobby-docked" : "lobby"}
    >
      <div className="lobby-rail">
        <section className="glass-panel lobby-invite" aria-labelledby="code-heading">
          <h2 id="code-heading">Lobby code</h2>
          <Invite code={snapshot.code} />
          <p>
            {timing}. {visible.length} of {snapshot.capacity} places taken.
          </p>
          {me ? (
            <div className="lobby-actions">
              <NextStep
                snapshot={snapshot}
                isAdmin={me.isAdmin}
                remainingMs={remaining}
                onAdvance={() => act({ type: "advance" })}
              />
              <button
                type="button"
                className="button button-quiet"
                onClick={() => act({ type: "leave" })}
              >
                Leave Lobby
              </button>
            </div>
          ) : null}
        </section>
        <section aria-labelledby="people-heading">
          <h2 id="people-heading" tabIndex={-1}>
            Participants
          </h2>
          <ul aria-label="Participants" className="sheet">
            {visible.map((person) => (
              <ParticipantRow
                key={person.id}
                person={person}
                isYou={person.id === snapshot.you}
                canRemove={Boolean(me?.isAdmin) && gathering && person.id !== snapshot.you}
                onRemove={(person) => setRemoving({ id: person.id, name: person.name })}
                extra={
                  snapshot.phase === "auction"
                    ? `${formatLakh(person.purseLakh)}, ${person.squad.length} of ${SQUAD_SIZE}`
                    : undefined
                }
              />
            ))}
          </ul>
        </section>
      </div>
      <div className="lobby-main">
        {offline ? <p className="muted">Reconnecting…</p> : null}
        <p role="status" className="visually-hidden">
          {paused ? "" : announcement}
        </p>
        {snapshot.phase === "auction" ? (
          <p>
            <button
              type="button"
              className="button button-quiet"
              aria-pressed={paused}
              onClick={() => setPaused(!paused)}
            >
              {paused ? "Resume announcements" : "Pause announcements"}
            </button>
          </p>
        ) : null}
        {problem ? <Alert message={problem} /> : null}
        {!me ? (
          started ? (
            <Alert message={messageFor("lobby_started")} />
          ) : (
            <JoinForm
              name={joinName}
              onName={setJoinName}
              onJoin={() => act({ type: "join", name: joinName.trim() })}
            />
          )
        ) : (
          <StageSection
            snapshot={snapshot}
            remainingMs={remaining}
            onLock={(franchise) => act({ type: "lock", franchise })}
            onUnlock={() => act({ type: "unlock" })}
            onBid={(lot, amountLakh) => act({ type: "bid", lot, amountLakh })}
            onLockXi={(xi, impactPlayer) => act({ type: "setXI", xi, impactPlayer })}
            onVoteSkip={() => act({ type: "voteSkip" })}
            now={now}
            tickMs={clockTickMs}
          />
        )}
      </div>
      <ConfirmDialog
        open={removing !== null}
        title={removing ? `Remove ${removing.name}?` : ""}
        confirmLabel="Remove"
        onConfirm={() => {
          if (removing) act({ type: "remove", id: removing.id });
          setRemoving(null);
          // The row and its trash button are about to go, so put focus on the list's heading instead of losing it.
          document.getElementById("people-heading")?.focus();
        }}
        onCancel={() => setRemoving(null)}
      >
        They leave the Lobby and can join again with the code.
      </ConfirmDialog>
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
      <label className="field" htmlFor="lobby-join-name">
        Your display name
        <input
          id="lobby-join-name"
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

/** The inputs of the next-step control. */
interface NextStepProps {
  /** The Lobby as this person sees it. */
  snapshot: Snapshot;
  /** Whether this person is the Admin. */
  isAdmin: boolean;
  /** Milliseconds left to the Deadline, or null when the stage has none. */
  remainingMs: number | null;
  /** Called when the Admin presses the advance button. */
  onAdvance: () => void;
}

/**
 * What a Participant is told about moving on: the Admin gets the advance button (naming the next stage and linking the
 * reason when it must wait), everyone else a waiting message once the stage is over. It lives in the invite panel so
 * the main action and Leave Lobby always sit in one place.
 *
 * @param props - The Lobby, whether this person is Admin, the time left and the advance callback.
 * @returns The control, the waiting message or nothing.
 */
function NextStep({ snapshot, isAdmin, remainingMs, onAdvance }: NextStepProps) {
  const upcoming = nextPhase(snapshot.phase);
  if (upcoming === null) return null;
  if (isAdmin) {
    return (
      <AdvanceControl
        nextLabel={PHASE_LABELS[upcoming]}
        blockedReason={advanceBlockReason(snapshot, remainingMs === 0)}
        onAdvance={onAdvance}
      />
    );
  }
  return stageIsOver(snapshot, remainingMs === 0) ? (
    <WaitingForAdmin nextLabel={PHASE_LABELS[upcoming]} blurb={PHASE_BLURBS[upcoming]} />
  ) : null;
}

/** The inputs of the stage section. */
interface StageSectionProps {
  /** The Lobby as this person sees it. */
  snapshot: Snapshot;
  /** Milliseconds left to the Deadline, or null when the stage has none. */
  remainingMs: number | null;
  /** Called with a Franchise code when this person Locks it. */
  onLock: (franchise: string) => void;
  /** Called when this person Unlocks their Franchise. */
  onUnlock: () => void;
  /** Called with the Lot number and price when this person bids. */
  onBid: (lot: number, amountLakh: number) => void;
  /** Called with the eleven ids in batting order and the Impact Player when this person Locks their Playing XI. */
  onLockXi: (xi: string[], impactPlayer: string) => void;
  /** Called when this person votes to skip to the final League table. */
  onVoteSkip: () => void;
  /** Reads this device's clock in milliseconds (tests pass a controllable one). */
  now?: () => number;
  /** How often countdowns refresh, in milliseconds. */
  tickMs?: number;
}

/**
 * What a Participant sees for the current stage: its name, the Deadline countdown if it has one and whatever that stage
 * shows (the Franchise picker, the Auction and so on). The countdown only informs; running out of time never moves the
 * stage on.
 *
 * @param props - The Lobby, the time left and the stage's callbacks.
 * @returns The stage section.
 */
function StageSection({
  snapshot,
  remainingMs,
  onLock,
  onUnlock,
  onBid,
  onLockXi,
  onVoteSkip,
  now,
  tickMs,
}: StageSectionProps) {
  const upcoming = nextPhase(snapshot.phase);
  const { yourXi } = snapshot;
  const seeds = qualifiersOf(leagueTable(FRANCHISE_CODES, snapshot.league?.revealed ?? []));
  const finalWon = championOf(snapshot.eliminators?.matches ?? []) !== null;
  const me = snapshot.participants.find((person) => person.id === snapshot.you);
  const inLobby = snapshot.phase === "lobby";
  return (
    <section aria-labelledby="stage-heading">
      {inLobby ? null : <h2 id="stage-heading">{PHASE_LABELS[snapshot.phase]}</h2>}
      {remainingMs === null || snapshot.phase === "franchise-selection" ? null : (
        <DeadlineCountdown
          label={`Time left in ${PHASE_LABELS[snapshot.phase]}`}
          remainingMs={remainingMs}
        />
      )}
      {snapshot.phase === "franchise-selection" && snapshot.you ? (
        <FranchisePicker
          participants={snapshot.participants}
          youId={snapshot.you}
          isFinal={remainingMs === 0}
          remainingMs={remainingMs}
          onLock={onLock}
          onUnlock={onUnlock}
        />
      ) : null}
      {snapshot.phase === "auction" && snapshot.auction && snapshot.you ? (
        <AuctionLot
          auction={snapshot.auction}
          serverNow={snapshot.serverNow}
          participants={snapshot.participants}
          youId={snapshot.you}
          onBid={onBid}
          now={now}
          tickMs={tickMs}
        />
      ) : null}
      {snapshot.phase === "auction" && me ? (
        <SquadView squad={me.squad} auctionOver={snapshot.auction?.finished === true} />
      ) : null}
      {snapshot.phase === "playing-xi" && me ? (
        <PlayingXi
          key={`${yourXi?.locked}-${yourXi?.xi.join(",")}-${yourXi?.impactPlayer}`}
          squad={me.squad}
          yourXi={yourXi}
          deadlinePassed={remainingMs === 0}
          onLock={onLockXi}
          onUnlock={onUnlock}
        />
      ) : null}
      {(snapshot.phase === "league" || snapshot.phase === "awards") &&
      snapshot.league &&
      snapshot.you ? (
        <League
          readOnly={snapshot.phase === "awards"}
          league={snapshot.league}
          participants={snapshot.participants}
          youId={snapshot.you}
          franchiseCodes={FRANCHISE_CODES}
          onVoteSkip={onVoteSkip}
        />
      ) : null}
      {snapshot.phase === "awards" && snapshot.awards && snapshot.you ? (
        <Suspense fallback={<p role="status">Loading the Awards…</p>}>
          <Awards
            awards={snapshot.awards}
            participants={snapshot.participants}
            youId={snapshot.you}
            code={snapshot.code}
          />
        </Suspense>
      ) : null}
      {(snapshot.phase === "eliminators" || snapshot.phase === "awards") &&
      snapshot.eliminators &&
      snapshot.you ? (
        <Eliminators
          readOnly={snapshot.phase === "awards"}
          eliminators={snapshot.eliminators}
          seeds={seeds}
          participants={snapshot.participants}
          youId={snapshot.you}
          onVoteSkip={onVoteSkip}
        />
      ) : null}
      {upcoming === null ? (
        finalWon || snapshot.phase === "awards" ? null : (
          <p>
            The {PHASE_LABELS[snapshot.phase]} is under way. The stages after it arrive in later
            releases.
          </p>
        )
      ) : null}
    </section>
  );
}
