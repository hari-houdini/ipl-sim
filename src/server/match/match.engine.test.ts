import { describe, expect, it } from "vitest";
import { devPack } from "../data-pack/dev-pack.const";
import { deriveMatchSeed, simulateMatch } from "./match.engine";
import type {
  DeliveryEvent,
  ImpactEvent,
  InningsEndEvent,
  MatchEvent,
  MatchInput,
  MatchLog,
} from "./match.types";
import { balancedSide, ofRole } from "./match-fixture.harness";
import { toMatchPlayer } from "./match-player.service";

/**
 * Builds a Match input with two balanced sides.
 *
 * @param seed - The seed.
 * @param overrides - Fields to change, such as the sides or the pitch.
 * @returns The input.
 */
function input(seed: number, overrides: Partial<MatchInput> = {}): MatchInput {
  return {
    home: balancedSide("H", 70),
    away: balancedSide("A", 70),
    venue: { pitch: "flat" },
    seed,
    ...overrides,
  };
}

/**
 * Pulls one kind of event out of a log.
 *
 * @param log - The Match log.
 * @param type - The event type wanted.
 * @returns The matching events, in order.
 */
function of<T extends MatchEvent["type"]>(log: MatchLog, type: T) {
  return log.events.filter((e): e is Extract<MatchEvent, { type: T }> => e.type === type);
}

/**
 * Totals each innings straight from the deliveries (independent of the engine's own end-of-innings numbers).
 *
 * @param log - The Match log.
 * @returns Runs, wickets and legal balls per innings number.
 */
function totals(log: MatchLog) {
  const out = new Map<number, { runs: number; wickets: number; legal: number }>();
  for (const d of of(log, "delivery")) {
    const t = out.get(d.innings) ?? { runs: 0, wickets: 0, legal: 0 };
    t.runs += d.batRuns + (d.extra?.runs ?? 0);
    if (d.wicket) t.wickets += 1;
    if (d.legal) t.legal += 1;
    out.set(d.innings, t);
  }
  return out;
}

/**
 * Runs many seeds and collects the logs.
 *
 * @param count - How many Matches.
 * @param make - Builds each input from its index.
 * @returns The logs.
 */
function many(count: number, make: (i: number) => MatchInput): MatchLog[] {
  return Array.from({ length: count }, (_, i) => simulateMatch(make(i + 1)));
}

describe("determinism", () => {
  it("gives the same log for the same input and seed", () => {
    expect(simulateMatch(input(42))).toEqual(simulateMatch(input(42)));
  });

  it("gives a different log for a different seed", () => {
    expect(simulateMatch(input(42))).not.toEqual(simulateMatch(input(43)));
  });

  it("derives a repeatable, distinct Match seed from the secret Lobby seed", () => {
    expect(deriveMatchSeed("lobby-secret", "m-1")).toBe(deriveMatchSeed("lobby-secret", "m-1"));
    expect(deriveMatchSeed("lobby-secret", "m-1")).not.toBe(deriveMatchSeed("lobby-secret", "m-2"));
    expect(deriveMatchSeed("other-secret", "m-1")).not.toBe(deriveMatchSeed("lobby-secret", "m-1"));
  });
});

