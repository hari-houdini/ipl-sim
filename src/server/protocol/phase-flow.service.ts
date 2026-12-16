import {
  DEADLINE_SECONDS,
  PHASES,
  type PhaseName,
  RELAXED_MULTIPLIER,
  type TimingName,
} from "./phase-flow.const";

/**
 * The stage that follows this one.
 *
 * @param phase - The current stage.
 * @returns The next stage, or null when this is the last one built so far.
 */
export function nextPhase(phase: PhaseName): PhaseName | null {
  return PHASES[PHASES.indexOf(phase) + 1] ?? null;
}

/**
 * How long a stage's Deadline lasts for a timing setting.
 *
 * @param phase - The stage.
 * @param timing - Standard, or Relaxed (every Deadline doubled).
 * @returns The Deadline in seconds, or null when the stage has no Deadline.
 */
export function deadlineSeconds(phase: PhaseName, timing: TimingName): number | null {
  const base = DEADLINE_SECONDS[phase];
  if (base === undefined) return null;
  return timing === "relaxed" ? base * RELAXED_MULTIPLIER : base;
}
