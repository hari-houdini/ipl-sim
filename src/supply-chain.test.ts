import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Reads a repo file as text.
 *
 * @param path - Path relative to the repo root.
 * @returns The file contents.
 */
const read = (path: string) => readFileSync(path, "utf8");

/** The workflow files, as `[path, text]` pairs. */
const workflows = readdirSync(".github/workflows").map(
  (f) => [f, read(`.github/workflows/${f}`)] as const,
);

describe("npm dependencies", () => {
  it("are pinned to one exact version, with no ^ or ~ ranges", () => {
    const pkg = JSON.parse(read("package.json"));
    const loose = Object.entries({ ...pkg.dependencies, ...pkg.devDependencies }).filter(
      ([, v]) => !/^\d+\.\d+\.\d+$/.test(v as string),
    );
    expect(loose).toEqual([]);
  });
});

describe("GitHub Actions", () => {
  it("are pinned to a full commit SHA with the release named in a comment", () => {
    const loose = workflows.flatMap(([file, text]) =>
      [...text.matchAll(/^\s*-?\s*uses:\s*(\S+)(.*)$/gm)]
        .filter(([, ref, rest]) => !/@[0-9a-f]{40}$/.test(ref) || !/#\s*v\d/.test(rest))
        .map(([, ref]) => `${file}: ${ref}`),
    );
    expect(loose).toEqual([]);
  });

  it("run job containers from an image pinned by digest", () => {
    const loose = workflows.flatMap(([file, text]) =>
      [...text.matchAll(/^\s*container:\s*(\S+)/gm)]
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

  it("keeps a release-age exemption for no longer than 7 days after the release day", () => {
    // The date has no time of day, so count to the end of the publish day.
    const sevenDays = 8 * 24 * 60 * 60 * 1000;
    const expired = [...ws.matchAll(/^\s+- "([^"]+)"\s*#.*?(\d{4}-\d{2}-\d{2})/gm)]
      .filter(([, , date]) => Date.now() > new Date(date).getTime() + sevenDays)
      .map(([, name]) => name);
    // Fails on purpose: these releases are now old enough, so delete them from the exclude list.
    expect(expired, "delete these from minimumReleaseAgeExclude").toEqual([]);
  });

  it("gives every exemption a publish date", () => {
    const block = ws.match(/^minimumReleaseAgeExclude:\n((?:\s+- .*\n)*)/m)?.[1] ?? "";
    const undated = block.split("\n").filter((l) => l.trim() && !/#.*\d{4}-\d{2}-\d{2}/.test(l));
    expect(undated).toEqual([]);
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
