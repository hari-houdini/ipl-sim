// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "./home.component";
import { hubTransport, hubWithCodes } from "./hub-transport.harness";
import type { LobbyTransport } from "./lobby-transport.types";

afterEach(cleanup);

/**
 * Types into a labelled field.
 *
 * @param label - The field's label.
 * @param value - The text to enter.
 */
function type(label: RegExp | string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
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

describe("creating a Lobby", () => {
  it("creates a Lobby with the chosen timing and goes to its code", async () => {
    const hub = hubWithCodes("ABC234");
    const entered = vi.fn();
    render(<Home transport={hubTransport(hub, "host")} onEntered={entered} />);
    fireEvent.change(screen.getByLabelText("Your display name", { selector: "#create-name" }), {
      target: { value: "Hari" },
    });
    fireEvent.click(screen.getByRole("radio", { name: /Relaxed/ }));
    fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    await waitFor(() => expect(entered).toHaveBeenCalledWith("ABC234"));
    const view = hub.connect("ABC234", "host");
    expect(view.kind === "snapshot" && view.snapshot.timing).toBe("relaxed");
  });

  it("defaults to Standard timing", async () => {
    const hub = hubWithCodes("ABC234");
    render(<Home transport={hubTransport(hub, "host")} onEntered={() => {}} />);
    expect(screen.getByRole("radio", { name: /Standard/ })).toHaveProperty("checked", true);
  });

  it("asks for a name before creating", async () => {
    const entered = vi.fn();
    render(<Home transport={hubTransport(hubWithCodes(), "host")} onEntered={entered} />);
    fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/display name/i);
    expect(entered).not.toHaveBeenCalled();
  });

  it("refuses an inappropriate name with a clear message", async () => {
    render(<Home transport={hubTransport(hubWithCodes(), "host")} onEntered={() => {}} />);
    fireEvent.change(document.querySelector("#create-name") as Element, {
      target: { value: "sh1t" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/not allowed/);
  });

  it("limits the name length", () => {
    render(<Home transport={hubTransport(hubWithCodes(), "host")} onEntered={() => {}} />);
    expect(document.querySelector("#create-name")?.getAttribute("maxlength")).toBe("24");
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
    const entered = vi.fn();
    render(<Home transport={hubTransport(hub, "friend")} onEntered={entered} />);
    return entered;
  }

  it("joins with a code and a name, then goes to the Lobby", async () => {
    const entered = friendHome();
    type(/Lobby code/, "abc234");
    fireEvent.change(document.querySelector("#join-name") as Element, { target: { value: "Ann" } });
    fireEvent.click(screen.getByRole("button", { name: "Join Lobby" }));
    await waitFor(() => expect(entered).toHaveBeenCalledWith("ABC234"));
  });

  it("explains a code that cannot be right without asking the server", async () => {
    const entered = friendHome();
    type(/Lobby code/, "AB1");
    fireEvent.change(document.querySelector("#join-name") as Element, { target: { value: "Ann" } });
    fireEvent.click(screen.getByRole("button", { name: "Join Lobby" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/six letters and numbers/);
    expect(entered).not.toHaveBeenCalled();
  });

  it("says when no Lobby has the code, and what to do", async () => {
    friendHome();
    type(/Lobby code/, "ZZZ999");
    fireEvent.change(document.querySelector("#join-name") as Element, { target: { value: "Ann" } });
    fireEvent.click(screen.getByRole("button", { name: "Join Lobby" }));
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
    type(/Lobby code/, "ABC234");
    fireEvent.change(document.querySelector("#join-name") as Element, { target: { value: "Ann" } });
    fireEvent.click(screen.getByRole("button", { name: "Join Lobby" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/full/);
  });

  it("says when the game has already started", async () => {
    friendHome((hub) => {
      hub.send("ABC234", "host", { type: "advance" });
    });
    type(/Lobby code/, "ABC234");
    fireEvent.change(document.querySelector("#join-name") as Element, { target: { value: "Ann" } });
    fireEvent.click(screen.getByRole("button", { name: "Join Lobby" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/already started/);
  });

  it("says when the name is taken", async () => {
    friendHome();
    type(/Lobby code/, "ABC234");
    fireEvent.change(document.querySelector("#join-name") as Element, {
      target: { value: "hari" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Join Lobby" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/already has that name/);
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
    fireEvent.change(document.querySelector("#create-name") as Element, {
      target: { value: "Hari" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Lobby" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/connection/);
  });
});
