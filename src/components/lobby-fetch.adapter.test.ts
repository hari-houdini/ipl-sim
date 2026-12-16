import { describe, expect, it } from "vitest";
import { fetchTransport } from "./lobby-fetch.adapter";

/**
 * Makes a pretend `fetch` that records its calls and answers with the given JSON.
 *
 * @param reply - The JSON body to answer with.
 * @param status - The HTTP status to answer with.
 * @returns The pretend fetch and the list of calls it received.
 */
function fakeFetch(reply: unknown, status = 200) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetcher = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(reply), { status });
  };
  return { fetcher, calls };
}

describe("fetch transport", () => {
  it("creates a Lobby by posting the name and timing", async () => {
    const { fetcher, calls } = fakeFetch({ ok: true, code: "ABC234" });
    const result = await fetchTransport(fetcher).create({ name: "Hari", timing: "relaxed" });
    expect(result).toEqual({ ok: true, code: "ABC234" });
    expect(calls[0].url).toBe("/mock/create");
    expect(calls[0].init?.method).toBe("POST");
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ name: "Hari", timing: "relaxed" });
  });

  it("sends a command to the Lobby's address", async () => {
    const { fetcher, calls } = fakeFetch({ ok: true, seq: 2 });
    await fetchTransport(fetcher).send("ABC234", { type: "advance" });
    expect(calls[0].url).toBe("/mock/ABC234/send");
  });

  it("asks for news after the last event seen", async () => {
    const { fetcher, calls } = fakeFetch({ kind: "deltas", deltas: [] });
    await fetchTransport(fetcher).connect("ABC234", 4);
    await fetchTransport(fetcher).connect("ABC234");
    expect(calls.map((call) => call.url)).toEqual([
      "/mock/ABC234/connect?lastSeq=4",
      "/mock/ABC234/connect",
    ]);
  });

  it("fails loudly when the server answers with an error status", async () => {
    const { fetcher } = fakeFetch({}, 500);
    await expect(fetchTransport(fetcher).connect("ABC234")).rejects.toThrow(/500/);
  });
});
