import { describe, expect, it } from "vitest";
import { sseFrame, wsFrame } from "./stream-frame.service";

describe("stream frames", () => {
  it("writes a server-sent event with its number, kind and JSON body", () => {
    expect(sseFrame({ event: "delta", seq: 7, data: { type: "said", text: "hi" } })).toBe(
      'id: 7\nevent: delta\ndata: {"type":"said","text":"hi"}\n\n',
    );
  });

  it("writes the same message as one WebSocket text frame", () => {
    expect(JSON.parse(wsFrame({ event: "snapshot", seq: 0, data: { lot: null } }))).toEqual({
      event: "snapshot",
      seq: 0,
      data: { lot: null },
    });
  });

  it("keeps a body with a line break on one data line, so the frame cannot be split", () => {
    const frame = sseFrame({ event: "delta", seq: 1, data: { text: "a\nb" } });
    expect(frame.match(/^data: /gm)).toHaveLength(1);
    expect(frame.endsWith("\n\n")).toBe(true);
  });
});
