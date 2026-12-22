import {
  type MotionState,
  type MotionStorage,
  nextMotion,
  readMotion,
  saveMotion,
  startingMotion,
} from "./motion-preference.service";

/**
 * Applies a motion state to the page: a data attribute the stylesheet reads, plus the button's pressed state, spoken name and tooltip.
 *
 * @param button - The Pause motion button.
 * @param state - The state to show.
 */
function applyMotionState(button: HTMLButtonElement, state: MotionState): void {
  document.documentElement.dataset.motion = state;
  button.setAttribute("aria-pressed", String(state === "paused"));
  const words = state === "paused" ? "Resume motion" : "Pause motion";
  button.setAttribute("aria-label", words);
  const tip = document.querySelector("[data-motion-tip]");
  if (tip) tip.textContent = words;
}

/**
 * Gets browser storage, or a do-nothing stand-in when the browser blocks it (reading `localStorage` itself can throw).
 *
 * @returns Something with `getItem` and `setItem`.
 */
function safeStorage(): MotionStorage {
  try {
    return localStorage;
  } catch {
    return { getItem: () => null, setItem: () => undefined };
  }
}

/**
 * Lets Escape hide a tooltip without moving the pointer or focus; it shows again after either one leaves.
 *
 * @param wrap - The element holding the control and its tooltip, if the page has one.
 */
function dismissTipOnEscape(wrap: HTMLElement | null): void {
  if (!wrap) return;
  wrap.addEventListener("keydown", (event) => {
    if (event.key === "Escape") wrap.dataset.dismissed = "";
  });
  for (const leaving of ["pointerleave", "focusout"])
    wrap.addEventListener(leaving, () => delete wrap.dataset.dismissed);
}

/** Wires up the Pause motion button once the page is ready. */
export function initMotionToggle(): void {
  const button = document.querySelector<HTMLButtonElement>("[data-motion-toggle]");
  if (!button) return;
  const storage = safeStorage();
  let state = startingMotion(
    readMotion(storage),
    matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  applyMotionState(button, state);
  dismissTipOnEscape(button.closest<HTMLElement>("[data-tip-wrap]"));
  button.addEventListener("click", () => {
    state = nextMotion(state);
    saveMotion(storage, state);
    applyMotionState(button, state);
  });
}
