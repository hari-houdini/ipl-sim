import { describe, expect, it } from "vitest";
import { newLobbyCode } from "./lobby-code.service";
import { LobbyCode } from "./room-command.schema";

describe("new Lobby code", () => {
  it("is always a valid code", () => {
    for (let i = 0; i < 200; i++) expect(LobbyCode.safeParse(newLobbyCode()).success).toBe(true);
  });
  it("avoids look-alike characters and is not the same every time", () => {
    const codes = new Set(Array.from({ length: 200 }, newLobbyCode));
    expect(codes.size).toBeGreaterThan(190);
    for (const c of codes) expect(c).not.toMatch(/[IO01]/);
  });
});
