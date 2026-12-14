import { describe, expect, it } from "vitest";
import { addSafetyHeaders } from "./http-safety.service";

describe("addSafetyHeaders", () => {
  it("adds the browser safety headers and keeps the body", async () => {
    const res = addSafetyHeaders(new Response("hello"));
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("Referrer-Policy")).toBe("same-origin");
    expect(res.headers.get("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=()");
    expect(await res.text()).toBe("hello");
  });
});
