import { expect, test } from "@playwright/test";

test.describe("live streams in a real browser, under the page's Content-Security-Policy", () => {
  test("EventSource and WebSocket both receive a delta the page posts, with no policy violation", async ({
    page,
  }) => {
    const code = "E2EAB2";
    const violations: string[] = [];
    page.on("console", (m) => {
      if (/content security policy/i.test(m.text())) violations.push(m.text());
    });
    await page.goto("/");
    const received = await page.evaluate(async (room) => {
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const got: Record<string, string[]> = { sse: [], ws: [] };
      const source = new EventSource(`/lobby/${room}/events`);
      source.addEventListener("delta", (e) =>
        got.sse.push(JSON.parse((e as MessageEvent).data).text),
      );
      const socket = new WebSocket(`${location.origin.replace("http", "ws")}/lobby/${room}/ws`);
      socket.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.event === "delta") got.ws.push(m.data.text);
      };
      await wait(500);
      await fetch(`/lobby/${room}/say`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: "hello from the browser" }),
      });
      await wait(800);
      source.close();
      socket.close();
      return got;
    }, code);
    expect(received.sse).toEqual(["hello from the browser"]);
    expect(received.ws).toEqual(["hello from the browser"]);
    expect(violations).toEqual([]);
  });
});
