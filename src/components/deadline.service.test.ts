import { describe, expect, it } from "vitest";
import { announcementCrossing, formatClock, remainingMs } from "./deadline.service";

describe("remaining time", () => {
  it("counts down from the server's clock using only elapsed local time", () => {
    // The server says the Deadline is at 100 000 and it is now 40 000, so 60 s remain at receipt.
    expect(remainingMs({ deadlineAt: 100_000, serverNow: 40_000, elapsedLocalMs: 0 })).toBe(60_000);
    expect(remainingMs({ deadlineAt: 100_000, serverNow: 40_000, elapsedLocalMs: 15_000 })).toBe(
      45_000,
    );
  });

  it("never goes below zero", () => {
    expect(remainingMs({ deadlineAt: 100_000, serverNow: 40_000, elapsedLocalMs: 99_000 })).toBe(0);
  });
});

describe("clock text", () => {
  it("shows minutes and seconds, rounding up so it never says 0:00 early", () => {
    expect(formatClock(90_000)).toBe("1:30");
    expect(formatClock(180_000)).toBe("3:00");
    expect(formatClock(59_001)).toBe("1:00");
    expect(formatClock(9_000)).toBe("0:09");
    expect(formatClock(0)).toBe("0:00");
  });
});

describe("polite announcements", () => {
  it("speaks only when the time crosses a milestone, not every second", () => {
    expect(announcementCrossing(61, 60)).toBe("1 minute left.");
    expect(announcementCrossing(31, 30)).toBe("30 seconds left.");
    expect(announcementCrossing(11, 10)).toBe("10 seconds left.");
    expect(announcementCrossing(1, 0)).toMatch(/Time is up/);
    expect(announcementCrossing(59, 58)).toBe("");
    expect(announcementCrossing(45, 44)).toBe("");
  });

  it("speaks the loudest milestone if several are skipped at once", () => {
    expect(announcementCrossing(70, 5)).toBe("10 seconds left.");
  });

  it("is silent when nothing changed or time went backwards", () => {
    expect(announcementCrossing(30, 30)).toBe("");
    expect(announcementCrossing(30, 45)).toBe("");
  });
});
