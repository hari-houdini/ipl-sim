import { describe, expect, it } from "vitest";
import {
  eliminatorEventSentence,
  eliminatorResultSentence,
  eliminatorStageName,
} from "./eliminator-text.service";

describe("naming the stages", () => {
  it("uses the words people know from the IPL", () => {
    expect(eliminatorStageName("qualifier-1")).toBe("Qualifier 1");
    expect(eliminatorStageName("eliminator")).toBe("Eliminator");
    expect(eliminatorStageName("qualifier-2")).toBe("Qualifier 2");
    expect(eliminatorStageName("final")).toBe("Final");
  });
});

describe("writing events as sentences", () => {
  it("announces a milestone", () => {
    expect(
      eliminatorEventSentence({
        kind: "milestone",
        innings: 1,
        over: 8,
        team: "MI",
        name: "Ann Star",
        runs: 50,
        balls: 31,
      }),
    ).toBe("Ann Star (MI) reaches 50 off 31 balls.");
  });

  it("announces a wicket with the bowler and the score", () => {
    expect(
      eliminatorEventSentence({
        kind: "wicket",
        innings: 1,
        over: 5,
        team: "MI",
        name: "Ann Star",
        dismissal: "bowled",
        bowler: "Bo Quick",
        teamRuns: 45,
        teamWickets: 3,
      }),
    ).toBe("Wicket! Ann Star is bowled by Bo Quick. MI are 45/3.");
  });

  it("announces a run out without a bowler", () => {
    expect(
      eliminatorEventSentence({
        kind: "wicket",
        innings: 2,
        over: 12,
        team: "RR",
        name: "Cy Runner",
        dismissal: "runOut",
        bowler: null,
        teamRuns: 90,
        teamWickets: 4,
      }),
    ).toBe("Wicket! Cy Runner is run out. RR are 90/4.");
  });

  it("sums up an over, counting from over one", () => {
    expect(
      eliminatorEventSentence({
        kind: "overSummary",
        innings: 1,
        over: 5,
        team: "MI",
        runs: 14,
        wickets: 1,
        teamRuns: 52,
        teamWickets: 1,
      }),
    ).toBe("End of over 6: MI are 52/1 (14 runs and 1 wicket in the over).");
  });

  it("announces the result and the Man of the Match", () => {
    expect(
      eliminatorEventSentence({
        kind: "result",
        winner: "MI",
        margin: { kind: "wickets", value: 4 },
        manOfTheMatch: "Ann Star",
      }),
    ).toBe("MI won by 4 wickets. Man of the Match: Ann Star.");
  });
});

describe("writing a result", () => {
  it("says who won by how much, and handles a super over and a single run", () => {
    expect(eliminatorResultSentence({ winner: "MI", margin: { kind: "runs", value: 1 } })).toBe(
      "MI won by 1 run.",
    );
    expect(
      eliminatorResultSentence({ winner: "RR", margin: { kind: "superOver", value: 1 } }),
    ).toBe("RR won in a super over.");
  });
});
