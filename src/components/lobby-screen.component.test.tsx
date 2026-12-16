// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { hubTransport, hubWithCodes, publicId } from "./hub-transport.harness";
import LobbyScreen from "./lobby-screen.component";
import type { LobbyTransport } from "./lobby-transport.types";

afterEach(cleanup);

/** How often the screens check for news in tests, so live updates show up quickly. */
const FAST_POLL_MS = 10;

/**
 * Makes a hub with a Lobby ABC234 whose Admin is `host` ("Hari") and one friend `ann` ("Ann").
 *
 * @returns The hub.
 */
function lobbyWithAnn() {
  const hub = hubWithCodes("ABC234");
  hub.create("host", { name: "Hari", timing: "standard" });
  hub.send("ABC234", "ann", { type: "join", name: "Ann" });
  return hub;
}

/**
 * Shows the Lobby screen for one person.
 *
 * @param hub - The shared hub.
 * @param viewer - Who is looking.
 */
function show(hub: ReturnType<typeof hubWithCodes>, viewer: string) {
  render(<LobbyScreen code="ABC234" transport={hubTransport(hub, viewer)} pollMs={FAST_POLL_MS} />);
}

describe("the Lobby list", () => {
  it("shows the code, the timing, who is in and who is Admin", async () => {
    show(lobbyWithAnn(), "ann");
    await screen.findByText("ABC234");
    expect(screen.getByText(/Standard timing/)).toBeTruthy();
    const people = within(screen.getByRole("list", { name: "Participants" })).getAllByRole(
      "listitem",
    );
    expect(people.map((item) => item.textContent)).toEqual([
      expect.stringContaining("Hari"),
      expect.stringContaining("Ann"),
    ]);
    expect(people[0].textContent).toMatch(/Admin/);
    expect(people[1].textContent).toMatch(/you/);
    expect(screen.getByText(/2 of 10/)).toBeTruthy();
  });

  it("shows Relaxed timing", async () => {
    const hub = hubWithCodes("ABC234");
    hub.create("host", { name: "Hari", timing: "relaxed" });
    show(hub, "host");
    expect(await screen.findByText(/Relaxed timing/)).toBeTruthy();
  });

  it("updates live when someone joins, and announces it politely", async () => {
    const hub = lobbyWithAnn();
    show(hub, "host");
    await screen.findByText("Ann");
    hub.send("ABC234", "bo", { type: "join", name: "Bo" });
    await screen.findByText("Bo");
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/Bo joined/));
  });

  it("updates live when someone is removed", async () => {
    const hub = lobbyWithAnn();
    hub.send("ABC234", "bo", { type: "join", name: "Bo" });
    show(hub, "ann");
    await screen.findByText("Bo");
    hub.send("ABC234", "host", { type: "remove", id: publicId(hub, "ABC234", "bo") });
    await waitFor(() => expect(screen.queryByText("Bo")).toBeNull());
    expect(screen.getByRole("status").textContent).toMatch(/Bo was removed by the Admin/);
  });
});

describe("who sees which controls", () => {
  it("shows Start and Remove only to the Admin", async () => {
    const hub = lobbyWithAnn();
    show(hub, "host");
    await screen.findByText("Ann");
    expect(screen.getByRole("button", { name: "Start game" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove Ann" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Remove Hari" })).toBeNull();
    cleanup();
    show(hub, "ann");
    await screen.findByText("Ann");
    expect(screen.queryByRole("button", { name: "Start game" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull();
  });

  it("lets the Admin remove a Participant, who then sees why they are gone", async () => {
    const hub = lobbyWithAnn();
    show(hub, "ann");
    await screen.findByText("Hari");
    hub.send("ABC234", "host", { type: "remove", id: publicId(hub, "ABC234", "ann") });
    const gone = await screen.findByRole("alert");
    expect(gone.textContent).toMatch(/removed you/);
    expect(screen.getByRole("link", { name: /Back to Home/ })).toBeTruthy();
  });

  it("removes a Participant when the Admin presses Remove", async () => {
    const hub = lobbyWithAnn();
    show(hub, "host");
    fireEvent.click(await screen.findByRole("button", { name: "Remove Ann" }));
    await waitFor(() => expect(screen.queryByText("Ann")).toBeNull());
  });

  it("starts the game for everyone and takes the controls away", async () => {
    const hub = lobbyWithAnn();
    show(hub, "host");
    fireEvent.click(await screen.findByRole("button", { name: "Start game" }));
    expect(await screen.findByText(/game has started/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Start game" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull();
  });
});

describe("opening a Lobby link", () => {
  it("offers a join form to someone who is not in the Lobby yet", async () => {
    const hub = lobbyWithAnn();
    show(hub, "newcomer");
    fireEvent.change(await screen.findByLabelText("Your display name"), {
      target: { value: "Cy" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Join Lobby" }));
    expect(await screen.findByRole("list", { name: "Participants" })).toBeTruthy();
    await screen.findByText("Cy");
  });

  it("shows why a join was refused", async () => {
    const hub = lobbyWithAnn();
    show(hub, "newcomer");
    fireEvent.change(await screen.findByLabelText("Your display name"), {
      target: { value: "ann" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Join Lobby" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/already has that name/);
  });

  it("says the game has started instead of offering a join form", async () => {
    const hub = lobbyWithAnn();
    hub.send("ABC234", "host", { type: "advance" });
    show(hub, "newcomer");
    expect((await screen.findByRole("alert")).textContent).toMatch(/already started/);
    expect(screen.queryByRole("button", { name: "Join Lobby" })).toBeNull();
  });

  it("says when no Lobby has the code", async () => {
    render(
      <LobbyScreen
        code="NOPE22"
        transport={hubTransport(hubWithCodes(), "viewer")}
        pollMs={FAST_POLL_MS}
      />,
    );
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/No Lobby has that code/);
    expect(screen.getByRole("link", { name: /Back to Home/ })).toBeTruthy();
  });
});

describe("a flaky connection", () => {
  it("says it is reconnecting and recovers", async () => {
    const hub = lobbyWithAnn();
    const real = hubTransport(hub, "host");
    let down = false;
    const flaky: LobbyTransport = {
      ...real,
      connect: (code, lastSeq) =>
        down ? Promise.reject(new Error("offline")) : real.connect(code, lastSeq),
    };
    render(<LobbyScreen code="ABC234" transport={flaky} pollMs={FAST_POLL_MS} />);
    await screen.findByText("Ann");
    down = true;
    expect(await screen.findByText(/Reconnecting/)).toBeTruthy();
    down = false;
    await waitFor(() => expect(screen.queryByText(/Reconnecting/)).toBeNull());
  });

  it("asks for a fresh snapshot when events were missed", async () => {
    const hub = lobbyWithAnn();
    const real = hubTransport(hub, "host");
    let dropEvents = false;
    const lossy: LobbyTransport = {
      ...real,
      connect: async (code, lastSeq) => {
        const reply = await real.connect(code, lastSeq);
        // Pretend the first event after joining was lost on the way.
        return dropEvents && reply.kind === "deltas"
          ? { kind: "deltas", deltas: reply.deltas.slice(1) }
          : reply;
      },
    };
    render(<LobbyScreen code="ABC234" transport={lossy} pollMs={FAST_POLL_MS} />);
    await screen.findByText("Ann");
    dropEvents = true;
    hub.send("ABC234", "bo", { type: "join", name: "Bo" });
    hub.send("ABC234", "cy", { type: "join", name: "Cy" });
    await screen.findByText("Cy");
    await screen.findByText("Bo");
  });
});
