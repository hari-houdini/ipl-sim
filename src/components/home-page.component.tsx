import Home from "./home.component";
import { fetchTransport } from "./lobby-fetch.adapter";

/**
 * The Home screen wired to the real browser: it talks to the mock game over `fetch` and, once a Lobby is created or
 * joined, goes to that Lobby's page.
 *
 * @returns The Home screen.
 */
export default function HomePage() {
  return (
    <Home
      transport={fetchTransport()}
      onEntered={(code) => window.location.assign(`/lobby/${encodeURIComponent(code)}`)}
    />
  );
}
