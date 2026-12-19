// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import FranchisePicker from "./franchise-picker.component";

afterEach(cleanup);

/** The participants used in the tests: Hari and Ann hold Franchises, Bo has not chosen. */
const PARTICIPANTS = [
  {
    id: "p1",
    name: "Hari",
    franchise: "CSK",
    locked: true,
    isAdmin: true,
    isBot: false,
    purseLakh: 10_000,
    squad: [],
    xiLocked: false,
  },
  {
    id: "p2",
    name: "Ann",
    franchise: "MI",
    locked: true,
    isAdmin: false,
    isBot: false,
    purseLakh: 10_000,
    squad: [],
    xiLocked: false,
  },
  {
    id: "p3",
    name: "Bo",
    franchise: null,
    locked: false,
    isAdmin: false,
    isBot: false,
    purseLakh: 10_000,
    squad: [],
    xiLocked: false,
  },
];

describe("Franchise picker", () => {
  it("lists every Franchise by name and code, with no images", () => {
    const { container } = render(
      <FranchisePicker
        participants={PARTICIPANTS}
        youId="p3"
        isFinal={false}
        onLock={() => {}}
        onUnlock={() => {}}
      />,
    );
    expect(screen.getAllByRole("radio")).toHaveLength(10);
    expect(screen.getByRole("radio", { name: /Royal Challengers Bengaluru \(RCB\)/ })).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });

  it("shows who holds each taken Franchise and does not let you pick it", () => {
    render(
      <FranchisePicker
        participants={PARTICIPANTS}
        youId="p3"
        isFinal={false}
        onLock={() => {}}
        onUnlock={() => {}}
      />,
    );
    const taken = screen.getByRole("radio", { name: /Mumbai Indians \(MI\).*taken by Ann/ });
    expect((taken as HTMLInputElement).disabled).toBe(true);
    const free = screen.getByRole("radio", { name: /Delhi Capitals \(DC\)/ });
    expect((free as HTMLInputElement).disabled).toBe(false);
  });

  it("shows just the owner's name on a taken plaque, never 'Held by'", () => {
    render(
      <FranchisePicker
        participants={PARTICIPANTS}
        youId="p3"
        isFinal={false}
        onLock={() => {}}
        onUnlock={() => {}}
      />,
    );
    expect(screen.getByText("Ann")).toBeTruthy();
    expect(screen.queryByText(/Held by/i)).toBeNull();
  });

  it("marks a chosen plaque Selected", () => {
    render(
      <FranchisePicker
        participants={PARTICIPANTS}
        youId="p3"
        isFinal={false}
        onLock={() => {}}
        onUnlock={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("radio", { name: /Delhi Capitals \(DC\)/ }));
    expect(screen.getByText("Selected")).toBeTruthy();
  });

  it("announces that your choice was dropped when someone Locks it first", () => {
    const view = render(
      <FranchisePicker
        participants={PARTICIPANTS}
        youId="p3"
        isFinal={false}
        onLock={() => {}}
        onUnlock={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("radio", { name: /Delhi Capitals \(DC\)/ }));
    view.rerender(
      <FranchisePicker
        participants={[
          ...PARTICIPANTS,
          { ...PARTICIPANTS[1], id: "p4", name: "Cy", franchise: "DC" },
        ]}
        youId="p3"
        isFinal={false}
        onLock={() => {}}
        onUnlock={() => {}}
      />,
    );
    expect(document.querySelector(".franchise-note")?.textContent).toMatch(
      /Cy locked Delhi Capitals.*choice was dropped/,
    );
  });

  it("locks the chosen Franchise when asked, and only once one is chosen", () => {
    const lock = vi.fn();
    render(
      <FranchisePicker
        participants={PARTICIPANTS}
        youId="p3"
        isFinal={false}
        onLock={lock}
        onUnlock={() => {}}
      />,
    );
    const button = screen.getByRole("button", { name: "Lock Franchise" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: /Delhi Capitals \(DC\)/ }));
    fireEvent.click(button);
    expect(lock).toHaveBeenCalledWith("DC");
  });

  it("drops your choice when someone else locks it first", () => {
    const view = render(
      <FranchisePicker
        participants={PARTICIPANTS}
        youId="p3"
        isFinal={false}
        onLock={() => {}}
        onUnlock={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("radio", { name: /Delhi Capitals \(DC\)/ }));
    const taken = [
      ...PARTICIPANTS,
      {
        id: "p4",
        name: "Cy",
        franchise: "DC",
        locked: true,
        isAdmin: false,
        isBot: false,
        purseLakh: 10_000,
        squad: [],
        xiLocked: false,
      },
    ];
    view.rerender(
      <FranchisePicker
        participants={taken}
        youId="p3"
        isFinal={false}
        onLock={() => {}}
        onUnlock={() => {}}
      />,
    );
    expect(
      (screen.getByRole("button", { name: "Lock Franchise" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.getByRole("radio", { name: /Delhi Capitals \(DC\).*taken by Cy/ })).toBeTruthy();
  });

  it("after you Lock, shows your Franchise and offers Unlock until the Deadline", () => {
    const unlock = vi.fn();
    render(
      <FranchisePicker
        participants={PARTICIPANTS}
        youId="p2"
        isFinal={false}
        onLock={() => {}}
        onUnlock={unlock}
      />,
    );
    expect(screen.getByText(/You locked Mumbai Indians/)).toBeTruthy();
    for (const radio of screen.getAllByRole("radio"))
      expect((radio as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    expect(unlock).toHaveBeenCalledTimes(1);
  });

  it("is final after the Deadline: no Unlock, and it says so", () => {
    render(
      <FranchisePicker
        participants={PARTICIPANTS}
        youId="p2"
        isFinal={true}
        onLock={() => {}}
        onUnlock={() => {}}
      />,
    );
    expect(screen.queryByRole("button", { name: "Unlock" })).toBeNull();
    expect(screen.getByText(/Franchises are final/)).toBeTruthy();
  });

  it("stops you Locking once the Deadline has passed, and says why", () => {
    render(
      <FranchisePicker
        participants={PARTICIPANTS}
        youId="p3"
        isFinal={true}
        onLock={() => {}}
        onUnlock={() => {}}
      />,
    );
    expect(
      (screen.getByRole("button", { name: "Lock Franchise" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.getByText(/The Deadline has passed/)).toBeTruthy();
  });

  it("calls a Bot's place just taken, without naming the Bot", () => {
    const withBot = [
      ...PARTICIPANTS,
      {
        id: "p9",
        name: "KKR Bot",
        franchise: "KKR",
        locked: true,
        isAdmin: false,
        isBot: true,
        purseLakh: 10_000,
        squad: [],
        xiLocked: false,
      },
    ];
    render(
      <FranchisePicker
        participants={withBot}
        youId="p3"
        isFinal={false}
        onLock={() => {}}
        onUnlock={() => {}}
      />,
    );
    expect(screen.getByRole("radio", { name: "Kolkata Knight Riders (KKR), taken" })).toBeTruthy();
    expect(screen.queryByText(/Bot/)).toBeNull();
  });
});

describe("the dock", () => {
  /** Renders the picker with a Deadline and returns the dock. */
  function dock(secondsLeft: number | null, youId = "p3", pick?: string) {
    render(
      <FranchisePicker
        participants={PARTICIPANTS}
        youId={youId}
        isFinal={false}
        remainingMs={secondsLeft === null ? null : secondsLeft * 1000}
        onLock={() => {}}
        onUnlock={() => {}}
      />,
    );
    if (pick) fireEvent.click(screen.getByRole("radio", { name: new RegExp(`\\(${pick}\\)`) }));
    return document.querySelector(".dock") as HTMLElement;
  }

  it("has the default colours until a Franchise is picked, then wears the picked one", () => {
    expect(dock(90).hasAttribute("data-franchise")).toBe(false);
    cleanup();
    expect(dock(90, "p3", "DC").getAttribute("data-franchise")).toBe("DC");
  });

  it("wears the Locked Franchise's colours", () => {
    expect(dock(90, "p2").getAttribute("data-franchise")).toBe("MI");
  });

  it("is calm early, then beats quickly and then very quickly if you have not Locked", () => {
    expect(dock(90).getAttribute("data-pulse")).toBe("calm");
    cleanup();
    expect(dock(45).getAttribute("data-pulse")).toBe("quick");
    cleanup();
    expect(dock(8).getAttribute("data-pulse")).toBe("urgent");
  });

  it("stays calm once you have Locked, and has no Hurry tag", () => {
    expect(dock(8, "p2").getAttribute("data-pulse")).toBe("calm");
    expect(screen.queryByText(/hurry/i)).toBeNull();
  });

  it("says in words to Lock when time is short, so the beat is not the only signal", () => {
    dock(8);
    expect(screen.getByText(/Lock a Franchise before time is up/)).toBeTruthy();
  });
});
