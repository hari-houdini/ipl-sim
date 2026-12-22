import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { SQUAD_SIZE } from "../server/protocol/auction-rules.const";
import { FRANCHISE_CODES } from "../server/protocol/franchise.const";
import { leagueTable, qualifiersOf } from "../server/protocol/league-table.service";
import { NAME_MAX } from "../server/protocol/lobby-limits.const";
import {
  DEADLINE_SECONDS,
  MS_PER_SECOND,
  PHASE_BLURBS,
  PHASE_LABELS,
  RELAXED_MULTIPLIER,
} from "../server/protocol/phase-flow.const";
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
import { dockFranchise, pulseFor } from "./dock-pulse.service";
import Eliminators from "./eliminators.component";
import FranchisePicker from "./franchise-picker.component";
import GameDock, { RingClock } from "./game-dock.component";
import { useHydrated } from "./hydration.service";
import League from "./league.component";
import { type FriendlyMessage, LEFT_MESSAGE, messageFor } from "./lobby-error-message.service";
import LobbyFabs from "./lobby-fabs.component";
import type { LobbyTransport } from "./lobby-transport.types";
import { applyDeltas, describeChanges } from "./lobby-view.service";
import { formatLakh } from "./money.service";
import PlayingXi from "./playing-xi.component";
import SquadRules from "./squad-rules.component";
import WaitingForAdmin from "./waiting-for-admin.component";
import WaitingMarker from "./waiting-marker.component";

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
 * The Lobby screen: Franchise selection and each later stage, with the next step, the clock, invite and people
 * in one game dock, updated live. The Admin also gets the advance button and Remove controls; someone who is not in the Lobby yet gets a
 * join form.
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
  // The Franchise being considered and the dock's place for the stage's button, shared by the picker and the dock.
  const [choice, setChoice] = useState<string | null>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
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
  const upcoming = nextPhase(snapshot.phase);
  const picking = snapshot.phase === "franchise-selection" && me !== undefined;
  const deadlineSeconds = DEADLINE_SECONDS[snapshot.phase];
  const totalMs =
    (deadlineSeconds ?? 0) *
    MS_PER_SECOND *
    (snapshot.timing === "relaxed" ? RELAXED_MULTIPLIER : 1);
  const advance = me ? (
    <NextStep
      snapshot={snapshot}
      isAdmin={me.isAdmin}
      remainingMs={remaining}
      onAdvance={() => act({ type: "advance" })}
    />
  ) : null;
  const fabs = (
    <LobbyFabs
      code={snapshot.code}
      details={`${timing}. ${visible.length} of ${snapshot.capacity} places taken.`}
      people={visible.map((person) => ({
        id: person.id,
        name: person.name,
        franchise: person.franchise,
        locked: person.locked,
        isAdmin: person.isAdmin,
        isYou: person.id === snapshot.you,
        extra:
          snapshot.phase === "auction"
            ? `${formatLakh(person.purseLakh)}, ${person.squad.length} of ${SQUAD_SIZE}`
            : undefined,
      }))}
      removableIds={
        me?.isAdmin && gathering
          ? visible.filter((person) => person.id !== snapshot.you).map((person) => person.id)
          : []
      }
      onRemove={setRemoving}
    >
      {me ? (
        <button
          type="button"
          className="button button-quiet"
          onClick={() => act({ type: "leave" })}
        >
          Leave Lobby
        </button>
      ) : null}
    </LobbyFabs>
  );
  const free = !snapshot.participants.some((person) => person.franchise === choice);
  const theme = picking
    ? dockFranchise(me.locked ? me.franchise : null, free ? choice : null)
    : (me?.franchise ?? null);
  const pulse =
    picking && remaining !== null
      ? pulseFor(Math.ceil(remaining / MS_PER_SECOND), Boolean(me.locked))
      : "calm";
  return (
    <div data-hydrated={hydrated} className="lobby">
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
            choice={choice}
            onChoose={setChoice}
            slot={slot}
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
      <GameDock
        franchise={theme}
        pulse={pulse}
        advance={advance}
        action={
          picking ? (
            <span className="dock-slot" ref={setSlot} />
          ) : snapshot.phase === "auction" && me ? (
            <SquadRules squad={me.squad} auctionOver={snapshot.auction?.finished === true} />
          ) : null
        }
        clock={
          remaining === null || !deadlineSeconds || !upcoming ? null : (
            <RingClock
              label={picking ? "Time left" : `Time left in ${PHASE_LABELS[snapshot.phase]}`}
              remainingMs={remaining}
              totalMs={totalMs}
              mark={theme}
            />
          )
        }
        fabs={fabs}
      />
      <ConfirmDialog
        open={removing !== null}
        title={removing ? `Remove ${removing.name}?` : ""}
        confirmLabel="Remove"
        onConfirm={() => {
          if (removing) act({ type: "remove", id: removing.id });
          setRemoving(null);
          // The row and its trash button are about to go, so put focus on the people button instead of losing it.
          document.getElementById("people-fab")?.focus();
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
 * How far a blocked stage is towards being ready, for the ring round the Advance button: Lots done in the Auction,
 * people who have Locked in Franchise selection and the Playing XI, and empty where nothing can be counted.
 *
 * @param snapshot - The Lobby as this person sees it.
 * @returns A number from 0 to 1.
 */
function readinessOf({ phase, auction, participants }: Snapshot): number {
  if (phase === "auction") return auction ? auction.lotsDone / auction.lotsTotal : 0;
  if (phase !== "franchise-selection" && phase !== "playing-xi") return 0;
  const humans = participants.filter((person) => !person.isBot);
  const ready = humans.filter((person) =>
    phase === "playing-xi" ? person.xiLocked : person.locked,
  );
  return ready.length / humans.length;
}

/**
 * What stands in the dock for moving on: the Admin gets the Advance button, everyone else a marker saying they are
 * waiting for the Admin.
 *
 * @param props - The Lobby, whether this person is Admin, the time left and the advance callback.
 * @returns The control, the marker or nothing after the last stage.
 */
function NextStep({ snapshot, isAdmin, remainingMs, onAdvance }: NextStepProps) {
  const upcoming = nextPhase(snapshot.phase);
  if (upcoming === null) return null;
  // The Auction screen is busy enough: no popup over it.
  const quiet = snapshot.phase === "auction";
  if (!isAdmin) {
    const adminName = snapshot.participants.find((person) => person.isAdmin)?.name ?? "the Admin";
    return <WaitingMarker adminName={adminName} nextLabel={PHASE_LABELS[upcoming]} quiet={quiet} />;
  }
  const blockedReason = advanceBlockReason(snapshot, remainingMs === 0);
  return (
    <AdvanceControl
      nextLabel={PHASE_LABELS[upcoming]}
      blockedReason={blockedReason}
      quiet={quiet}
      progress={blockedReason ? readinessOf(snapshot) : 1}
      onAdvance={onAdvance}
    />
  );
}

/** The inputs of the stage section. */
interface StageSectionProps {
  /** The Lobby as this person sees it. */
  snapshot: Snapshot;
  /** Milliseconds left to the Deadline, or null when the stage has none. */
  remainingMs: number | null;
  /** The Franchise this person is considering. */
  choice: string | null;
  /** Called when they consider a Franchise. */
  onChoose: (code: string) => void;
  /** The dock's place for the stage's button, once it is on the page. */
  slot: HTMLElement | null;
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
  choice,
  onChoose,
  slot,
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
      {/* A stage with its own Deadline shows it as the ring in the dock; other countdowns stay on the page. */}
      {remainingMs === null || DEADLINE_SECONDS[snapshot.phase] ? null : (
        <DeadlineCountdown
          label={`Time left in ${PHASE_LABELS[snapshot.phase]}`}
          remainingMs={remainingMs}
        />
      )}
      {/* The Auction stage says this itself, so it gets no panel. */}
      {me &&
      !me.isAdmin &&
      upcoming !== null &&
      snapshot.phase !== "auction" &&
      stageIsOver(snapshot, remainingMs === 0) ? (
        <div role="status">
          <WaitingForAdmin nextLabel={PHASE_LABELS[upcoming]} blurb={PHASE_BLURBS[upcoming]} />
        </div>
      ) : null}
      {snapshot.phase === "franchise-selection" && snapshot.you ? (
        <FranchisePicker
          participants={snapshot.participants}
          youId={snapshot.you}
          isFinal={remainingMs === 0}
          remainingMs={remainingMs}
          choice={choice}
          onChoose={onChoose}
          slot={slot}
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
