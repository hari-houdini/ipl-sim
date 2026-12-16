import { describe, expect, it } from "vitest";
import {
  ensureSession,
  newSessionId,
  SESSION_COOKIE,
  SessionId,
  sessionOf,
} from "./session.service";

/**
 * A tiny stand-in for the cookie jar that records every cookie the server sets.
 *
 * @param initial - The session cookie value the visitor already has, if any.
 * @returns The stand-in jar and the list of cookies set on it.
 */
function jar(initial?: string) {
  const set: { name: string; value: string; options: unknown }[] = [];
  return {
    set,
    cookies: {
      get: (name: string) => (name === SESSION_COOKIE && initial ? { value: initial } : undefined),
      set: (name: string, value: string, options: unknown) => set.push({ name, value, options }),
    },
  };
}

describe("session IDs", () => {
  it("makes valid, different IDs each time", () => {
    const [a, b] = [newSessionId(), newSessionId()];
    expect(SessionId.safeParse(a).success).toBe(true);
    expect(a).not.toEqual(b);
  });

  it("rejects values that are not 43 URL-safe characters", () => {
    for (const bad of ["", "short", `${"a".repeat(42)}!`, "a".repeat(44)]) {
      expect(SessionId.safeParse(bad).success).toBe(false);
    }
  });
});

describe("ensureSession", () => {
  it("gives a new visitor a safe session cookie", () => {
    const { cookies, set } = jar();
    ensureSession(cookies);
    expect(set).toHaveLength(1);
    expect(set[0].name).toBe("__Host-sid");
    expect(SessionId.safeParse(set[0].value).success).toBe(true);
    expect(set[0].options).toEqual({ httpOnly: true, secure: true, sameSite: "lax", path: "/" });
  });

  it("keeps a valid existing cookie", () => {
    const { cookies, set } = jar(newSessionId());
    ensureSession(cookies);
    expect(set).toHaveLength(0);
  });

  it("replaces a tampered cookie", () => {
    const { cookies, set } = jar("tampered");
    ensureSession(cookies);
    expect(set).toHaveLength(1);
  });
});

describe("sessionOf", () => {
  const valid = newSessionId();

  it("returns a well-formed session ID", () => {
    expect(sessionOf({ get: () => ({ value: valid }) })).toBe(valid);
  });

  it("returns null for a missing or tampered cookie", () => {
    expect(sessionOf({ get: () => undefined })).toBeNull();
    expect(sessionOf({ get: () => ({ value: "short" }) })).toBeNull();
  });
});
