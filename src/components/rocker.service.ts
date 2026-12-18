/** How far one arrow key press moves between tabs. */
const STEP = 1;

/**
 * Works out which tab a key press should select, following the standard tab list keys.
 *
 * @param key - The key that was pressed (a `KeyboardEvent.key` value).
 * @param current - The index of the tab that has focus.
 * @param count - How many tabs there are.
 * @returns The index of the tab to select, or null when the key is not a tab list key.
 */
export function tabForKey(key: string, current: number, count: number): number | null {
  if (key === "ArrowRight" || key === "ArrowDown") return (current + STEP) % count;
  if (key === "ArrowLeft" || key === "ArrowUp") return (current - STEP + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - STEP;
  return null;
}
