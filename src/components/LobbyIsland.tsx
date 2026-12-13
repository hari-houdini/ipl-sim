import { useEffect, useState } from "react";
import type { Snapshot } from "../server/protocol/schemas";

// Type-only import: erased at build time, so no Zod reaches the browser.
export type LobbyProps = { initial?: Snapshot };

// The one interactive piece of the skeleton. It exists only to prove that a
// React island hydrates under our Content-Security-Policy.
export default function LobbyIsland() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return (
    <p data-hydrated={hydrated ? "true" : "false"}>
      {hydrated ? "Lobby is live" : "Lobby is loading"}
    </p>
  );
}
