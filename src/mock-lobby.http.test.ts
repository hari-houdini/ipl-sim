import { describe, expect, it } from "vitest";
import { BASE } from "../tests/test-server.config";

/**
 * Gets a fresh visitor's session cookie from the test server, as a browser would hold it.
 *
 * @returns The `name=value` cookie pair to send back on later requests.
 */
async function visitor(): Promise<string> {
  const res = await fetch(`${BASE}/`);
  return (res.headers.getSetCookie()[0] ?? "").split(";")[0];
}

/**
 * Posts JSON as a visitor.
 *
 * @param path - The path on the test server.
 * @param cookie - The visitor's cookie pair.
 * @param body - The JSON body.
 * @param origin - The Origin header to send.
 * @returns The response.
 */
const post = (path: string, cookie: string, body: unknown, origin = BASE) =>
  fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { cookie, origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });

/**
 * Reads a response body as JSON without a fixed shape, for assertions on its fields.
 *
 * @param res - The response.
 * @returns The parsed JSON.
 */
const body = async (res: Response) => JSON.parse(await res.text());

describe("mock Lobby routes", () => {
  it("creates a Lobby, lets a friend join by code and shows both to each of them", async () => {
    const host = await visitor();
    const friend = await visitor();
    const created = await body(
      await post("/mock/create", host, { name: "Hari", timing: "relaxed" }),
    );
    expect(created).toMatchObject({ ok: true, code: expect.stringMatching(/^[A-Z2-9]{6}$/) });

    const joined = await post(`/mock/${created.code}/send`, friend, { type: "join", name: "Ann" });
    expect(await body(joined)).toMatchObject({ ok: true });

    const view = await body(
      await fetch(`${BASE}/mock/${created.code}/connect`, { headers: { cookie: host } }),
    );
    expect(view.snapshot).toMatchObject({ timing: "relaxed", code: created.code });
    expect(view.snapshot.participants.map((person: { name: string }) => person.name)).toEqual([
      "Hari",
      "Ann",
    ]);

    const delta = await body(
      await fetch(`${BASE}/mock/${created.code}/connect?lastSeq=2`, { headers: { cookie: host } }),
    );
    expect(delta.deltas).toMatchObject([{ type: "joined" }]);
  });

  it("lets the Admin remove a friend, who then sees they are gone", async () => {
    const host = await visitor();
    const friend = await visitor();
    const created = await body(
      await post("/mock/create", host, { name: "Hari", timing: "standard" }),
    );
    await post(`/mock/${created.code}/send`, friend, { type: "join", name: "Ann" });
    const friendView = await body(
      await fetch(`${BASE}/mock/${created.code}/connect`, { headers: { cookie: friend } }),
    );
    const friendId = friendView.snapshot.you;
    const removed = await post(`/mock/${created.code}/send`, host, {
      type: "remove",
      id: friendId,
    });
    expect(await body(removed)).toMatchObject({ ok: true });
    const after = await body(
      await fetch(`${BASE}/mock/${created.code}/connect?lastSeq=3`, {
        headers: { cookie: friend },
      }),
    );
    expect(after.deltas).toMatchObject([{ type: "removed", id: friendId }]);
    expect(JSON.stringify(after)).not.toContain(friend.split("=")[1]);
  });

  it("answers an unknown code with a named error", async () => {
    const friend = await visitor();
    const res = await post("/mock/NOPE22/send", friend, { type: "join", name: "Ann" });
    expect(await body(res)).toEqual({ ok: false, error: "lobby_not_found" });
    const view = await fetch(`${BASE}/mock/NOPE22/connect`, { headers: { cookie: friend } });
    expect(await body(view)).toEqual({ kind: "missing" });
  });

  it("refuses a post from another site", async () => {
    const host = await visitor();
    const res = await post(
      "/mock/create",
      host,
      { name: "Hari", timing: "standard" },
      "https://evil.example",
    );
    expect(res.status).toBe(403);
  });

  it("refuses a post with no Origin header at all", async () => {
    const host = await visitor();
    const res = await fetch(`${BASE}/mock/create`, {
      method: "POST",
      headers: { cookie: host, "content-type": "application/json" },
      body: JSON.stringify({ name: "Hari", timing: "standard" }),
    });
    expect(res.status).toBe(403);
  });

  it("rejects a body that is not JSON", async () => {
    const host = await visitor();
    const res = await fetch(`${BASE}/mock/create`, {
      method: "POST",
      headers: { cookie: host, origin: BASE },
      body: "nope",
    });
    expect(await body(res)).toEqual({ ok: false, error: "invalid_command" });
  });
});
