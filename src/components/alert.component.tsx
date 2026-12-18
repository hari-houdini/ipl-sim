import type { FriendlyMessage } from "./lobby-error-message.service";

/** The inputs an alert accepts. */
interface AlertProps {
  /** What went wrong and what to do about it. */
  message: FriendlyMessage;
}

/**
 * A problem message that screen readers announce at once: an icon, the problem in bold, then the next step. The icon is decoration, so the words carry the meaning.
 *
 * @param props - The message to show.
 * @returns The alert paragraph.
 */
export default function Alert({ message }: AlertProps) {
  return (
    <p role="alert" className="notice">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6M12 16.5v.5" />
      </svg>
      <span>
        <strong>{message.problem}</strong> {message.action}
      </span>
    </p>
  );
}
