import { MockHub } from "./mock-hub.adapter";
import { RealClock } from "./mock-lobby.adapter";

/**
 * The one pretend directory of Lobbies the mock routes share. It lives in memory in the running Worker, so it is
 * lost on a restart; that is fine for the scripted mock, and the real game core replaces it.
 */
export const mockHub = new MockHub(new RealClock());
