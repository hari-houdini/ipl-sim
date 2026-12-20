import { describe, expect, it } from "vitest";
import { dockFranchise, pulseFor } from "./dock-pulse.service";

describe("pulseFor", () => {
  it("is calm while there is plenty of time", () => {
    expect(pulseFor(90, false)).toBe("calm");
    expect(pulseFor(61, false)).toBe("calm");
  });

  it("quickens in the last minute for someone who has not Locked", () => {
    expect(pulseFor(60, false)).toBe("quick");
    expect(pulseFor(11, false)).toBe("quick");
  });

  it("is urgent in the last ten seconds for someone who has not Locked", () => {
    expect(pulseFor(10, false)).toBe("urgent");
    expect(pulseFor(0, false)).toBe("urgent");
  });

  it("stays calm for someone who has Locked, however little time is left", () => {
    expect(pulseFor(5, true)).toBe("calm");
  });

  it("is calm when there is no Deadline", () => {
    expect(pulseFor(null, false)).toBe("calm");
  });
});

describe("dockFranchise", () => {
  it("themes the dock after the Locked Franchise first", () => {
    expect(dockFranchise("MI", "CSK")).toBe("MI");
  });

  it("falls back to the one being picked", () => {
    expect(dockFranchise(null, "CSK")).toBe("CSK");
  });

  it("has no theme (the default colour) when nothing is chosen", () => {
    expect(dockFranchise(null, null)).toBeNull();
  });
});
