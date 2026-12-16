import type { FriendlyMessage } from "./lobby-error-message.service";

/** The inputs an alert accepts. */
interface AlertProps {
  /** What went wrong and what to do about it. */
  message: FriendlyMessage;
}

/**
 * A problem message that screen readers announce at once: the problem in bold, then the next step.
 *
 * @param props - The message to show.
 * @returns The alert paragraph.
 */
export default function Alert({ message }: AlertProps) {
  return (
    <p role="alert" className="notice">
      <strong>{message.problem}</strong> {message.action}
    </p>
  );
}
