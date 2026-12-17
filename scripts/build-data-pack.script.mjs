// Offline only. Builds src/server/data-pack/real-pack.data.json from Cricsheet downloads you unzipped yourself.
// Usage: node scripts/build-data-pack.script.mjs <ipl_json dir> <international dirs, comma separated, e.g. tests_json,odis_json,t20s_json>
// Nothing is fetched here; download the files from https://cricsheet.org/downloads/ first (ODC-By licence, attribution required).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join } from "node:path";

// The project's imports leave out ".ts"; teach Node to add it so the script can use the real build code.
registerHooks({
  /** Tries the import as written, then with ".ts" added. */
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (specifier.startsWith(".")) return nextResolve(`${specifier}.ts`, context);
      throw error;
    }
  },
});

const [iplDir, internationalDirs] = process.argv.slice(2);
if (!iplDir || !internationalDirs) {
  console.error("Usage: node scripts/build-data-pack.script.mjs <ipl_json dir> <dir1,dir2,...>");
  process.exit(1);
}

/** Reads every match file in a folder (the folder also holds a README, which is skipped). */
const readMatches = (dir) =>
  readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => JSON.parse(readFileSync(join(dir, file), "utf8")));

const { buildPack } = await import("../src/server/data-pack/pack-build.engine.ts");
/** The finished pack, already checked by the validator. */
const pack = buildPack({
  ipl: readMatches(iplDir),
  internationals: internationalDirs.split(",").flatMap(readMatches),
});
/** Where the pack is written. */
const out = new URL("../src/server/data-pack/real-pack.data.json", import.meta.url);
writeFileSync(out, `${JSON.stringify(pack, null, 2)}\n`);
console.log(`Wrote ${pack.cricketers.length} Cricketers to ${out.pathname}`);
