import type { Snapshot } from "../server/protocol/protocol.schema";

/** One Participant as everyone sees them, taken from the Lobby snapshot type. */
type ParticipantView = Snapshot["participants"][number];

/** The inputs one Participant row accepts. */
interface ParticipantRowProps {
  /** The Participant to show. */
  person: Pick<ParticipantView, "id" | "name" | "franchise" | "locked" | "isAdmin">;
  /** Whether this row is the person looking at the screen. */
  isYou: boolean;
  /** Whether the viewer may remove this person (the Admin, before the game starts, never themselves). */
  canRemove?: boolean;
  /** Called with the Participant when the trash button is pressed; the screen then asks to confirm. */
  onRemove: (person: ParticipantRowProps["person"]) => void;
  /** An optional extra line, such as the Auction purse. */
  extra?: string;
}

/** The mark on the pill of someone with no Franchise yet. */
const NO_FRANCHISE_MARK = "–";

/**
 * One Participant as a frosted glass row: a pill with their Locked Franchise code (a dashed dash until then), their
 * name over what they have Locked, an Admin or You badge, and a large faint copy of the code in the corner. The Admin
 * also gets a trash button that sticks out of the row's right edge. The pill and the corner code are decoration; the
 * words "Locked MI" and "No franchise yet" carry the meaning. Whether someone is online or a Bot is never shown.
 *
 * @param props - The Participant, whether it is the viewer, and the remove callback.
 * @returns A list item.
 */
export default function ParticipantRow({
  person,
  isYou,
  canRemove = false,
  onRemove,
  extra,
}: ParticipantRowProps) {
  const code = person.locked ? person.franchise : null;
  return (
    <li className={code ? "row" : "row row-open"} data-franchise={code ?? undefined}>
      <span className="row-glass" aria-hidden="true">
        {code ? <b className="watermark">{code}</b> : null}
      </span>
      <span className="franchise-pill" aria-hidden="true">
        {code ?? NO_FRANCHISE_MARK}
      </span>
      <div className="row-who">
        <span className="row-name">{person.name}</span>
        <span className="row-status">
          {code ? (
            <>
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="5" y="11" width="14" height="9" rx="2.5" />
                <path className="shackle" d="M8 11V8a4 4 0 0 1 8 0v3" />
              </svg>
              <span>Locked {code}</span>
            </>
          ) : (
            <span>No franchise yet</span>
          )}
        </span>
        {extra ? <span className="row-extra">{extra}</span> : null}
      </div>
      <div className="row-badges">
        {person.isAdmin ? (
          <span className="row-badge">
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5z" />
            </svg>
            Admin
          </span>
        ) : null}
        {isYou ? <span className="row-badge">You</span> : null}
      </div>
      {canRemove ? (
        <button
          type="button"
          className="row-trash"
          aria-label={`Remove ${person.name}`}
          onClick={() => onRemove(person)}
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7" />
          </svg>
        </button>
      ) : null}
    </li>
  );
}
