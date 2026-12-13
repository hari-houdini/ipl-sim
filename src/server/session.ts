// Server-only: never import this from a React island, or Zod ends up in the
// browser bundle.
import { z } from "zod";

// 32 random bytes as base64url without padding is 43 characters.
export const SessionId = z.base64url().length(43);

export function newSessionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
