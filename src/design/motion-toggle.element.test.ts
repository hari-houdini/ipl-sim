// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MOTION_STORAGE_KEY } from "./motion-preference.service";
import { initMotionToggle } from "./motion-toggle.element";

/**
 * Puts a Pause motion button on the page and stubs the system's reduced-motion setting.
 *
 * @param systemReduces - Whether the system asks for reduced motion.
 */
function setUp(systemReduces: boolean) {
  document.body.innerHTML =
    '<button type="button" data-motion-toggle aria-label="Pause motion"><svg></svg></button><span data-motion-tip></span>';
  delete document.documentElement.dataset.motion;
  vi.stubGlobal("matchMedia", () => ({ matches: systemReduces }));
}

describe("initMotionToggle", () => {
  beforeEach(() => localStorage.clear());

  it("starts paused when the system asks for reduced motion", () => {
    setUp(true);
    initMotionToggle();
    const button = document.querySelector("button");
    expect(document.documentElement.dataset.motion).toBe("paused");
    expect(button?.getAttribute("aria-pressed")).toBe("true");
    expect(button?.getAttribute("aria-label")).toBe("Resume motion");
  });

  it("flips on click and remembers the choice", () => {
    setUp(false);
    initMotionToggle();
    const button = document.querySelector("button");
    button?.click();
    expect(document.documentElement.dataset.motion).toBe("paused");
    expect(localStorage.getItem(MOTION_STORAGE_KEY)).toBe("paused");
    button?.click();
    expect(document.documentElement.dataset.motion).toBe("running");
    expect(button?.getAttribute("aria-label")).toBe("Pause motion");
    expect(button?.querySelector("svg")).not.toBeNull();
    expect(document.querySelector("[data-motion-tip]")?.textContent).toBe("Pause motion");
  });

  it("still works when the browser blocks storage", () => {
    setUp(false);
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("blocked");
    });
    initMotionToggle();
    document.querySelector("button")?.click();
    expect(document.documentElement.dataset.motion).toBe("paused");
    vi.restoreAllMocks();
  });

  it("does nothing on a page without the button", () => {
    document.body.innerHTML = "";
    expect(() => initMotionToggle()).not.toThrow();
  });
});
