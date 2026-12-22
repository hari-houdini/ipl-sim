// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { autoPickXi } from "../server/game/xi-rules.engine";
import { hiddenRatingsOf } from "../server/mock/mock-pool.const";
import { hubTransport, hubWithClock, hubWithCodes, publicId } from "./hub-transport.harness";
import LobbyScreen from "./lobby-screen.component";
import type { LobbyTransport } from "./lobby-transport.types";

beforeAll(() => {
  // jsdom has no dialogs, so give it the methods the confirmation and the drawers use.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.show = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});

afterEach(cleanup);

/** How often the screens check for news in tests, so live updates show up quickly. */
const FAST_POLL_MS = 10;

/**
 * Reads everything the polite announcement areas currently say.
 *
 * @returns Their text, joined.
 */
function announcedNow() {
  return screen
    .getAllByRole("status", { hidden: true })
    .map((area) => area.textContent)
    .join(" ");
}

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
    await screen.findByText("Lobby code: A, B, C, 2, 3, 4");
    expect(screen.getByText(/Standard timing/)).toBeTruthy();
    const people = within(screen.getByRole("list", { name: "Participants" })).getAllByRole(
      "listitem",
    );
    expect(people.map((item) => item.textContent)).toEqual([
      expect.stringContaining("Hari"),
      expect.stringContaining("Ann"),
    ]);
    expect(people[0].textContent).toMatch(/\(Admin\)/);
    expect(people[1].textContent).toMatch(/\(you\)/);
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
    await waitFor(() => expect(announcedNow()).toMatch(/Bo joined/));
  });

  it("updates live when someone is removed", async () => {
    const hub = lobbyWithAnn();
    hub.send("ABC234", "bo", { type: "join", name: "Bo" });
    show(hub, "ann");
    await screen.findByText("Bo");
    hub.send("ABC234", "host", { type: "remove", id: publicId(hub, "ABC234", "bo") });
    await waitFor(() => expect(screen.queryByText("Bo")).toBeNull());
    expect(announcedNow()).toMatch(/Bo was removed by the Admin/);
  });
});

