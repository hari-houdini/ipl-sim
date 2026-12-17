import { describe, expect, it } from "vitest";
import { PHASE_BLURBS, PHASE_LABELS, PHASES } from "./phase-flow.const";
import { deadlineSeconds, nextPhase } from "./phase-flow.service";

describe("phase flow", () => {
  it("moves through the stages in order and stops at the last one built", () => {
    expect(nextPhase("lobby")).toBe("franchise-selection");
    expect(nextPhase("franchise-selection")).toBe("auction");
    expect(nextPhase("auction")).toBe("playing-xi");
    expect(nextPhase("playing-xi")).toBe("league");
    expect(nextPhase("league")).toBe("eliminators");
    expect(nextPhase("eliminators")).toBe("awards");
    expect(nextPhase("awards")).toBeNull();
  });

  it("has a label and a blurb for every stage", () => {
    for (const phase of PHASES) {
      expect(PHASE_LABELS[phase].length).toBeGreaterThan(2);
      expect(PHASE_BLURBS[phase].length).toBeGreaterThan(10);
    }
  });

  it("doubles every Deadline on Relaxed timing", () => {
    expect(deadlineSeconds("franchise-selection", "standard")).toBe(90);
    expect(deadlineSeconds("franchise-selection", "relaxed")).toBe(180);
    expect(deadlineSeconds("playing-xi", "standard")).toBe(180);
    expect(deadlineSeconds("playing-xi", "relaxed")).toBe(360);
  });

  it("gives no Deadline to stages without one", () => {
    expect(deadlineSeconds("lobby", "standard")).toBeNull();
    expect(deadlineSeconds("auction", "relaxed")).toBeNull();
  });
});
