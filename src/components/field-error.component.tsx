import type { FriendlyMessage } from "./lobby-error-message.service";

/** The inputs a field error accepts. */
interface FieldErrorProps {
  /** The id the field's `aria-describedby` points at. */
  id: string;
  /** What is wrong with the field and what to do about it. */
  message: FriendlyMessage;
}

/**
 * The mistake under one field: an icon, the problem in bold, then the next step. The field points at it with
 * `aria-describedby`, so a screen reader reads it when the field takes focus. The icon is decoration.
 *
 * @param props - The element id and the message.
 * @returns The error paragraph.
 */
export default function FieldError({ id, message }: FieldErrorProps) {
  return (
    <p id={id} className="field-error">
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
