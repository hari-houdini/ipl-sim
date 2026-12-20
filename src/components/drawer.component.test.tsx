// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Drawer from "./drawer.component";

/** Which method opened the dialog last, so tests can tell modal from non-modal. */
const opened: string[] = [];

beforeAll(() => {
  // jsdom has no dialogs yet, so give it the three methods the component uses.
  HTMLDialogElement.prototype.show = function show() {
    opened.push("show");
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.showModal = function showModal() {
    opened.push("showModal");
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(() => {
  cleanup();
  opened.length = 0;
});

/** A button that opens the drawer, so focus return can be checked. */
function Harness({ modal = false, onClosed }: { modal?: boolean; onClosed?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Drawer
        open={open}
        title="Upcoming"
        modal={modal}
        onClose={() => {
          setOpen(false);
          onClosed?.();
        }}
      >
        <p>Inside</p>
      </Drawer>
    </>
  );
}

describe("the drawer", () => {
  it("is named by its title and holds its content once open", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("dialog", { name: "Upcoming" })).toBeTruthy();
    expect(screen.getByText("Inside")).toBeTruthy();
  });

  it("opens without blocking the page while a Lot is live, and modally otherwise", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(opened).toEqual(["show"]);
    cleanup();
    opened.length = 0;
    render(<Harness modal />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(opened).toEqual(["showModal"]);
  });

  it("closes with the Close button and returns focus to what opened it", () => {
    const onClosed = vi.fn();
    render(<Harness onClosed={onClosed} />);
    const opener = screen.getByRole("button", { name: "Open" });
    opener.focus();
    fireEvent.click(opener);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClosed).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(opener);
  });

  it("closes on Escape pressed anywhere, even when the drawer does not block the page", () => {
    const onClosed = vi.fn();
    render(<Harness onClosed={onClosed} />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onClosed).toHaveBeenCalledOnce();
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(onClosed).toHaveBeenCalledOnce();
  });

  it("closes on Escape", () => {
    const onClosed = vi.fn();
    render(<Harness onClosed={onClosed} />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    const cancel = new Event("cancel", { cancelable: true });
    screen.getByRole("dialog").dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(onClosed).toHaveBeenCalledOnce();
  });
});
