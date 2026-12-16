import { useEffect, useState } from "react";

/**
 * Says whether the page has come alive in the browser. It is false in the server's HTML and turns true once React has
 * taken over, so tests (and anyone using a keyboard very quickly) can tell when the screen is really interactive.
 *
 * @returns "true" once hydrated, otherwise "false" (the form `data-hydrated` attributes use).
 */
export function useHydrated(): "true" | "false" {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated ? "true" : "false";
}