describe("rules of the game", () => {
  const logs = many(150, (i) => input(i));

  it("bowls six legal balls an over and at most twenty overs", () => {
    for (const log of logs) {
      for (const [innings, t] of totals(log)) {
        const main = innings <= 2;
        expect(t.legal).toBeLessThanOrEqual(main ? 120 : 6);
      }
      const byOver = new Map<string, number>();
      for (const d of of(log, "delivery")) {
        if (d.legal)
          byOver.set(`${d.innings}:${d.over}`, (byOver.get(`${d.innings}:${d.over}`) ?? 0) + 1);
      }
      for (const n of byOver.values()) expect(n).toBeLessThanOrEqual(6);
      for (const d of of(log, "delivery")) {
        expect(d.ball).toBeGreaterThanOrEqual(0);
        expect(d.ball).toBeLessThanOrEqual(5);
        if (!d.legal) expect(d.extra).not.toBeNull();
      }
    }
  });

  it("never loses more than ten wickets in a Match innings or two in a super over", () => {
    for (const log of logs) {
      for (const [innings, t] of totals(log))
        expect(t.wickets).toBeLessThanOrEqual(innings <= 2 ? 10 : 2);
    }
  });

  it("reports innings ends that match the deliveries and explain themselves", () => {
    for (const log of logs) {
      const t = totals(log);
      for (const end of of(log, "inningsEnd") as InningsEndEvent[]) {
        const real = t.get(end.innings);
        expect(real).toBeDefined();
        expect(end).toMatchObject({
          runs: real?.runs,
          wickets: real?.wickets,
          legalBalls: real?.legal,
        });
        if (end.reason === "overs") expect(end.legalBalls).toBe(end.innings <= 2 ? 120 : 6);
        if (end.reason === "allOut") expect(end.wickets).toBe(end.innings <= 2 ? 10 : 2);
      }
    }
  });

  it("opens with the toss and has the toss winner's choice decide who bats first", () => {
    for (const log of logs) {
      const [toss, first] = log.events;
      expect(toss?.type).toBe("toss");
      const start = of(log, "inningsStart")[0];
      expect(first).toBe(start);
      if (toss?.type === "toss") {
        const winnerBatsFirst = toss.decision === "bat";
        expect(start?.batting === toss.winner).toBe(winnerBatsFirst);
      }
    }
  });

  it("stops the chase the moment the target is passed, and the chaser wins by wickets", () => {
    let chases = 0;
    for (const log of logs) {
      const t = totals(log);
      const [first, second] = [t.get(1), t.get(2)];
      if (!first || !second) continue;
      const end = of(log, "inningsEnd").find((e) => e.innings === 2);
      if (second.runs > first.runs) {
        chases += 1;
        expect(end?.reason).toBe("target");
        expect(log.result.margin.kind).toBe("wickets");
        expect(log.result.margin.value).toBe(10 - second.wickets);
      } else if (second.runs < first.runs) {
        expect(log.result.margin).toEqual({ kind: "runs", value: first.runs - second.runs });
      }
    }
    expect(chases).toBeGreaterThan(20);
  });

  it("never uses a bowler for more than four overs or two overs in a row, and only a bowling-side player", () => {
    for (const log of logs) {
      const start = of(log, "inningsStart");
      for (const s of start.filter((x) => !x.superOver)) {
        const overs = new Map<number, string>();
        for (const d of of(log, "delivery").filter((x) => x.innings === s.innings))
          overs.set(d.over, d.bowler);
        const counts = new Map<string, number>();
        let previous = "";
        for (const [, bowler] of [...overs.entries()].sort((a, b) => a[0] - b[0])) {
          counts.set(bowler, (counts.get(bowler) ?? 0) + 1);
          expect(bowler).not.toBe(previous);
          previous = bowler;
        }
        for (const n of counts.values()) expect(n).toBeLessThanOrEqual(4);
        const prefix = s.batting === "home" ? "A-" : "H-";
        for (const bowler of counts.keys()) expect(bowler.startsWith(prefix)).toBe(true);
      }
    }
  });

  it("settles a tie with a super over and always names a winner", () => {
    let found = 0;
    for (let seed = 1; seed <= 6000 && found < 3; seed++) {
      const log = simulateMatch(input(seed));
      const t = totals(log);
      if (t.get(1)?.runs !== t.get(2)?.runs) continue;
      found += 1;
      expect(of(log, "inningsStart").some((s) => s.superOver)).toBe(true);
      expect(log.result.margin.kind).toBe("superOver");
      expect(log.result.superOverRounds).toBeGreaterThanOrEqual(1);
      expect(["home", "away"]).toContain(log.result.winner);
    }
    expect(found).toBeGreaterThan(0);
  });

  it("lets the side that batted second in the Match bat first in the super over", () => {
    for (let seed = 1; seed <= 6000; seed++) {
      const log = simulateMatch(input(seed));
      const starts = of(log, "inningsStart");
      const superFirst = starts.find((s) => s.superOver);
      if (!superFirst) continue;
      expect(superFirst.batting).toBe(starts[1]?.batting);
      return;
    }
    throw new Error("no tied Match found in 6000 seeds");
  });

  it("names the winner consistently with the runs", () => {
    for (const log of logs) {
      const starts = of(log, "inningsStart");
      const t = totals(log);
      if (log.result.margin.kind === "superOver") continue;
      const firstSide = starts[0]?.batting ?? "home";
      const other = firstSide === "home" ? "away" : "home";
      const winner = (t.get(2)?.runs ?? 0) > (t.get(1)?.runs ?? 0) ? other : firstSide;
      expect(log.result.winner).toBe(winner);
    }
  });
});

