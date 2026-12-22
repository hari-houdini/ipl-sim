import { type KeyboardEvent, type ReactNode, useState } from "react";

/** The inputs a tooltip accepts. */
interface TipProps {
  /** The tooltip's id, so the control can point at it with aria-describedby. */
  id: string;
  /** What the tooltip says. */
  tip: ReactNode;
  /** Set to leave the words for screen readers only, with nothing popping up. */
  quiet?: boolean;
  /** Extra class names for the wrapper. */
  className?: string;
  /** The control the tooltip belongs to. */
  children: ReactNode;
}

/**
 * A control with a tooltip above it. It shows on hover and keyboard focus, the pointer can move onto it, and Escape
 * hides it until the pointer or focus leaves (WCAG 1.4.13).
 *
 * @param props - The tooltip's id and words, whether it stays unseen, and the control.
 * @returns The control and its tooltip.
 */
export default function Tip({ id, tip, quiet = false, className = "", children }: TipProps) {
  const [dismissed, setDismissed] = useState(false);
  /**
   * Hides the tooltip on Escape.
   *
   * @param event - The key press inside the wrapper.
   */
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") setDismissed(true);
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only listens for Escape bubbling up from the control inside it
    <div
      className={`tip-wrap tip-above ${className}`}
      data-dismissed={dismissed || undefined}
      onKeyDown={onKeyDown}
      onPointerLeave={() => setDismissed(false)}
      onBlur={() => setDismissed(false)}
    >
      {children}
      <div id={id} className={quiet ? "visually-hidden" : "tip"}>
        {tip}
      </div>
    </div>
  );
}
