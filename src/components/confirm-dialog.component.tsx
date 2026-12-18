import { type ReactNode, useEffect, useRef } from "react";

/** The inputs the confirmation dialog accepts. */
interface ConfirmDialogProps {
  /** Whether the dialog is showing. */
  open: boolean;
  /** The question, which also names the dialog for screen readers. */
  title: string;
  /** The words on the button that goes ahead, such as "Remove". */
  confirmLabel: string;
  /** What happens if they go ahead. */
  children: ReactNode;
  /** Called when they choose to go ahead. */
  onConfirm: () => void;
  /** Called when they cancel, press Escape or otherwise dismiss it. */
  onCancel: () => void;
}

/**
 * A confirmation built on the browser's own `<dialog>` element, so the page behind is blocked and Escape works for
 * free. Focus starts on Cancel (the safe choice) and goes back to whatever opened the dialog when it closes.
 *
 * @param props - Whether it is open, its question, labels and callbacks.
 * @returns The dialog.
 */
export default function ConfirmDialog({
  open,
  title,
  confirmLabel,
  children,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogElement = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const element = dialogElement.current;
    if (!element || !open) return;
    const opener = document.activeElement as HTMLElement | null;
    element.showModal();
    cancelButton.current?.focus();
    return () => {
      if (element.open) element.close();
      opener?.focus();
    };
  }, [open]);

  return (
    <dialog
      ref={dialogElement}
      className="confirm-dialog"
      aria-labelledby="confirm-dialog-title"
      onCancel={(event) => {
        // Let the screen decide: it closes the dialog by setting `open` to false.
        event.preventDefault();
        onCancel();
      }}
    >
      <h2 id="confirm-dialog-title">{title}</h2>
      <p className="muted">{children}</p>
      <div className="confirm-actions">
        <button type="button" className="button button-danger" onClick={onConfirm}>
          {confirmLabel}
        </button>
        <button ref={cancelButton} type="button" className="button-secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}
