import { type ReactNode, useEffect, useId, useRef } from "react";

/** The inputs the drawer accepts. */
interface DrawerProps {
  /** Whether the drawer is showing. */
  open: boolean;
  /** The drawer's heading, which also names it for screen readers. */
  title: string;
  /** True to block the page behind (between Lots); false to leave it usable (while a Lot is live). */
  modal?: boolean;
  /** Called when the person closes it with the Close button or Escape. */
  onClose: () => void;
  /** What the drawer holds. */
  children: ReactNode;
}

/**
 * A panel that slides in from the right on wide screens and up from the bottom on narrow ones, built on the
 * browser's own `<dialog>`. It is not modal by default, so the Bid button and announcements stay reachable while a
 * Lot is live. Escape and the Close button close it, and focus goes back to whatever opened it.
 *
 * @param props - Whether it is open, its title, whether it blocks the page, and the close callback.
 * @returns The drawer.
 */
export default function Drawer({ open, title, modal = false, onClose, children }: DrawerProps) {
  const dialogElement = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const latestClose = useRef(onClose);
  latestClose.current = onClose;

  useEffect(() => {
    const element = dialogElement.current;
    if (!element || !open) return;
    const opener = document.activeElement as HTMLElement | null;
    if (modal) element.showModal();
    else element.show();
    closeButton.current?.focus();
    // A non-modal dialog gets no Escape handling from the browser, so listen for it on the page.
    /**
     * Closes the drawer when Escape is pressed anywhere on the page.
     *
     * @param event - The key press.
     */
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") latestClose.current();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      if (element.open) element.close();
      opener?.focus();
    };
  }, [open, modal]);

  return (
    <dialog
      ref={dialogElement}
      className="drawer"
      aria-labelledby={titleId}
      onCancel={(event) => {
        // The screen decides: it closes the drawer by setting `open` to false.
        event.preventDefault();
        onClose();
      }}
    >
      <header className="drawer-head">
        <h2 id={titleId}>{title}</h2>
        <button ref={closeButton} type="button" className="button-secondary" onClick={onClose}>
          Close
        </button>
      </header>
      <div className="drawer-body">{children}</div>
    </dialog>
  );
}
