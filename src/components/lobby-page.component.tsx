import { fetchTransport } from "./lobby-fetch.adapter";
import LobbyScreen from "./lobby-screen.component";

/** The inputs the Lobby page island accepts. */
interface LobbyPageProps {
  /** The Lobby code from the address. */
  code: string;
}

/**
 * The Lobby screen wired to the real browser: it talks to the mock game over `fetch` and polls for live changes.
 *
 * @param props - The Lobby code.
 * @returns The Lobby screen.
 */
export default function LobbyPage({ code }: LobbyPageProps) {
  return <LobbyScreen code={code} transport={fetchTransport()} />;
}
