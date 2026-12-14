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

  it("copes with a response whose headers are read-only, as one fetched through a service binding is", async () => {
    // Response.redirect() makes a response with immutable headers, like a binding's reply.
    const res = addSafetyHeaders(Response.redirect("https://example.test/", 302));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://example.test/");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });
});
