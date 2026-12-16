import { describe, expect, it } from "vitest";
import { ErrorCode } from "../server/protocol/protocol.schema";
import { messageFor } from "./lobby-error-message.service";

describe("refusal messages", () => {
  it("gives every refusal a message and something to do next", () => {
    for (const code of ErrorCode.options) {
      const message = messageFor(code);
      expect(message.problem.length).toBeGreaterThan(5);
      expect(message.action.length).toBeGreaterThan(5);
    }
  });

  it("keeps the wrong, full and started code messages distinct", () => {
    const problems = new Set(
      (["lobby_not_found", "lobby_full", "lobby_started"] as const).map(
        (code) => messageFor(code).problem,
      ),
    );
    expect(problems.size).toBe(3);
  });
});
