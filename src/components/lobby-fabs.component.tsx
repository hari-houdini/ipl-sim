import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import Invite from "./invite.component";

/** One person as the floating people list needs them. */
export interface FabPerson {
  /** The person's id, used to ask for their removal. */
  id: string;
  /** The name shown beside the avatar. */
  name: string;
  /** The Franchise they chose, if any. */
  franchise: string | null;
  /** Whether they have Locked that Franchise; only then does their avatar take its colour. */
  locked: boolean;
  /** Whether they are the Admin, who wears the floating crown. */
  isAdmin: boolean;
  /** Whether this is the person looking at the screen. */
  isYou: boolean;
  /** An optional extra line, such as the Auction purse. */
  extra?: string;
}

/** The inputs the floating buttons accept. */
interface LobbyFabsProps {
  /** The Lobby code to show and share. */
  code: string;
  /** A sentence about the Lobby under the code: the timing and how many places are taken. */
  details: string;
  /** Everyone to list, in the order given; the Admin is moved to the top. */
  people: FabPerson[];
  /** The ids of the people the viewer may remove (the Admin, before the game starts, never themselves). */
  removableIds: string[];
  /** Called with the person when their trash button is pressed; the screen then asks to confirm. */
  onRemove: (person: { id: string; name: string }) => void;
  /** The actions at the foot of the invite panel, such as the next step and Leave Lobby. */
  children?: ReactNode;
}

/** Which panel is open: none, the invite, or the people. */
type Panel = "invite" | "people" | null;

/**
 * Draws a plain icon from one path, hidden from screen readers.
 *
 * @param props - The icon's single SVG path.
 * @returns The icon.
 */