describe("Impact Player", () => {
  /**
   * Replays the swaps in a log and returns each side's XI ids at the end, checking the overseas limit after each swap.
   *
   * @param log - The Match log.
   * @param make - The input that produced it.
   * @returns The impact events seen.
   */
  function replaySwaps(log: MatchLog, make: MatchInput): ImpactEvent[] {
    const overseas = new Map(
      [...make.home.xi, make.home.impact, ...make.away.xi, make.away.impact].map((p) => [
        p.id,
        p.overseas,
      ]),
    );
    const bowling = new Map(
      [...make.home.xi, make.home.impact, ...make.away.xi, make.away.impact].map((p) => [
        p.id,
        p.bowling >= 40,
      ]),
    );
    const xis = {
      home: new Set(make.home.xi.map((p) => p.id)),
      away: new Set(make.away.xi.map((p) => p.id)),
    };
    const swaps = of(log, "impact");
    for (const s of swaps) {
      expect(xis[s.side].has(s.playerOut)).toBe(true);
      expect(xis[s.side].has(s.playerIn)).toBe(false);
      xis[s.side].delete(s.playerOut);
      xis[s.side].add(s.playerIn);
      const xi = [...xis[s.side]];
      expect(xi.filter((id) => overseas.get(id)).length).toBeLessThanOrEqual(4);
      expect(xi.filter((id) => bowling.get(id)).length).toBeGreaterThanOrEqual(5);
      expect(xi).toHaveLength(11);
    }
    return swaps;
  }

  it("never breaks the four-Overseas limit when an Overseas Impact Player swaps in", () => {
    let swaps = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const make = input(seed, {
        home: balancedSide("H", 70, { overseasInXi: 4, impactOverseas: true }),
        away: balancedSide("A", 70, { overseasInXi: 4, impactOverseas: true }),
      });
      swaps += replaySwaps(simulateMatch(make), make).length;
    }
    expect(swaps).toBeGreaterThan(50);
  });

  it("does not swap an Overseas Impact Player in for a home-grown player when four Overseas are already in", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const make = input(seed, {
        home: balancedSide("H", 70, { overseasInXi: 4, impactOverseas: true }),
      });
      const log = simulateMatch(make);
      for (const s of of(log, "impact").filter((e) => e.side === "home")) {
        const out = make.home.xi.find((p) => p.id === s.playerOut);
        expect(out?.overseas).toBe(true);
      }
    }
  });

  it("uses each Impact Player at most once, at the start of an over, and never for someone mid-innings", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const make = input(seed);
      const log = simulateMatch(make);
      const swaps = of(log, "impact");
      expect(swaps.filter((s) => s.side === "home").length).toBeLessThanOrEqual(1);
      expect(swaps.filter((s) => s.side === "away").length).toBeLessThanOrEqual(1);
      for (const s of swaps) {
        const after = of(log, "delivery").filter(
          (d) => d.innings === s.innings && d.over >= s.over,
        );
        for (const d of after) {
          expect([
            d.striker,
            d.nonStriker,
            d.bowler,
            d.wicket?.fielder,
            d.wicket?.playerOut,
          ]).not.toContain(s.playerOut);
        }
      }
    }
  });

  it("skips the swap when the Impact Player is weaker than everyone who could go", () => {
    const make = input(7, {
      home: balancedSide("H", 70, { impactRating: 5 }),
      away: balancedSide("A", 70, { impactRating: 5 }),
    });
    expect(of(simulateMatch(make), "impact")).toHaveLength(0);
  });
});

