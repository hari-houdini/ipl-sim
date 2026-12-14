import { describe, expect, it } from "vitest";
import { estimate, FREE_QUOTA } from "./quota-estimate.engine";

describe("free-plan quota estimate", () => {
  // Ten Lobbies measured for 10 minutes.
  const measured = {
    lobbies: 10,
    seconds: 600,
    workerRequests: 3000,
    doRequests: 3200,
    rowsWritten: 6000,
    activeSeconds: 6000,
  };

  it("scales a short run to one Lobby for one hour", () => {
    const e = estimate(measured);
    expect(e.perLobbyHour.workerRequests).toBe((3000 / 10 / 600) * 3600);
    expect(e.perLobbyHour.doRequests).toBe((3200 / 10 / 600) * 3600);
    expect(e.perLobbyHour.rowsWritten).toBe((6000 / 10 / 600) * 3600);
    expect(e.perLobbyHour.gbSeconds).toBe((6000 / 10 / 600) * 3600 * 0.125);
  });

  it("says how many Lobby-hours a day each quota allows, and which one runs out first", () => {
    const e = estimate(measured);
    expect(e.lobbyHoursPerDay.workerRequests).toBeCloseTo(FREE_QUOTA.workerRequestsPerDay / 1800);
    expect(e.lobbyHoursPerDay.rowsWritten).toBeCloseTo(FREE_QUOTA.rowsWrittenPerDay / 3600);
    expect(e.limitedBy).toBe("rowsWritten");
    expect(e.maxLobbyHoursPerDay).toBeCloseTo(FREE_QUOTA.rowsWrittenPerDay / 3600);
  });

  it("refuses a run that measured no time or no Lobbies", () => {
    expect(() => estimate({ ...measured, seconds: 0 })).toThrow(/seconds/);
    expect(() => estimate({ ...measured, lobbies: 0 })).toThrow(/lobbies/);
  });

  it("treats a quota the run never touched as unlimited", () => {
    const e = estimate({ ...measured, rowsWritten: 0 });
    expect(e.lobbyHoursPerDay.rowsWritten).toBe(Number.POSITIVE_INFINITY);
    expect(e.limitedBy).not.toBe("rowsWritten");
  });
});