function Icon({ path }: { path: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

/** The SVG path for the link icon on the invite button. */
const LINK_ICON =
  "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1";
/** The SVG path for the people icon on the main button. */
const PEOPLE_ICON =
  "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.2a3.5 3.5 0 0 1 0 6.6";
/** The SVG path for the cross shown on an open button. */
const CLOSE_ICON = "M6 6l12 12M18 6L6 18";
/** The SVG path for the Remove button's bin. */
const TRASH_ICON =
  "M4 7h16M10 11v6M14 11v6M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7";

/**
 * Two buttons in the game dock: one opens the invite (code, copy, share, timing and the Lobby actions), the other
 * a speed dial of everyone in the Lobby, each as a name chip beside a round avatar. The Admin wears a floating crown
 * instead of a badge, and screen readers hear "(Admin)" and "(you)" after the name. Only one panel is open at a time;
 * Escape or a press outside closes it, and closed panels cannot be reached by keyboard or screen reader.
 *
 * @param props - The code, details, people, who can be removed, the remove callback and the panel's actions.
 * @returns The floating buttons and their panels.
 */
export default function LobbyFabs({
  code,
  details,
  people,
  removableIds,
  onRemove,
  children,
}: LobbyFabsProps) {
  const [open, setOpen] = useState<Panel>(null);
  const root = useRef<HTMLDivElement>(null);
  const inviteToggle = useRef<HTMLButtonElement>(null);
  const peopleToggle = useRef<HTMLButtonElement>(null);
  const inviteHeading = useRef<HTMLHeadingElement>(null);
  const peopleHeading = useRef<HTMLHeadingElement>(null);
  const adminFirst = [
    ...people.filter((person) => person.isAdmin),
    ...people.filter((person) => !person.isAdmin),
  ];

  // Opening a panel moves focus to its heading, so a screen reader starts reading there.
  useEffect(() => {
    if (open === "invite") inviteHeading.current?.focus();
    if (open === "people") peopleHeading.current?.focus();
  }, [open]);

  // A press anywhere outside the buttons and panels closes whatever is open.
  useEffect(() => {
    if (!open) return;
    /**
     * Closes the open panel when the press landed outside the buttons and panels.
     *
     * @param event - The press on the page.
     */
    const close = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  /**
   * Opens a panel, or closes it when it is already the open one.
   *
   * @param panel - The panel whose button was pressed.
   */
  function toggle(panel: "invite" | "people") {
    setOpen(open === panel ? null : panel);
  }

  /**
   * Closes the panel on Escape and puts focus back on the button that opened it.
   *
   * @param event - The key press bubbling up from inside the buttons and panels.
   */
  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "Escape" || !open) return;
    (open === "invite" ? inviteToggle : peopleToggle).current?.focus();
    setOpen(null);
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only listens for Escape bubbling up from the buttons and panels inside it
    <div ref={root} className="lobby-fabs" data-open={open ?? undefined} onKeyDown={onKeyDown}>
      <section
        id="invite-panel"
        className="fab-panel fab-invite"
        aria-labelledby="invite-panel-heading"
        inert={open !== "invite"}
      >
        <h2 id="invite-panel-heading" ref={inviteHeading} tabIndex={-1}>
          Invite friends
        </h2>
        <Invite code={code} />
        <p className="fab-details">{details}</p>
        {children ? <div className="lobby-actions">{children}</div> : null}
      </section>
      <section
        id="people-panel"
        className="fab-people"
        aria-labelledby="people-panel-heading"
        inert={open !== "people"}
      >
        <h2 id="people-panel-heading" ref={peopleHeading} tabIndex={-1} className="visually-hidden">
          People in the Lobby
        </h2>
        {/* A long list scrolls on small screens, so the keyboard must be able to reach it to scroll. */}
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region must be focusable */}
        <ul aria-label="Participants" className="fab-dial" tabIndex={0}>
          {adminFirst.map((person) => (
            <li key={person.id} className="fab-person">
              <span className="fab-chip">
                <span className="fab-name">
                  {person.name}
                  {person.isAdmin || person.isYou ? (
                    <span className="visually-hidden">
                      {person.isAdmin ? " (Admin)" : ""}
                      {person.isYou ? " (you)" : ""}
                    </span>
                  ) : null}
                </span>
                {person.locked && person.franchise ? (
                  <span className="fab-franchise">
                    <span className="visually-hidden">Franchise </span>
                    {person.franchise}
                  </span>
                ) : null}
                {person.extra ? <span className="fab-extra">{person.extra}</span> : null}
                {removableIds.includes(person.id) ? (
                  <button
                    type="button"
                    className="fab-remove"
                    aria-label={`Remove ${person.name}`}
                    onClick={() => onRemove({ id: person.id, name: person.name })}
                  >
                    <Icon path={TRASH_ICON} />
                  </button>
                ) : null}
              </span>
              <span
                className="fab-avatar"
                data-franchise={person.locked ? (person.franchise ?? undefined) : undefined}
                aria-hidden="true"
              >
                {person.isAdmin ? (
                  <svg className="crown" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                    <path d="M3 8l4.5 4L12 4l4.5 8L21 8l-2 11H5z" />
                  </svg>
                ) : null}
                {[...person.name][0]?.toUpperCase()}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <div className="fab-buttons">
        <button
          ref={inviteToggle}
          type="button"
          className="fab fab-small"
          aria-label="Invite friends"
          aria-expanded={open === "invite"}
          aria-controls="invite-panel"
          onClick={() => toggle("invite")}
        >
          <span className="fab-icon fab-icon-open">
            <Icon path={LINK_ICON} />
          </span>
          <span className="fab-icon fab-icon-close">
            <Icon path={CLOSE_ICON} />
          </span>
        </button>
        <button
          ref={peopleToggle}
          id="people-fab"
          type="button"
          className="fab fab-main"
          aria-label={`People, ${people.length} in the Lobby`}
          aria-expanded={open === "people"}
          aria-controls="people-panel"
          onClick={() => toggle("people")}
        >
          <span className="fab-icon fab-icon-open">
            <Icon path={PEOPLE_ICON} />
          </span>
          <span className="fab-icon fab-icon-close">
            <Icon path={CLOSE_ICON} />
          </span>
          <span className="fab-count" aria-hidden="true">
            {people.length}
          </span>
        </button>
      </div>
    </div>
  );
}
