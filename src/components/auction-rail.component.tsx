import { SQUAD_SIZE } from "../server/protocol/auction-rules.const";
import { FRANCHISES } from "../server/protocol/franchise.const";
import type { ParticipantView } from "../server/protocol/protocol.schema";
import { outReasonOf, purseFractionOf } from "./auction-stage.service";
import { formatLakh } from "./money.service";

/** What a drawer is asked to show: a Participant's Squad, the Sold list, or the Lots left. */
export type DrawerSpec = { kind: "seat"; id: string } | { kind: "sold" } | { kind: "left" } | null;

/**
 * Looks up a Franchise's full name.
 *
 * @param code - The Franchise code.
 * @returns The name, or the code itself when it is not a known Franchise.
 */
export function franchiseName(code: string): string {
  return FRANCHISES.find((franchise) => franchise.code === code)?.name ?? code;
}

/**
 * The little pictures the plaques and the bid bar use. Decorative: the words are for screen readers.
 *
 * @param props - Which picture to draw.
 * @returns The picture.
 */
export function Glyph({ kind }: { kind: "you" | "top" | "lock" | "coin" }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {kind === "you" ? (
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M4.5 20c.8-4 3.7-6 7.5-6s6.7 2 7.5 6z" />
        </>
      ) : kind === "lock" ? (
        <>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </>
      ) : kind === "coin" ? (
        <>
          <circle cx="12" cy="12" r="9" strokeDasharray="3 3" />
          <path d="M8 8l8 8" />
        </>
      ) : (
        <>
          <path d="m13 4 7 7-3 3-7-7z" />
          <path d="m9.5 10.5-6 6a1.4 1.4 0 0 0 2 2l6-6z" />
          <path d="M3 21h10" />
        </>
      )}
    </svg>
  );
}

/** One number per Squad place, to draw the squares from. */
const SQUAD_PLACES = Array.from({ length: SQUAD_SIZE }, (_, place) => place);

/**
 * Fifteen squares, one per Squad place; the filled ones are Cricketers bought. Decorative.
 *
 * @param props - How many places are filled.
 * @returns The squares.
 */
export function Pips({ count }: { count: number }) {
  return (
    <span className="pips" aria-hidden="true">
      {SQUAD_PLACES.map((place) => (
        <i key={place} data-on={place < count ? "" : undefined} />
      ))}
    </span>
  );
}

/** The inputs one plaque accepts. */
interface PlaqueProps {
  /** The Participant. */
  person: ParticipantView;
  /** Whether this is the viewer. */
  isYou: boolean;
  /** Whether this Participant holds the top bid. */
  leading: boolean;
  /** Called to open this Participant's Squad. */
  onOpen: () => void;
}

/**
 * One Franchise plaque: a solid code chip, a ghost code behind, the Franchise name, who plays it, and their Purse and
 * Squad. You, the top bid and being out are shown as pictures and motion, with the words kept for screen readers.
 *
 * @param props - The Participant and what to show about them.
 * @returns The plaque, as a button that opens their Squad.
 */
function Plaque({ person, isYou, leading, onOpen }: PlaqueProps) {
  const code = person.franchise ?? "";
  const out = outReasonOf(person);
  return (
    <button
      type="button"
      className="seat"
      data-franchise={code}
      data-leading={leading ? "" : undefined}
      data-out={out ? "" : undefined}
      data-you={isYou || undefined}
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      <span className="seat-ghost" aria-hidden="true">
        {code}
      </span>
      <span className="seat-chip">{code}</span>
      <span className="seat-marks" aria-hidden="true">
        {isYou ? (
          <span className="mark mark-you">
            <Glyph kind="you" />
          </span>
        ) : null}
        {leading ? (
          <span className="mark mark-top">
            <Glyph kind="top" />
          </span>
        ) : null}
        {out ? (
          <span className="mark mark-halt">
            <Glyph kind={out === "Squad full" ? "lock" : "coin"} />
          </span>
        ) : null}
      </span>
      <span className="seat-name">{franchiseName(code)}</span>
      <span className="seat-holder">
        {person.name}
        {isYou ? <span className="visually-hidden"> (You)</span> : null}
        {leading ? <span className="visually-hidden">, top bid</span> : null}
        {person.isAdmin ? <span className="seat-tag">Admin</span> : null}
        {out ? <span className="visually-hidden">, out of the Auction: {out}</span> : null}
      </span>
      <Pips count={person.squad.length} />
      <span className="seat-nums tabular">
        <span>
          <span className="visually-hidden">Purse </span>
          {formatLakh(person.purseLakh)}
        </span>
        <span className="seat-squad">
          <span className="visually-hidden">Squad </span>
          {person.squad.length}/{SQUAD_SIZE}
        </span>
      </span>
      <span
        className="seat-meter"
        aria-hidden="true"
        style={{ "--fill": purseFractionOf(person.purseLakh) } as React.CSSProperties}
      />
    </button>
  );
}

/** The inputs the rail accepts. */
interface RailProps {
  /** Everyone in the Lobby; those without a Franchise are left out. */
  participants: readonly ParticipantView[];
  /** The viewer's id. */
  youId: string;
  /** The id of whoever holds the top bid, or null. */
  leaderId: string | null;
  /** Called with a Participant's id to open their Squad. */
  onOpen: (id: string) => void;
}

/**
 * The Participants as a list of Franchise plaques, each opening that Participant's Squad.
 *
 * @param props - The Participants, the viewer, the leader and the open callback.
 * @returns The rail.
 */
export default function AuctionRail({ participants, youId, leaderId, onOpen }: RailProps) {
  return (
    <ul className="rail" aria-label="Franchises in the Auction">
      {participants
        .filter((person) => person.franchise !== null)
        .map((person) => (
          <li key={person.id}>
            <Plaque
              person={person}
              isYou={person.id === youId}
              leading={person.id === leaderId}
              onOpen={() => onOpen(person.id)}
            />
          </li>
        ))}
    </ul>
  );
}