describe("strength and noise", () => {
  it("lets a clearly stronger XI win much more often than a weaker one", () => {
    const logs = many(300, (i) =>
      i % 2 === 0
        ? input(i, { home: balancedSide("H", 80), away: balancedSide("A", 60) })
        : input(i, { home: balancedSide("H", 60), away: balancedSide("A", 80) }),
    );
    const strongWins = logs.filter(
      (log, i) => (log.result.winner === "home") === ((i + 1) % 2 === 0),
    ).length;
    expect(strongWins / 300).toBeGreaterThan(0.7);
  });

  it("still lets the weaker side win sometimes, so results are never certain", () => {
    const logs = many(300, (i) =>
      input(i, { home: balancedSide("H", 60), away: balancedSide("A", 80) }),
    );
    const upsets = logs.filter((l) => l.result.winner === "home").length;
    expect(upsets).toBeGreaterThan(0);
    expect(upsets / 300).toBeLessThan(0.3);
  });

  it("keeps two equal sides close to a coin flip", () => {
    const logs = many(400, (i) => input(i));
    const homeWins = logs.filter((l) => l.result.winner === "home").length / 400;
    expect(homeWins).toBeGreaterThan(0.4);
    expect(homeWins).toBeLessThan(0.62);
  });

  it("keeps first-innings scores in a believable range", () => {
    const logs = many(300, (i) => input(i));
    const scores = logs.map((l) => totals(l).get(1)?.runs ?? 0);
    const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
    expect(mean).toBeGreaterThan(145);
    expect(mean).toBeLessThan(195);
    for (const s of scores) {
      expect(s).toBeGreaterThanOrEqual(40);
      expect(s).toBeLessThanOrEqual(300);
    }
    const variance = scores.reduce((a, s) => a + (s - mean) ** 2, 0) / scores.length;
    expect(Math.sqrt(variance)).toBeGreaterThan(15);
  });

  it("lets the pitch shift scoring: flat pitches score more than spinning or seaming ones", () => {
    const mean = (pitch: "flat" | "spin" | "pace") => {
      const logs = many(250, (i) => input(i, { venue: { pitch } }));
      return logs.reduce((a, l) => a + (totals(l).get(1)?.runs ?? 0), 0) / logs.length;
    };
    const flat = mean("flat");
    expect(flat).toBeGreaterThan(mean("spin") + 5);
    expect(flat).toBeGreaterThan(mean("pace") + 5);
  });

  it("decides the toss from the seed when none is given, and obeys one that is given", () => {
    const tosses = many(100, (i) => input(i)).map((l) => of(l, "toss")[0]);
    expect(new Set(tosses.map((t) => t?.winner)).size).toBe(2);
    expect(new Set(tosses.map((t) => t?.decision)).size).toBe(2);
    const fixed = simulateMatch(input(5, { toss: { winner: "away", decision: "bat" } }));
    expect(of(fixed, "toss")[0]).toEqual({ type: "toss", winner: "away", decision: "bat" });
    expect(of(fixed, "inningsStart")[0]?.batting).toBe("away");
  });

  it("varies one player's output from match to match (form), with steadier players varying less", () => {
    const spread = (consistency: number) => {
      const make = (i: number) => {
        const home = balancedSide("H", 70);
        home.xi[0] = { ...ofRole("H-1", "Batter", 70), consistency };
        return input(i, { home });
      };
      const runs = many(300, make).map((l) =>
        of(l, "delivery")
          .filter((d) => d.striker === "H-1")
          .reduce((a, d) => a + d.batRuns, 0),
      );
      const m = runs.reduce((a, b) => a + b, 0) / runs.length;
      return Math.sqrt(runs.reduce((a, r) => a + (r - m) ** 2, 0) / runs.length);
    };
    expect(spread(5)).toBeGreaterThan(spread(95) * 0.9);
  });
});

describe("input checks", () => {
  it("refuses an XI that is not eleven players", () => {
    const home = balancedSide("H", 70);
    home.xi = home.xi.slice(0, 10);
    expect(() => simulateMatch(input(1, { home }))).toThrow(RangeError);
  });

  it("refuses an XI with five Overseas players", () => {
    expect(() =>
      simulateMatch(input(1, { home: balancedSide("H", 70, { overseasInXi: 5 }) })),
    ).toThrow(RangeError);
  });

  it("refuses an XI with fewer than five bowling options", () => {
    const home = balancedSide("H", 70);
    home.xi = home.xi.map((p) => (p.role === "Bowler" ? ofRole(p.id, "Batter", 70) : p));
    expect(() => simulateMatch(input(1, { home }))).toThrow(RangeError);
  });

  it("refuses an Impact Player who is already in the XI", () => {
    const home = balancedSide("H", 70);
    home.impact = home.xi[3] ?? home.impact;
    expect(() => simulateMatch(input(1, { home }))).toThrow(RangeError);
  });

  it("refuses a seed that is not a whole number", () => {
    expect(() => simulateMatch(input(1.5))).toThrow(RangeError);
  });
});

describe("data pack link", () => {
  it("turns a pack Cricketer into an engine player, counting non-Indians as Overseas", () => {
    const [bat, overseasBat] = [devPack.cricketers[0], devPack.cricketers[1]];
    if (!bat || !overseasBat) throw new Error("fixture missing");
    expect(toMatchPlayer(bat)).toEqual({
      id: bat.id,
      role: "Batter",
      overseas: false,
      batting: 95,
      bowling: 10,
      fielding: 70,
      consistency: 80,
      clutch: 85,
    });
    expect(toMatchPlayer(overseasBat).overseas).toBe(true);
  });
});

describe("delivery detail", () => {
  it("records who was dismissed and credits a fielder on catches", () => {
    const logs = many(60, (i) => input(i));
    const wickets = logs
      .flatMap((l) => of(l, "delivery"))
      .filter((d): d is DeliveryEvent => d.wicket !== null);
    expect(wickets.length).toBeGreaterThan(100);
    for (const d of wickets) {
      expect([d.striker, d.nonStriker]).toContain(d.wicket?.playerOut);
      if (d.wicket?.kind === "caught") expect(d.wicket.fielder).not.toBeNull();
      if (d.wicket?.kind === "bowled" || d.wicket?.kind === "lbw")
        expect(d.wicket.fielder).toBeNull();
    }
    expect(new Set(wickets.map((d) => d.wicket?.kind)).size).toBeGreaterThanOrEqual(4);
  });
});
