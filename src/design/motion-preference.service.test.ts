import { describe, expect, it } from "vitest";
import {
  MOTION_STORAGE_KEY,
  motionIsStill,
  nextMotion,
  readMotion,
  startingMotion,
} from "./motion-preference.service";

/** A tiny stand-in for localStorage that can also be made to fail, like a private window does. */
function fakeStorage(initial: Record<string, string> = {}, broken = false) {
  const data = { ...initial };
  return {
    getItem: (key: string) => {
      if (broken) throw new Error("blocked");
      return data[key] ?? null;
    },
    setItem: (key: string, value: string) => {
      if (broken) throw new Error("blocked");
      data[key] = value;
    },
    data,
  };
}

describe("startingMotion", () => {
  it("follows the system setting when the visitor has never chosen", () => {
    expect(startingMotion(null, true)).toBe("paused");
    expect(startingMotion(null, false)).toBe("running");
  });

  it("remembers an earlier choice over the system setting", () => {
    expect(startingMotion("running", true)).toBe("running");
    expect(startingMotion("paused", false)).toBe("paused");
  });

  it("ignores a stored value it does not recognise", () => {
    expect(startingMotion("sideways", false)).toBe("running");
  });
});

describe("nextMotion", () => {
  it("flips between running and paused", () => {
    expect(nextMotion("running")).toBe("paused");
    expect(nextMotion("paused")).toBe("running");
  });
});

describe("readMotion", () => {
  it("reads the saved choice, and falls back to null when storage is blocked", () => {
    expect(readMotion(fakeStorage({ [MOTION_STORAGE_KEY]: "paused" }))).toBe("paused");
    expect(readMotion(fakeStorage({}, true))).toBeNull();
  });
});

describe("motionIsStill", () => {
  it("is still when the visitor paused motion, even if the system allows it", () => {
    expect(motionIsStill("paused", false)).toBe(true);
  });

  it("is moving when the visitor pressed Resume, even if the system asks for less", () => {
    expect(motionIsStill("running", true)).toBe(false);
  });

  it("follows the system setting when the visitor has not chosen", () => {
    expect(motionIsStill(undefined, true)).toBe(true);
    expect(motionIsStill(undefined, false)).toBe(false);
  });
});