describe("who sees which controls", () => {
  it("shows Remove only to the Admin, and no Start step at all", async () => {
    const hub = lobbyWithAnn();
    show(hub, "host");
    await screen.findByText("Ann");
    expect(screen.queryByRole("button", { name: "Start game" })).toBeNull();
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
    expect(screen.getByRole("dialog", { name: "Remove Ann?" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(screen.queryByText("Ann")).toBeNull());
  });

  it("moves focus to the people button after a removal, so it is not lost", async () => {
    const hub = lobbyWithAnn();
    show(hub, "host");
    fireEvent.click(await screen.findByRole("button", { name: "Remove Ann" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("button", { name: /^People, / })),
    );
  });

  it("keeps a Participant when the Admin cancels the removal", async () => {
    const hub = lobbyWithAnn();
    show(hub, "host");
    fireEvent.click(await screen.findByRole("button", { name: "Remove Ann" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Ann")).toBeTruthy();
  });

  it("starts Franchise selection as soon as someone is in the Lobby", async () => {
    const hub = lobbyWithAnn();
    show(hub, "host");
    expect(await screen.findByRole("heading", { name: "Franchise selection" })).toBeTruthy();
  });

  it("takes Remove away once the Auction has started", async () => {
    const hub = lobbyWithAnn();
    hub.send("ABC234", "host", { type: "lock", franchise: "CSK" });
    hub.send("ABC234", "ann", { type: "lock", franchise: "MI" });
    hub.send("ABC234", "host", { type: "advance" });
    show(hub, "host");
    await screen.findAllByText("Ann");
    expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull();
  });

  it("shows only the human players while people are choosing, never the Bots", async () => {
    const { hub, clock } = hubWithClock("ABC234");
    hub.create("host", { name: "Hari", timing: "standard" });
    hub.send("ABC234", "ann", { type: "join", name: "Ann" });
    // Run out the Deadline, so the Bots fill the eight empty Franchises while the stage is still Franchise selection.
    for (let tick = 0; tick < 19; tick += 1) {
      clock.advance(5000);
      hub.connect("ABC234", "host");
      hub.connect("ABC234", "ann");
    }
    show(hub, "ann");
    await screen.findByText("Ann");
    expect(screen.queryByText(/Bot/)).toBeNull();
    expect(screen.getByText(/2 of 10 places taken/)).toBeTruthy();
    expect(screen.getAllByText("Taken").length).toBe(8);
  });
});

describe("moving between stages", () => {
  /** The pretend device clock the screen reads, so tests can run out the Deadline. */
  let deviceNow = 0;

  /**
   * Shows the Lobby screen in Franchise selection for one person, with Hari as Admin and Ann and Bo in the Lobby.
   *
   * @param viewer - Who is looking.
   * @param lockedBy - Who has Locked a Franchise already.
   * @param timing - Standard or Relaxed.
   * @returns The hub and the spy on `send`.
   */
  function inSelection(
    viewer: string,
    lockedBy: string[] = [],
    timing: "standard" | "relaxed" = "standard",
  ) {
    deviceNow = 0;
    const hub = hubWithCodes("ABC234");
    hub.create("host", { name: "Hari", timing });
    hub.send("ABC234", "ann", { type: "join", name: "Ann" });
    hub.send("ABC234", "bo", { type: "join", name: "Bo" });
    for (const who of lockedBy) {
      hub.send("ABC234", who, {
        type: "lock",
        franchise: who === "host" ? "MI" : who === "ann" ? "CSK" : "RCB",
      });
    }
    const transport = hubTransport(hub, viewer);
    const send = vi.spyOn(transport, "send");
    render(
      <LobbyScreen
        code="ABC234"
        transport={transport}
        pollMs={FAST_POLL_MS}
        now={() => deviceNow}
        clockTickMs={FAST_POLL_MS}
      />,
    );
    return { hub, send };
  }

  it("lets a Participant pick and Lock a Franchise, and shows everyone else it is taken", async () => {
    const { hub } = inSelection("ann");
    fireEvent.click(await screen.findByRole("radio", { name: /Mumbai Indians \(MI\)/ }));
    fireEvent.click(screen.getByRole("button", { name: "Lock Franchise" }));
    expect(await screen.findByText(/You locked Mumbai Indians/)).toBeTruthy();
    const other = hubTransport(hub, "bo");
    const view = await other.connect("ABC234");
    expect(
      view.kind === "snapshot" &&
        view.snapshot.participants.find((person) => person.name === "Ann"),
    ).toMatchObject({
      franchise: "MI",
      locked: true,
    });
  });

  it("updates the taken state live when someone else Locks", async () => {
    const { hub } = inSelection("bo");
    const dc = await screen.findByRole("radio", { name: /Delhi Capitals \(DC\)/ });
    expect((dc as HTMLInputElement).disabled).toBe(false);
    hub.send("ABC234", "ann", { type: "lock", franchise: "DC" });
    await waitFor(() =>
      expect(
        (
          screen.getByRole("radio", {
            name: /Delhi Capitals \(DC\).*taken by Ann/,
          }) as HTMLInputElement
        ).disabled,
      ).toBe(true),
    );
  });

  it("lets someone Unlock and pick again until the Deadline", async () => {
    inSelection("ann", ["ann"]);
    fireEvent.click(await screen.findByRole("button", { name: "Unlock" }));
    fireEvent.click(await screen.findByRole("radio", { name: /Delhi Capitals \(DC\)/ }));
    fireEvent.click(screen.getByRole("button", { name: "Lock Franchise" }));
    expect(await screen.findByText(/You locked Delhi Capitals/)).toBeTruthy();
  });

  it("makes Franchises final once the Deadline has passed", async () => {
    inSelection("ann", ["ann"]);
    await screen.findByRole("button", { name: "Unlock" });
    deviceNow += 91_000;
    expect(await screen.findByText(/Franchises are final/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Unlock" })).toBeNull();
  });

  it("shows the Admin the picker too, above the advance control", async () => {
    inSelection("host");
    expect(await screen.findByRole("radio", { name: /Mumbai Indians \(MI\)/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Advance to Auction" })).toBeTruthy();
  });

  it("shows the Admin an advance control that names the next stage and says who they are waiting for", async () => {
    inSelection("host", ["host", "bo"]);
    const button = await screen.findByRole("button", { name: "Advance to Auction" });
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText(/Waiting for Ann to Lock a Franchise/)).toBeTruthy();
    expect(screen.getByText(/Next: Auction/)).toBeTruthy();
  });

  it("enables it once everyone has Locked, and moves everyone on when pressed", async () => {
    const { hub } = inSelection("host", ["host", "ann", "bo"]);
    fireEvent.click(await screen.findByRole("button", { name: "Advance to Auction" }));
    await screen.findByRole("heading", { name: "Auction" });
    expect(hub.connect("ABC234", "ann")).toMatchObject({ snapshot: { phase: "auction" } });
  });

  it("shows no picker once the Auction has started", async () => {
    const hub = lobbyWithAnn();
    hub.send("ABC234", "host", { type: "lock", franchise: "CSK" });
    hub.send("ABC234", "ann", { type: "lock", franchise: "MI" });
    hub.send("ABC234", "host", { type: "advance" });
    show(hub, "ann");
    await screen.findByRole("heading", { name: "Auction" });
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("puts Advance, Lock, the clock, Invite and People together in one bar of game controls", async () => {
    inSelection("host");
    const bar = within(await screen.findByRole("region", { name: "Game controls" }));
    expect(bar.getByRole("button", { name: "Advance to Auction" })).toBeTruthy();
    expect(bar.getByRole("button", { name: "Lock Franchise" })).toBeTruthy();
    expect(bar.getByRole("group", { name: "Time left" })).toBeTruthy();
    expect(bar.getByRole("button", { name: "Invite friends" })).toBeTruthy();
    expect(bar.getByRole("button", { name: /People, / })).toBeTruthy();
    const panel = within(screen.getByRole("region", { name: "Invite friends" }));
    expect(panel.queryByRole("button", { name: "Advance to Auction" })).toBeNull();
    expect(panel.getByRole("button", { name: "Leave Lobby" })).toBeTruthy();
  });

  it("marks everyone else as waiting for the Admin, by name, from the start of a stage", async () => {
    inSelection("ann");
    const bar = within(await screen.findByRole("region", { name: "Game controls" }));
    expect(bar.getByRole("img", { name: "Waiting for Hari" })).toBeTruthy();
  });

  it("dresses the bar in the Franchise you are considering, and beats harder as time runs out", async () => {
    inSelection("ann");
    const bar = await screen.findByRole("region", { name: "Game controls" });
    expect(bar.getAttribute("data-franchise")).toBeNull();
    expect(bar.getAttribute("data-pulse")).toBe("calm");
    fireEvent.click(screen.getByRole("radio", { name: /\(DC\)/ }));
    expect(bar.getAttribute("data-franchise")).toBe("DC");
    deviceNow += 82_000;
    await waitFor(() => expect(bar.getAttribute("data-pulse")).toBe("urgent"));
  });

  it("keeps an open panel open when the stage changes", async () => {
    const { hub } = inSelection("host", ["host", "ann", "bo"]);
    fireEvent.click(await screen.findByRole("button", { name: "Invite friends" }));
    hub.send("ABC234", "host", { type: "advance" });
    await screen.findByRole("heading", { name: "Auction" });
    const toggle = screen.getByRole("button", { name: "Invite friends" });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
  });

  it("shows no Advance popup during the Auction, though screen readers still hear why it waits", async () => {
    const hub = lobbyWithAnn();
    hub.send("ABC234", "host", { type: "lock", franchise: "CSK" });
    hub.send("ABC234", "ann", { type: "lock", franchise: "MI" });
    hub.send("ABC234", "host", { type: "advance" });
    show(hub, "host");
    await screen.findByRole("heading", { name: "Auction" });
    const bar = screen.getByRole("region", { name: "Game controls" });
    const advance = within(bar).getByRole("button", { name: "Advance to Playing XI" });
    const described = document.getElementById(advance.getAttribute("aria-describedby") ?? "");
    expect(described?.textContent).toMatch(/The Auction is still under way/);
    expect(advance.closest(".tip-wrap")?.querySelector(".tip")).toBeNull();
    // No Lot is done yet, so the ring round the button is empty rather than looking ready.
    expect(advance.querySelector(".orb-ring circle")?.getAttribute("stroke-dashoffset")).toBe("1");
  });

  it("dresses the bar in your Franchise's colours, and keeps them after Franchise selection", async () => {
    const hub = lobbyWithAnn();
    hub.send("ABC234", "host", { type: "lock", franchise: "CSK" });
    hub.send("ABC234", "ann", { type: "lock", franchise: "MI" });
    hub.send("ABC234", "host", { type: "advance" });
    show(hub, "ann");
    await screen.findByRole("heading", { name: "Auction" });
    const bar = screen.getByRole("region", { name: "Game controls" });
    expect(bar.getAttribute("data-franchise")).toBe("MI");
  });

  it("shows everyone else a waiting message that says what comes next", async () => {
    inSelection("ann", ["host"]);
    expect(await screen.findByText(/Waiting for the Admin to move on to the Auction/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Advance/ })).toBeNull();
  });

  it("counts down 1:30 on Standard timing and 3:00 on Relaxed", async () => {
    inSelection("ann");
    expect(await screen.findByText("1:30")).toBeTruthy();
    cleanup();
    inSelection("ann", [], "relaxed");
    expect(await screen.findByText("3:00")).toBeTruthy();
  });

  it("lets the Admin move on after the Deadline, but never moves on by itself", async () => {
    const { send } = inSelection("host", ["host"]);
    const button = await screen.findByRole("button", { name: "Advance to Auction" });
    expect(button.getAttribute("aria-disabled")).toBe("true");
    deviceNow += 91_000;
    await waitFor(() => expect(screen.getByText("0:00")).toBeTruthy());
    await waitFor(() => expect(button.getAttribute("aria-disabled")).toBeNull());
    expect(screen.getByRole("heading", { name: "Franchise selection" })).toBeTruthy();
    expect(send).not.toHaveBeenCalledWith("ABC234", { type: "advance" });
  });
});

describe("when people drop out", () => {
  /**
   * Reads everything the polite announcement areas currently say.
   *
   * @returns Their text, joined.
   */
  function announced() {
    return screen
      .getAllByRole("status", { hidden: true })
      .map((area) => area.textContent)
      .join(" ");
  }

  /**
   * Shows the Lobby screen for one person in a started game with Hari (Admin), Ann and Bo.
   *
   * @param viewer - Who is looking.
   * @returns The hub.
   */
  function startedGame(viewer: string) {
    const hub = hubWithCodes("ABC234");
    hub.create("host", { name: "Hari", timing: "standard" });
    hub.send("ABC234", "ann", { type: "join", name: "Ann" });
    hub.send("ABC234", "bo", { type: "join", name: "Bo" });
    hub.send("ABC234", "host", { type: "lock", franchise: "CSK" });
    hub.send("ABC234", "ann", { type: "lock", franchise: "MI" });
    hub.send("ABC234", "bo", { type: "lock", franchise: "RCB" });
    hub.send("ABC234", "host", { type: "advance" });
    show(hub, viewer);
    return hub;
  }

  it("tells someone who leaves a started game that a Bot has taken over and they cannot rejoin", async () => {
    startedGame("ann");
    fireEvent.click(await screen.findByRole("button", { name: "Leave Lobby" }));
    expect(await screen.findByText(/A Bot has taken over your Franchise/)).toBeTruthy();
    expect(screen.getByText(/cannot rejoin/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Join Lobby" })).toBeNull();
    expect(screen.getByRole("link", { name: "Back to Home" })).toBeTruthy();
  });

  it("tells someone who left before the game started that they left, and lets them go home", async () => {
    const hub = lobbyWithAnn();
    show(hub, "ann");
    fireEvent.click(await screen.findByRole("button", { name: "Leave Lobby" }));
    expect(await screen.findByText(/You left the Lobby/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Home" })).toBeTruthy();
  });

  it("announces a Bot taking over politely, without badging anyone as a Bot", async () => {
    const hub = startedGame("host");
    await screen.findAllByText("Ann");
    hub.send("ABC234", "ann", { type: "leave" });
    await waitFor(() => expect(announced()).toMatch(/Ann left, and a Bot took over/));
    expect(screen.queryByText("Bot")).toBeNull();
  });

  it("makes another human the Admin when the Admin leaves, tells everyone, and gives them the controls", async () => {
    const hub = lobbyWithAnn();
    show(hub, "ann");
    expect(await screen.findByRole("heading", { name: "Franchise selection" })).toBeTruthy();
    hub.send("ABC234", "host", { type: "leave" });
    expect(await screen.findByRole("button", { name: "Advance to Auction" })).toBeTruthy();
    expect(announced()).toMatch(/Ann is now the Admin/);
  });

  it("tells someone who dropped out before the game started that they left, not that they were removed", async () => {
    const hub = lobbyWithAnn();
    show(hub, "ann");
    await screen.findByRole("button", { name: "Leave Lobby" });
    hub.send("ABC234", "ann", { type: "leave" });
    expect(await screen.findByText(/You left the Lobby/)).toBeTruthy();
    expect(screen.queryByText(/removed/i)).toBeNull();
  });

  it("still tells someone the Admin removed that they were removed", async () => {
    const hub = lobbyWithAnn();
    show(hub, "ann");
    await screen.findByRole("button", { name: "Leave Lobby" });
    hub.send("ABC234", "host", { type: "remove", id: publicId(hub, "ABC234", "ann") });
    expect(await screen.findByText(/The Admin removed you/)).toBeTruthy();
  });

  it("says the Lobby has ended when a Lobby that was showing is removed", async () => {
    const hub = lobbyWithAnn();
    const inner = hubTransport(hub, "ann");
    let removedNow = false;
    const transport: LobbyTransport = {
      ...inner,
      connect: async (code, lastSeq) =>
        removedNow ? { kind: "missing" } : inner.connect(code, lastSeq),
    };
    render(<LobbyScreen code="ABC234" transport={transport} pollMs={FAST_POLL_MS} />);
    await screen.findByText("Hari");
    removedNow = true;
    expect(await screen.findByText(/This Lobby has ended/)).toBeTruthy();
  });

  it("shows a clear 'this Lobby has ended' screen once no humans remain", async () => {
    const hub = lobbyWithAnn();
    hub.send("ABC234", "host", { type: "lock", franchise: "CSK" });
    hub.send("ABC234", "ann", { type: "lock", franchise: "MI" });
    hub.send("ABC234", "host", { type: "advance" });
    show(hub, "stranger");
    await screen.findByText(/started/i);
    hub.send("ABC234", "ann", { type: "leave" });
    hub.send("ABC234", "host", { type: "leave" });
    expect(await screen.findByText(/This Lobby has ended/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Home" })).toBeTruthy();
  });
});

describe("the Auction", () => {
  /**
   * Reads everything the polite announcement areas currently say.
   *
   * @returns Their text, joined.
   */
  function announced() {
    return screen
      .getAllByRole("status", { hidden: true })
      .map((area) => area.textContent)
      .join(" ");
  }

  /**
   * Starts an Auction with Hari (Admin, session `host`) and Ann (session `ann`), both Locked, and shows it to one person.
   *
   * @param viewer - Who is looking.
   * @returns The hub and its clock.
   */
  function inAuction(viewer: string) {
    const { hub, clock } = hubWithClock("ABC234");
    hub.create("host", { name: "Hari", timing: "standard" });
    hub.send("ABC234", "ann", { type: "join", name: "Ann" });
    hub.send("ABC234", "host", { type: "lock", franchise: "CSK" });
    hub.send("ABC234", "ann", { type: "lock", franchise: "MI" });
    hub.send("ABC234", "host", { type: "advance" });
    show(hub, viewer);
    return { hub, clock };
  }

  /**
   * Reads the price the next bid must be.
   *
   * @param hub - The hub.
   * @returns The lowest allowed bid, in lakh.
   */
  function nextPrice(hub: ReturnType<typeof hubWithCodes>) {
    const view = hub.connect("ABC234", "host");
    if (view.kind !== "snapshot" || !view.snapshot.auction?.lot) throw new Error("no Lot");
    return view.snapshot.auction.lot.nextBidLakh;
  }

  it("shows the Lot in its preview with only the permitted facts", async () => {
    inAuction("ann");
    expect(await screen.findByText(/Bidding opens in 3 seconds/)).toBeTruthy();
    expect(screen.getByText("Overall rating")).toBeTruthy();
    expect(screen.queryByText(/batting|bowling|fielding|clutch|consistency/i)).toBeNull();
    expect(screen.getByText(/Your Purse/)).toBeTruthy();
  });

  it("lets you bid once the preview is over, and shows you lead", async () => {
    const { clock } = inAuction("ann");
    await screen.findByText(/Bidding opens in/);
    clock.advance(3000);
    await screen.findByText(/Bidding is open/);
    fireEvent.click(screen.getByRole("button", { name: /^Bid/ }));
    expect(await screen.findByText(/You lead/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Bid/ }).getAttribute("aria-disabled")).toBe("true");
  });

  it("shows everyone the new price and leader straight away", async () => {
    const { hub, clock } = inAuction("ann");
    await screen.findByText(/Bidding opens in/);
    clock.advance(3000);
    hub.send("ABC234", "host", { type: "bid", lot: 1, amountLakh: nextPrice(hub) });
    expect(await screen.findByText(/Led by Hari/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Bid/ }).getAttribute("aria-disabled")).toBeNull();
  });

  it("announces each bid and sale politely, and stays silent while paused", async () => {
    const { hub, clock } = inAuction("ann");
    await screen.findByText(/Bidding opens in/);
    clock.advance(3000);
    hub.send("ABC234", "host", { type: "bid", lot: 1, amountLakh: nextPrice(hub) });
    await waitFor(() => expect(announced()).toMatch(/Hari bid/));
    fireEvent.click(screen.getByRole("button", { name: "Pause announcements" }));
    expect(
      screen.getByRole("button", { name: "Resume announcements" }).getAttribute("aria-pressed"),
    ).toBe("true");
    expect(announced()).not.toMatch(/Hari bid/);
    clock.advance(8000);
    await screen.findByText(/Lot 2 of/);
    fireEvent.click(screen.getByRole("button", { name: "Resume announcements" }));
    await waitFor(() => expect(announced()).toMatch(/Hari bought .* for /));
  });

  it("updates Purse and Squad counters when a Lot is won", async () => {
    const { hub, clock } = inAuction("host");
    await screen.findByText(/Bidding opens in/);
    clock.advance(3000);
    await screen.findByText(/Bidding is open/);
    const price = nextPrice(hub);
    fireEvent.click(screen.getByRole("button", { name: /^Bid/ }));
    await screen.findByText(/You lead/);
    clock.advance(8000);
    await screen.findByText(/Lot 2 of/);
    expect(screen.getAllByText(/1 of 15/).length).toBeGreaterThan(0);
    const view = hub.connect("ABC234", "host");
    expect(view.kind === "snapshot" && view.snapshot.participants[0].purseLakh).toBe(
      10_000 - price,
    );
  });

  it("keeps the Squad rules behind a dock button, with nothing listed under the Auction", async () => {
    inAuction("ann");
    const dock = await screen.findByRole("region", { name: "Game controls" });
    expect(screen.queryByRole("list", { name: "Squad requirements" })).toBeNull();
    fireEvent.click(within(dock).getByRole("button", { name: /^Squad rules/ }));
    expect(screen.getByRole("list", { name: "Squad requirements" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: /Left/ })).toBeTruthy();
  });

  it("after the last Lot, shows the auto-filled Squad and waits for the Admin", async () => {
    const { hub, clock } = inAuction("ann");
    await screen.findByText(/Bidding opens in/);
    for (let step = 0; step < 300; step += 1) {
      clock.advance(5000);
      hub.connect("ABC234", "host");
      hub.connect("ABC234", "ann");
    }
    expect((await screen.findAllByText(/All Lots are done/)).length).toBeGreaterThan(0);
    // The stage and the dock marker already say who everyone waits for, so no extra panel.
    expect(screen.queryByText(/Waiting for the Admin to move on/)).toBeNull();
    expect(screen.getByRole("img", { name: "Waiting for Hari" })).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Players" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Mumbai Indians/ }));
    expect(screen.getByRole("list", { name: "Players" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Filled automatically: [1-9]/ })).toBeTruthy();
  });

  it("keeps the Bid button in place so keyboard focus is not lost when a bid lands", async () => {
    const { hub, clock } = inAuction("ann");
    await screen.findByText(/Bidding opens in/);
    clock.advance(3000);
    await screen.findByText(/Bidding is open/);
    const button = screen.getByRole("button", { name: /^Bid/ });
    button.focus();
    hub.send("ABC234", "host", { type: "bid", lot: 1, amountLakh: nextPrice(hub) });
    await screen.findByText(/Led by Hari/);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /^Bid/ }));
  });
});

describe("the Playing XI", () => {
  /**
   * Plays an Auction with nobody bidding to its end, moves to the Playing XI and shows the screen to one person.
   *
   * @param viewer - Who is looking.
   * @returns The hub and its clock.
   */
  function inPlayingXi(viewer: string) {
    const { hub, clock } = hubWithClock("ABC234");
    hub.create("host", { name: "Hari", timing: "standard" });
    hub.send("ABC234", "ann", { type: "join", name: "Ann" });
    hub.send("ABC234", "host", { type: "lock", franchise: "CSK" });
    hub.send("ABC234", "ann", { type: "lock", franchise: "MI" });
    hub.send("ABC234", "host", { type: "advance" });
    for (let step = 0; step < 300; step += 1) {
      clock.advance(5000);
      hub.connect("ABC234", "host");
      hub.connect("ABC234", "ann");
    }
    hub.send("ABC234", "host", { type: "advance" });
    show(hub, viewer);
    return { hub, clock };
  }

  /**
   * Reads a Participant's Squad as the hub shows it.
   *
   * @param hub - The hub.
   * @param name - Their display name.
   * @returns Their Cricketers.
   */
  function squadOf(hub: ReturnType<typeof hubWithCodes>, name: string) {
    const view = hub.connect("ABC234", "host");
    if (view.kind !== "snapshot") throw new Error("no snapshot");
    const person = view.snapshot.participants.find((other) => other.name === name);
    return (person?.squad ?? []).map((entry) => entry.cricketer);
  }

  it("shows the picker with a Deadline countdown and Squad of fifteen", async () => {
    inPlayingXi("ann");
    expect(await screen.findByRole("heading", { name: "Playing XI" })).toBeTruthy();
    expect(screen.getByText(/Time left in Playing XI/)).toBeTruthy();
    expect(screen.getByText(/0 of 11 chosen/)).toBeTruthy();
    expect(screen.getAllByRole("checkbox")).toHaveLength(15);
  });

  it("Locks a legal XI from the screen, and everyone else sees only that it is Locked", async () => {
    const { hub } = inPlayingXi("ann");
    await screen.findByText(/0 of 11 chosen/);
    const squad = squadOf(hub, "Ann");
    const pick = autoPickXi(squad, hiddenRatingsOf);
    if (!pick?.impactPlayer) throw new Error("no legal XI");
    const nameOf = (id: string) => squad.find((member) => member.id === id)?.name ?? id;
    for (const id of pick.xi) {
      fireEvent.click(screen.getByRole("checkbox", { name: new RegExp(`^${nameOf(id)}\\b`) }));
    }
    fireEvent.click(
      screen.getByRole("radio", { name: new RegExp(`^${nameOf(pick.impactPlayer)}\\b`) }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Lock Playing XI" }));
    expect(await screen.findByRole("button", { name: "Unlock Playing XI" })).toBeTruthy();
    const host = hub.connect("ABC234", "host");
    expect(
      host.kind === "snapshot" &&
        host.snapshot.participants.find((person) => person.name === "Ann")?.xiLocked,
    ).toBe(true);
    expect(host.kind === "snapshot" && host.snapshot.yourXi).toBeNull();
  });

  it("can be Unlocked and Locked again", async () => {
    const { hub } = inPlayingXi("ann");
    await screen.findByText(/0 of 11 chosen/);
    const pick = autoPickXi(squadOf(hub, "Ann"), hiddenRatingsOf);
    if (!pick?.impactPlayer) throw new Error("no legal XI");
    hub.send("ABC234", "ann", { type: "setXI", xi: pick.xi, impactPlayer: pick.impactPlayer });
    fireEvent.click(await screen.findByRole("button", { name: "Unlock Playing XI" }));
    expect(await screen.findByRole("button", { name: "Lock Playing XI" })).toBeTruthy();
  });

  it("picks an XI for anyone who misses the Deadline, tells them, and waits for the Admin", async () => {
    const { hub, clock } = inPlayingXi("ann");
    await screen.findByText(/0 of 11 chosen/);
    for (let step = 0; step < 40; step += 1) {
      clock.advance(5000);
      hub.connect("ABC234", "host");
      hub.connect("ABC234", "ann");
    }
    expect(await screen.findByRole("button", { name: "Unlock Playing XI" })).toBeTruthy();
    expect(screen.getByText(/Waiting for the Admin to move on to the League Phase/)).toBeTruthy();
    await waitFor(() =>
      expect(document.body.textContent).toMatch(/Playing XIs? (was|were) picked automatically/),
    );
    expect(screen.getByRole("list", { name: "Batting order" }).children).toHaveLength(11);
  });
});

/**
 * Gets a Lobby to the League Phase (Auction played out, Playing XIs auto-picked) and shows it to one person.
 *
 * @param viewer - Who is looking.
 * @returns The hub and its clock.
 */
function inLeague(viewer: string) {
  const { hub, clock } = hubWithClock("ABC234");
  hub.create("host", { name: "Hari", timing: "standard" });
  hub.send("ABC234", "ann", { type: "join", name: "Ann" });
  hub.send("ABC234", "host", { type: "lock", franchise: "CSK" });
  hub.send("ABC234", "ann", { type: "lock", franchise: "MI" });
  hub.send("ABC234", "host", { type: "advance" });
  /**
   * Lets time pass with both people present.
   *
   * @param steps - How many five-second steps.
   */
  const pass = (steps: number) => {
    for (let step = 0; step < steps; step += 1) {
      clock.advance(5000);
      hub.connect("ABC234", "host");
      hub.connect("ABC234", "ann");
    }
  };
  pass(300);
  hub.send("ABC234", "host", { type: "advance" });
  pass(40);
  hub.send("ABC234", "host", { type: "advance" });
  show(hub, viewer);
  return { hub, pass };
}

describe("the League Phase", () => {
  it("reveals result cards and a League table on the shared clock, the same for both people", async () => {
    const { hub, pass } = inLeague("ann");
    expect(await screen.findByRole("heading", { name: "League Phase" })).toBeTruthy();
    expect(screen.getByText(/0 of 70 matches played/)).toBeTruthy();
    pass(2);
    await waitFor(() => expect(screen.getByRole("list", { name: "Result cards" })).toBeTruthy());
    const shown = Array.from(screen.getByRole("list", { name: "Result cards" }).children).length;
    const host = hub.connect("ABC234", "host");
    expect(host.kind === "snapshot" && host.snapshot.league?.revealed.length).toBe(shown);
    expect(screen.getByRole("table", { name: "League table" })).toBeTruthy();
  });

  it("marks your own Franchise's matches", async () => {
    const { pass } = inLeague("ann");
    await screen.findByText(/0 of 70 matches played/);
    pass(60);
    await waitFor(() => expect(document.body.textContent).toMatch(/Your match/));
    expect(document.querySelectorAll(".own-match").length).toBeGreaterThan(0);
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
    // Having joined, Cy is treated as one of the Participants: no join form, and a waiting message instead.
    expect(await screen.findByText(/Waiting for the Admin to move on/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Join Lobby" })).toBeNull();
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
    hub.send("ABC234", "host", { type: "lock", franchise: "CSK" });
    hub.send("ABC234", "ann", { type: "lock", franchise: "MI" });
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
          ? { ...reply, deltas: reply.deltas.slice(1) }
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

describe("the Eliminators", () => {
  /**
   * Plays the League to its end and has the Admin start the Eliminators, then shows them to one person.
   *
   * @param viewer - Who is looking.
   * @returns The hub and a way to let time pass.
   */
  function inEliminators(viewer: string) {
    const { hub, pass } = inLeague(viewer);
    cleanup();
    pass(45);
    expect(hub.send("ABC234", "host", { type: "advance" }).ok).toBe(true);
    show(hub, viewer);
    return { hub, pass };
  }

  it("shows Qualifier 1 live to everyone once the Admin starts them", async () => {
    inEliminators("ann");
    expect(await screen.findByRole("heading", { name: "Eliminators" })).toBeTruthy();
    expect(await screen.findByRole("heading", { name: /^Qualifier 1: / })).toBeTruthy();
    expect(screen.getByText("Live now.")).toBeTruthy();
  });

  it("lets a human whose Franchise is in the match skip it for everyone", async () => {
    const { hub } = inEliminators("ann");
    fireEvent.click(await screen.findByRole("button", { name: "Vote to skip this match" }));
    await screen.findByRole("heading", { name: /^Eliminator: / });
    const host = hub.connect("ABC234", "host");
    expect(host.kind === "snapshot" && host.snapshot.eliminators?.matches[0].result).not.toBeNull();
  });

  it("tells a human who is not playing that they are watching", async () => {
    inEliminators("host");
    expect(await screen.findByText("You are watching this one.")).toBeTruthy();
  });

  it("shows the bracket and, once the Final is won, the Eliminators-ended screen", async () => {
    const { pass } = inEliminators("ann");
    expect(await screen.findByRole("list", { name: "Bracket" })).toBeTruthy();
    pass(17);
    expect(await screen.findByRole("heading", { name: "The Eliminators are over" })).toBeTruthy();
    expect(screen.getByText("The Admin moves everyone on to the Awards.")).toBeTruthy();
    expect(screen.getAllByText(/are the champions\./)).toHaveLength(1);
    expect(screen.queryByText(/is under way/)).toBeNull();
  });
});

describe("the Awards", () => {
  /**
   * Plays through the Eliminators, has the Admin move to the Awards and shows them to one person.
   *
   * @param viewer - Who is looking.
   * @returns The hub.
   */
  function inAwards(viewer: string) {
    const { hub, pass } = inLeague(viewer);
    cleanup();
    pass(45);
    hub.send("ABC234", "host", { type: "advance" });
    pass(17);
    expect(hub.send("ABC234", "host", { type: "advance" }).ok).toBe(true);
    show(hub, viewer);
    return { hub };
  }

  it("shows every Award, the same list to everyone, with a way to save them", async () => {
    inAwards("ann");
    expect(await screen.findByRole("heading", { name: "Awards" })).toBeTruthy();
    const list = await screen.findByRole("list", { name: "Awards" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(7);
    expect(screen.getByRole("button", { name: "Save results as image" })).toBeTruthy();
    expect(screen.queryByText(/is under way/)).toBeNull();
  });

  it("counts down the thirty minutes the Lobby stays readable", async () => {
    inAwards("ann");
    expect(await screen.findByText(/Time left in Awards/)).toBeTruthy();
  });

  it("keeps the League scorecards open to browse", async () => {
    inAwards("ann");
    expect(await screen.findByRole("list", { name: "Result cards" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Vote to skip/ })).toBeNull();
  });

  it("keeps the bracket and every Eliminators result open to browse, without the move-on panel", async () => {
    inAwards("ann");
    expect(await screen.findByRole("list", { name: "Bracket" })).toBeTruthy();
    expect(screen.getByRole("list", { name: "Matches" })).toBeTruthy();
    expect(screen.queryByText("The Eliminators are over")).toBeNull();
  });

  it("lets the Admin move on to the Awards from the Eliminators", async () => {
    const { hub, pass } = inLeague("host");
    cleanup();
    pass(45);
    hub.send("ABC234", "host", { type: "advance" });
    pass(17);
    show(hub, "host");
    fireEvent.click(await screen.findByRole("button", { name: "Advance to Awards" }));
    expect(await screen.findByRole("list", { name: "Awards" })).toBeTruthy();
  });
});
