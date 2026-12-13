import { useEffect, useState } from "react";
import type { Snapshot } from "../server/protocol/schemas";

// Type-only import: erased at build time, so no Zod reaches the browser.
/** Props for the Lobby island: an optional first snapshot of the Lobby to show. */
export type LobbyProps = { initial?: Snapshot };

/**
 * The one interactive piece of the skeleton. It shows "Lobby is loading" in the server's HTML,
 * then "Lobby is live" once the browser has hydrated it, which proves interactive React works
 * under our Content-Security-Policy.
 *
 * @returns A paragraph whose `data-hydrated` attribute says whether hydration has happened.
 */
export default function LobbyIsland() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return (
    <p data-hydrated={hydrated ? "true" : "false"}>
      {hydrated ? "Lobby is live" : "Lobby is loading"}
    </p>
  );
}
