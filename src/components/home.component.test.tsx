// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./home.component";
import { hubTransport, hubWithCodes } from "./hub-transport.harness";
import type { LobbyTransport } from "./lobby-transport.types";

/** How long the success flare lasts before the Lobby opens, as the ticket asks for. */
const FLARE_MS = 400;

beforeEach(() => {
  delete document.documentElement.dataset.motion;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/**
 * Types into a labelled field.
 *
 * @param label - The field's label.
 * @param value - The text to enter.
 */
function type(label: RegExp | string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

/**
 * Switches the rocker to Join, as a visitor with a pointer would.
 */
function openJoin() {
  fireEvent.click(screen.getByRole("tab", { name: "Join" }));
}

/**
 * Renders Home for a person with a hub of their own.
 *
 * @param hub - The pretend directory of Lobbies.
 * @param viewer - The person's session ID.
 * @returns The entered-callback spy.
 */
function renderHome(hub = hubWithCodes(), viewer = "host") {
  const entered = vi.fn();
  render(<Home transport={hubTransport(hub, viewer)} onEntered={entered} />);
  return entered;
}

describe("hydration marker", () => {
  it("turns true once the screen is interactive", async () => {
    const { container } = render(
      <Home transport={hubTransport(hubWithCodes(), "host")} onEntered={() => {}} />,
    );
    await waitFor(() =>
      expect(container.querySelector("[data-hydrated]")?.getAttribute("data-hydrated")).toBe(
        "true",
      ),
    );
  });
});

describe("the page's words", () => {
  it("has one headline, one plain sentence and a three-step strip", () => {
    renderHome();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Run your own IPL season");
    const steps = screen.getByRole("list", { name: "How it works" });
    expect(Array.from(steps.querySelectorAll("li"), (item) => item.textContent)).toEqual([
      "1Bid at the Auction",
      "2Pick the Playing XI",
      "3Watch the season",
    ]);
  });
});

describe("the rocker", () => {
  it("is a tab list with Create selected and the Join form unreachable", () => {
    renderHome();
    const create = screen.getByRole("tab", { name: "Create" });
    const join = screen.getByRole("tab", { name: "Join" });
    expect(screen.getByRole("tablist", { name: "Lobby" })).toBeDefined();
    expect(create.getAttribute("aria-selected")).toBe("true");
    expect(join.getAttribute("aria-selected")).toBe("false");
    expect(create.tabIndex).toBe(0);
    expect(join.tabIndex).toBe(-1);
    expect(screen.queryByLabelText(/Lobby code/)).toBeNull();
    expect(document.querySelectorAll("[role=tabpanel]").length).toBe(1);
  });

  it("names each panel after its tab", () => {
    renderHome();
    expect(screen.getByRole("tabpanel", { name: "Create" })).toBeDefined();
    openJoin();
    expect(screen.getByRole("tabpanel", { name: "Join" })).toBeDefined();
  });

  it("selects Join when clicked and brings its form into reach", () => {
    renderHome();
    openJoin();
    expect(screen.getByRole("tab", { name: "Join" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByLabelText(/Lobby code/)).toBeDefined();
    expect(screen.queryByRole("button", { name: "Create Lobby" })).toBeNull();
  });

  it("moves with the arrow, Home and End keys, focusing the tab it selects", () => {
    renderHome();
    const create = screen.getByRole("tab", { name: "Create" });
    const join = screen.getByRole("tab", { name: "Join" });
    create.focus();
    fireEvent.keyDown(create, { key: "ArrowRight" });
    expect(join.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(join);
    fireEvent.keyDown(join, { key: "Home" });
    expect(create.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(create);
    fireEvent.keyDown(create, { key: "End" });
    expect(join.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(join, { key: "ArrowLeft" });
    expect(create.getAttribute("aria-selected")).toBe("true");
  });

  it("leaves other keys alone", () => {
    renderHome();
    const create = screen.getByRole("tab", { name: "Create" });
    fireEvent.keyDown(create, { key: "a" });
    expect(create.getAttribute("aria-selected")).toBe("true");
  });

  it("offers the other form below each form and focuses its first field", () => {
    renderHome();
    fireEvent.click(screen.getByRole("button", { name: "Join a Lobby" }));
    expect(document.activeElement).toBe(screen.getByLabelText(/Lobby code/));
    fireEvent.click(screen.getByRole("button", { name: "Create a Lobby" }));
    expect(document.activeElement).toBe(screen.getByLabelText(/Your display name/));
  });

  it("sets the field on the medallion to match the form, in words too", () => {
    renderHome();
    const medal = document.querySelector("[data-field]");
    expect(medal?.getAttribute("data-field")).toBe("create");
    expect(medal?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByText(/Attacking field/)).toBeDefined();
    openJoin();
    expect(medal?.getAttribute("data-field")).toBe("join");
    expect(screen.getByText(/Spread field/)).toBeDefined();
  });
});

describe("the display name", () => {
  it("is shared between the two forms", () => {
    renderHome();
    type(/Your display name/, "Hari");
    openJoin();
    expect((screen.getByLabelText(/Your display name/) as HTMLInputElement).value).toBe("Hari");
    type(/Your display name/, "Hari K");
    fireEvent.click(screen.getByRole("tab", { name: "Create" }));
    expect((screen.getByLabelText(/Your display name/) as HTMLInputElement).value).toBe("Hari K");
  });

  it("keeps the nickname autofill hint and the length limit", () => {
    renderHome();
    const field = screen.getByLabelText(/Your display name/);
    expect(field.getAttribute("autocomplete")).toBe("nickname");
    expect(field.getAttribute("maxlength")).toBe("24");
  });
});

describe("creating a Lobby", () => {
  it("creates a Lobby with the chosen timing and goes to its code", async () => {
    const hub = hubWithCodes("ABC234");
    document.documentElement.dataset.motion = "paused";
    const entered = renderHome(hub);
    type(/Your display name/, "Hari");
    fireEvent.click(screen.getByRole("radio", { name: /Relaxed/ }));
    fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    await waitFor(() => expect(entered).toHaveBeenCalledWith("ABC234"));
    const view = hub.connect("ABC234", "host");
    expect(view.kind === "snapshot" && view.snapshot.timing).toBe("relaxed");
  });

  it("offers Standard and Relaxed as radio buttons, Standard first", () => {
    renderHome();
    const standard = screen.getByRole("radio", { name: /Standard/ });
    const relaxed = screen.getByRole("radio", { name: /Relaxed/ });
    expect(standard).toHaveProperty("checked", true);
    expect(relaxed).toHaveProperty("checked", false);
    expect(standard.getAttribute("name")).toBe(relaxed.getAttribute("name"));
    expect(screen.getByRole("group", { name: "Timing" })).toBeDefined();
    fireEvent.click(relaxed);
    expect(relaxed).toHaveProperty("checked", true);
    expect(standard).toHaveProperty("checked", false);
  });

  it("limits the name length", () => {
    renderHome();
    expect(screen.getByLabelText(/Your display name/).getAttribute("maxlength")).toBe("24");
  });

  it("refuses an inappropriate name with an alert from the server", async () => {
    renderHome();
    type(/Your display name/, "sh1t");
    fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/not allowed/);
  });
});

describe("mistakes on a form", () => {
  it("ties a missing name to its field and moves focus there", async () => {
    const entered = renderHome();
    fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    const field = screen.getByLabelText(/Your display name/);
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect(field.getAttribute("aria-invalid")).toBe("true");
    const message = document.getElementById(field.getAttribute("aria-describedby") ?? "");
    expect(message?.textContent).toMatch(/Enter a display name/);
    expect(entered).not.toHaveBeenCalled();
  });

  it("shows no mistake before anything is submitted", () => {
    renderHome();
    expect(screen.getByLabelText(/Your display name/).hasAttribute("aria-invalid")).toBe(false);
  });

  it("clears a mistake once the person edits that field", async () => {
    renderHome();
    fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    const field = screen.getByLabelText(/Your display name/);
    await waitFor(() => expect(field.getAttribute("aria-invalid")).toBe("true"));
    type(/Your display name/, "H");
    expect(field.hasAttribute("aria-invalid")).toBe(false);
    expect(field.getAttribute("aria-describedby")).toBeNull();
  });

  it("reports a bad code and a missing name together and focuses the code first", async () => {
    const entered = renderHome();
    openJoin();
    fireEvent.click(screen.getByRole("button", { name: "Join Lobby" }));
    const code = screen.getByLabelText(/Lobby code/);
    const name = screen.getByLabelText(/Your display name/);
    await waitFor(() => expect(document.activeElement).toBe(code));
    expect(code.getAttribute("aria-invalid")).toBe("true");
    expect(name.getAttribute("aria-invalid")).toBe("true");
    const codeHelp = (code.getAttribute("aria-describedby") ?? "").split(" ");
    expect(codeHelp.length).toBe(2);
    const text = codeHelp.map((id) => document.getElementById(id)?.textContent).join(" ");
    expect(text).toMatch(/six letters and numbers/);
    expect(entered).not.toHaveBeenCalled();
  });

  it("focuses the name when only the name needs fixing", async () => {
    renderHome();
    openJoin();
    type(/Lobby code/, "abc234");
    fireEvent.click(screen.getByRole("button", { name: "Join Lobby" }));
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByLabelText(/Your display name/)),
    );
  });

  it("starts fresh when the person switches form", async () => {
    renderHome();
    fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    await waitFor(() =>
      expect(screen.getByLabelText(/Your display name/).getAttribute("aria-invalid")).toBe("true"),
    );
    openJoin();
    expect(screen.getByLabelText(/Your display name/).hasAttribute("aria-invalid")).toBe(false);
  });
});

describe("joining a Lobby", () => {
  /**
   * Creates a Lobby as the host and returns a Home screen for a friend.
   *
   * @param prepare - Optional changes to the Lobby before the friend arrives.
   * @returns The entered-callback spy.
   */
  function friendHome(prepare: (hub: ReturnType<typeof hubWithCodes>) => void = () => {}) {
    const hub = hubWithCodes("ABC234");
    hub.create("host", { name: "Hari", timing: "standard" });
    prepare(hub);
    const entered = renderHome(hub, "friend");
    openJoin();
    return entered;
  }

  /**
   * Fills the Join form and sends it.
   *
   * @param code - The code to type.
   * @param name - The name to type.
   */
  function submitJoin(code: string, name = "Ann") {
    type(/Lobby code/, code);
    type(/Your display name/, name);
    fireEvent.click(screen.getByRole("button", { name: "Join Lobby" }));
  }

  it("joins with a code and a name, then goes to the Lobby", async () => {
    document.documentElement.dataset.motion = "paused";
    const entered = friendHome();
    submitJoin("abc234");
    await waitFor(() => expect(entered).toHaveBeenCalledWith("ABC234"));
  });

  it("shows the code in capitals as it is typed", () => {
    friendHome();
    type(/Lobby code/, "abc234");
    expect((screen.getByLabelText(/Lobby code/) as HTMLInputElement).value).toBe("ABC234");
  });

  it("keeps the code field plain: no spell-check, no autofill, capitals on a phone", () => {
    friendHome();
    const field = screen.getByLabelText(/Lobby code/);
    expect(field.getAttribute("spellcheck")).toBe("false");
    expect(field.getAttribute("autocomplete")).toBe("off");
    expect(field.getAttribute("autocapitalize")).toBe("characters");
    expect(field.getAttribute("inputmode")).toBe("text");
    expect(field.getAttribute("maxlength")).toBe("6");
  });

  it("explains a code that cannot be right without asking the server", async () => {
    const entered = friendHome();
    submitJoin("AB1");
    await waitFor(() =>
      expect(screen.getByLabelText(/Lobby code/).getAttribute("aria-invalid")).toBe("true"),
    );
    expect(document.body.textContent).toMatch(/six letters and numbers/);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(entered).not.toHaveBeenCalled();
  });

  it("says when no Lobby has the code, and what to do", async () => {
    friendHome();
    submitJoin("ZZZ999");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/No Lobby has that code/);
    expect(alert.textContent).toMatch(/create a Lobby of your own/);
  });

  it("says when the Lobby is full", async () => {
    friendHome((hub) => {
      for (let index = 1; index < 10; index += 1) {
        hub.send("ABC234", `fan-${index}`, { type: "join", name: `Fan ${index}` });
      }
    });
    submitJoin("ABC234");
    expect((await screen.findByRole("alert")).textContent).toMatch(/full/);
  });

  it("says when the game has already started", async () => {
    friendHome((hub) => {
      hub.send("ABC234", "host", { type: "lock", franchise: "MI" });
      hub.send("ABC234", "host", { type: "advance" });
    });
    submitJoin("ABC234");
    expect((await screen.findByRole("alert")).textContent).toMatch(/already started/);
  });

  it("says when the name is taken", async () => {
    friendHome();
    submitJoin("ABC234", "hari");
    expect((await screen.findByRole("alert")).textContent).toMatch(/already has that name/);
  });
});

describe("entering the Lobby", () => {
  it("announces politely and flares for about 400 ms before entering", async () => {
    vi.useFakeTimers();
    const entered = renderHome(hubWithCodes("ABC234"));
    type(/Your display name/, "Hari");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    });
    const status = screen.getByRole("status");
    expect(status.textContent).toMatch(/Entering the Lobby/);
    expect(document.querySelector("[data-flare=true]")).not.toBeNull();
    expect(entered).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(FLARE_MS);
    });
    expect(entered).toHaveBeenCalledWith("ABC234");
  });

  it("does not let the form be sent twice while the flare plays", async () => {
    vi.useFakeTimers();
    const hub = hubWithCodes("ABC234", "DEF567");
    const entered = renderHome(hub);
    type(/Your display name/, "Hari");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    });
    expect(screen.getByRole("button", { name: "Create Lobby" })).toHaveProperty("disabled", true);
    act(() => {
      vi.advanceTimersByTime(FLARE_MS);
    });
    expect(entered).toHaveBeenCalledTimes(1);
  });

  it("enters at once, with no flare, when motion is paused", async () => {
    document.documentElement.dataset.motion = "paused";
    const entered = renderHome(hubWithCodes("ABC234"));
    type(/Your display name/, "Hari");
    fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    await waitFor(() => expect(entered).toHaveBeenCalledWith("ABC234"));
    expect(document.querySelector("[data-flare=true]")).toBeNull();
    expect(screen.getByRole("status").textContent).toMatch(/Entering the Lobby/);
  });

  it("enters at once when the system asks for reduced motion", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce") }));
    const entered = renderHome(hubWithCodes("ABC234"));
    type(/Your display name/, "Hari");
    fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    await waitFor(() => expect(entered).toHaveBeenCalledWith("ABC234"));
  });

  it("stops the wait if the screen goes away first", async () => {
    vi.useFakeTimers();
    const entered = vi.fn();
    const { unmount } = render(
      <Home transport={hubTransport(hubWithCodes("ABC234"), "host")} onEntered={entered} />,
    );
    type(/Your display name/, "Hari");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    });
    unmount();
    act(() => {
      vi.advanceTimersByTime(FLARE_MS);
    });
    expect(entered).not.toHaveBeenCalled();
  });
});

describe("while a request is out", () => {
  it("keeps the rocker where it is, so the answer shows on the form that asked", async () => {
    vi.useFakeTimers();
    renderHome(hubWithCodes("ABC234"));
    type(/Your display name/, "Hari");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    });
    fireEvent.click(screen.getByRole("tab", { name: "Join" }));
    expect(screen.getByRole("tab", { name: "Create" }).getAttribute("aria-selected")).toBe("true");
  });
});

describe("when the server cannot be reached", () => {
  it("tells the person to check their connection", async () => {
    const broken: LobbyTransport = {
      create: () => Promise.reject(new Error("offline")),
      send: () => Promise.reject(new Error("offline")),
      connect: () => Promise.reject(new Error("offline")),
    };
    render(<Home transport={broken} onEntered={() => {}} />);
    type(/Your display name/, "Hari");
    fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/connection/);
  });
});
