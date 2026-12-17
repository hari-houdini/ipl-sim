import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";

/** The file kinds ADR 0006 allows, with the extensions each may use. */
const TYPES: Record<string, string> = {
  element: "ts",
  component: "tsx|astro",
  page: "astro",
  layout: "astro",
  template: "html",
  module: "css",
  types: "ts",
  const: "ts",
  schema: "ts",
  service: "ts",
  adapter: "ts",
  engine: "ts",
  animation: "ts",
  plugin: "ts",
  worker: "ts",
  harness: "ts",
  setup: "ts",
  config: "ts|mjs",
  script: "mjs",
  test: "ts|tsx",
  data: "json",
};

/** A lower-case word, optionally joined to more words with hyphens. */
const WORD = "[a-z0-9]+(?:-[a-z0-9]+)*";

/** Matches `<domain>.<subtype?>.<type>.<extension>` for the allowed types. */
const NAME = new RegExp(
  `^${WORD}(?:\\.${WORD})?\\.(?:${Object.entries(TYPES)
    .map(([type, ext]) => `${type}\\.(?:${ext})`)
    .join("|")})$`,
);

/** Matches the cross-domain files: `global.css`, `global.const.ts` and `global.d.ts`. */
const GLOBAL = /^global(?:\.const\.ts|\.d\.ts|\.css)$/;

/** Files whose names a tool or framework dictates; they cannot follow the convention. */
const EXEMPT = [/^src\/pages\//, /^src\/middleware\.ts$/, /^src\/env\.d\.ts$/];

/**
 * Lists the tracked and new source files the convention applies to.
 *
 * @returns Repo-relative paths under `src/`, `tests/`, `scripts/` and `e2e/`.
 */
function sourceFiles(): string[] {
  return execSync("git ls-files --cached --others --exclude-standard src tests scripts e2e", {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
}

describe("file naming convention", () => {
  it("names every source file <domain>.<subtype?>.<type>.<extension>", () => {
    const bad = sourceFiles().filter((path) => {
      if (EXEMPT.some((e) => e.test(path))) return false;
      const name = path.split("/").pop() ?? path;
      return !NAME.test(name) && !GLOBAL.test(name);
    });
    expect(bad).toEqual([]);
  });

  it("has no barrel files", () => {
    expect(sourceFiles().filter((p) => /(^|\/)index\.(ts|tsx|js|mjs)$/.test(p))).toEqual([]);
  });
});
