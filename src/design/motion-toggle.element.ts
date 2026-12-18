import {
  type MotionState,
  type MotionStorage,
  nextMotion,
  readMotion,
  saveMotion,
  startingMotion,
} from "./motion-preference.service";

/**
 * Applies a motion state to the page: a data attribute the stylesheet reads, plus the button's pressed state and words.
 *
 * @param button - The Pause motion button.
 * @param state - The state to show.
 */
function applyMotionState(button: HTMLButtonElement, state: MotionState): void {
  document.documentElement.dataset.motion = state;
  button.setAttribute("aria-pressed", String(state === "paused"));
  button.textContent = state === "paused" ? "Resume motion" : "Pause motion";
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
  button.addEventListener("click", () => {
    state = nextMotion(state);
    saveMotion(storage, state);
    applyMotionState(button, state);
  });
}
