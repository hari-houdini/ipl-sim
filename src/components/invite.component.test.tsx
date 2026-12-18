// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Invite from "./invite.component";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** The text of the polite message under the buttons. */
const status = () => document.querySelector(".copy-status")?.textContent;

/** The link the tests expect, built from the jsdom address. */
const LINK = `${window.location.origin}/lobby/K74Q2M`;

describe("Invite", () => {
  it("spells the code out for screen readers and shows the full link as text", () => {
    render(<Invite code="K74Q2M" />);
    expect(screen.getByText("Lobby code: K, 7, 4, Q, 2, M")).toBeTruthy();
    expect(screen.getByText(LINK)).toBeTruthy();
    expect(document.querySelector('[aria-hidden="true"].code-plate')?.textContent).toBe("K74Q2M");
  });

  it("copies the link and confirms politely", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<Invite code="K74Q2M" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await waitFor(() => expect(status()).toBe("Link copied."));
    expect(writeText).toHaveBeenCalledWith(LINK);
  });

  it("says what to do when copying is not allowed", async () => {
    vi.stubGlobal("navigator", {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error("blocked")) },
    });
    render(<Invite code="K74Q2M" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await waitFor(() => expect(status()).toMatch(/Could not copy.*select the link/i));
  });

  it("offers Share only where the browser supports it, and shares the link", () => {
    vi.stubGlobal("navigator", {});
    const { unmount } = render(<Invite code="K74Q2M" />);
    expect(screen.queryByRole("button", { name: "Share" })).toBeNull();
    unmount();
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { share });
    render(<Invite code="K74Q2M" />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    expect(share).toHaveBeenCalledWith({ title: "IPL Sim Lobby", url: LINK });
  });

  it("stays quiet when someone dismisses the share sheet", async () => {
    vi.stubGlobal("navigator", { share: vi.fn().mockRejectedValue(new Error("AbortError")) });
    render(<Invite code="K74Q2M" />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    await waitFor(() => expect(status()).toBe(""));
  });
});
