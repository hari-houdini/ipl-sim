import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Reads a repo file as text.
 *
 * @param path - Path relative to the repo root.
 * @returns The file contents.
 */
const read = (path: string) => readFileSync(path, "utf8");

/** How many days after its publish day a release is exempt from the release-age wait. */
const EXEMPTION_DAYS = 7;

/** Extra days a stale exemption may stay before the test fails, so a missed cleanup does not block every PR at once. */
const GRACE_DAYS = 7;

/** One day in milliseconds. */
const DAY_MS = 24 * 60 * 60 * 1000;

/** One entry of `minimumReleaseAgeExclude`: the `name@version` and the publish date from its comment. */
interface Exemption {
  name: string;
  date?: string;
}

/**
 * Reads every entry of `minimumReleaseAgeExclude`, whether quoted or not, whatever comments or blank lines sit between them.
 *
 * @param workspace - The text of `pnpm-workspace.yaml`.
 * @returns The entries in file order; empty when the list is missing.
 */
const parseExemptions = (workspace: string): Exemption[] => {
  const lines = workspace.split("\n");
  const start = lines.findIndex((l) => l.startsWith("minimumReleaseAgeExclude:"));
  if (start === -1) return [];
  const end = lines.findIndex((l, i) => i > start && /^\S/.test(l));
  return lines.slice(start + 1, end === -1 ? undefined : end).flatMap((line) => {
    if (!/^\s+-/.test(line)) return [];
    const m = line.match(/^\s+-\s+["']?([^"'\s#]+)["']?\s*(?:#.*?(\d{4}-\d{2}-\d{2}))?/);
    // An entry the pattern cannot read is kept, without a date, so the date check reports it.
    return [{ name: m?.[1] ?? line.trim(), date: m?.[2] }];
  });
};

/** The workflow files, as `[path, text]` pairs. */
const workflows = readdirSync(".github/workflows").map(
  (f) => [f, read(`.github/workflows/${f}`)] as const,
);

describe("npm dependencies", () => {
  it("are pinned to one exact version, with no ^ or ~ ranges", () => {
    const pkg = JSON.parse(read("package.json"));
    const loose = Object.entries({
      ...pkg.dependencies,
      ...pkg.devDependencies,
      ...pkg.optionalDependencies,
    }).filter(([, v]) => !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(v as string));
    expect(loose).toEqual([]);
  });
});

describe("GitHub Actions", () => {
  it("are pinned to a full commit SHA with the release named in a comment", () => {
    const loose = workflows.flatMap(([file, text]) =>
      [...text.matchAll(/^\s*-?\s*uses:\s*(\S+)(.*)$/gm)]
        .filter(([, ref]) => !ref.startsWith("./") && !ref.startsWith("docker://"))
        .filter(([, ref, rest]) => !/@[0-9a-f]{40}$/.test(ref) || !/#\s*v\d/.test(rest))
        .map(([, ref]) => `${file}: ${ref}`),
    );
    expect(loose).toEqual([]);
  });

  it("run job containers from an image pinned by digest", () => {
    const loose = workflows.flatMap(([file, text]) =>
      [...text.matchAll(/^\s*(?:container|image):\s*(\S+)/gm)]
        .filter(([, image]) => !/@sha256:[0-9a-f]{64}$/.test(image))
        .map(([, image]) => `${file}: ${image}`),
    );
    expect(loose).toEqual([]);
  });
});

describe("pnpm install safety settings", () => {
  const ws = read("pnpm-workspace.yaml");

  it("waits at least 7 days before installing a new release", () => {
    const minutes = Number(ws.match(/^minimumReleaseAge:\s*(\d+)/m)?.[1]);
    expect(minutes).toBeGreaterThanOrEqual(7 * 24 * 60);
  });

  it("refuses downgraded trust, exotic sub-dependencies and unapproved build scripts", () => {
    expect(ws).toMatch(/^trustPolicy:\s*no-downgrade/m);
    expect(ws).toMatch(/^blockExoticSubdeps:\s*true/m);
    expect(ws).toMatch(/^strictDepBuilds:\s*true/m);
  });

  const exemptions = parseExemptions(ws);

  it("lists its exemptions in a form the guard can read", () => {
    // Either `[]` or one `- name@version` per line; an inline list would slip past the parser.
    expect(ws).toMatch(/^minimumReleaseAgeExclude:[ \t]*(\[\])?[ \t]*(#.*)?$/m);
  });

  it("gives every exemption a publish date", () => {
    expect(exemptions.filter((e) => !e.date).map((e) => e.name)).toEqual([]);
  });

  it("removes an exemption soon after its release is old enough", () => {
    // Dates carry no time of day, so count from the end of the publish day.
    const limit = (EXEMPTION_DAYS + GRACE_DAYS + 1) * DAY_MS;
    const stale = exemptions
      .filter((e) => e.date && Date.now() > new Date(e.date).getTime() + limit)
      .map((e) => e.name);
    expect(stale, "delete these from minimumReleaseAgeExclude").toEqual([]);
  });

  it("saves new dependencies as exact versions", () => {
    expect(ws).toMatch(/^savePrefix:\s*(""|'')/m);
  });
});

describe("Dependabot", () => {
  it("waits 7 days before proposing a normal update, for every ecosystem", () => {
    const text = read(".github/dependabot.yml");
    const ecosystems = text.match(/package-ecosystem:/g)?.length ?? 0;
    const cooldowns = text.match(/default-days:\s*7\b/g)?.length ?? 0;
    expect(ecosystems).toBeGreaterThan(0);
    expect(cooldowns).toBe(ecosystems);
  });
});
