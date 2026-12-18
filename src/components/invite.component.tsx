import { useState } from "react";
import { canShare, inviteLink, spellCode } from "./invite.service";

/** The inputs the invite accepts. */
interface InviteProps {
  /** The Lobby code to show and share. */
  code: string;
}

/** What is said after the link is copied. */
const COPIED = "Link copied.";
/** What is said when the browser refuses to copy: how to do it by hand. */
const COPY_FAILED = "Could not copy. Select the link above and copy it yourself.";

/**
 * The Lobby code as a large plate, with the full link as text and buttons to copy or share it. A screen reader hears
 * the code one character at a time, the plate itself is hidden from it, and the result of copying is announced politely.
 * Share only appears where the browser can share.
 *
 * @param props - The Lobby code.
 * @returns The invite section.
 */
export default function Invite({ code }: InviteProps) {
  const [message, setMessage] = useState("");
  const link = inviteLink(window.location.origin, code);
  const sharing = canShare(navigator);

  /** Copies the link and says whether it worked. */
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setMessage(COPIED);
    } catch {
      setMessage(COPY_FAILED);
    }
  }

  /** Opens the share sheet; closing it without sharing is not a problem worth announcing. */
  async function share() {
    try {
      await navigator.share({ title: "IPL Sim Lobby", url: link });
    } catch {
      // Dismissing the share sheet rejects the promise; nothing went wrong.
    }
  }

  return (
    <div className="invite">
      <span className="visually-hidden">Lobby code: {spellCode(code)}</span>
      <span className="code-plate code" aria-hidden="true">
        {[...code].map((character, position) => (
          // The code never reorders, so the position is a stable key.
          // biome-ignore lint/suspicious/noArrayIndexKey: a code can repeat a character
          <span key={position}>{character}</span>
        ))}
      </span>
      <div className="invite-actions">
        <button type="button" className="button-secondary" onClick={copy}>
          Copy link
        </button>
        {sharing ? (
          <button type="button" className="button-secondary" onClick={share}>
            Share
          </button>
        ) : null}
      </div>
      <p className="copy-status" aria-live="polite">
        {message}
      </p>
      <p className="invite-link muted">{link}</p>
    </div>
  );
}
