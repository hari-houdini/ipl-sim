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

describe("the message for a Lobby that has ended", () => {
  it("covers both the game being over and nobody being left", () => {
    expect(messageFor("lobby_ended").action).toMatch(/game is over or nobody is left/);
  });
});
