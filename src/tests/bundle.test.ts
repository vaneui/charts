/**
 * @jest-environment node
 */
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { rollup } from "rollup";
import { GLYPH_WIDTHS, SYMBOL_WIDTHS, ZERO_WIDTH } from "../glyphs";

// A page pays for what each entry it imports carries after an app's bundler drops what is never
// used. The glyph tables (src/glyphs.ts, about 4KB gzip) are read only to fit category labels under
// a plot (`textEm`, `fitLabels` and `categoryLabels` in src/cartesian.tsx), so an entry that lays
// out no category labels must not carry them. src/cartesian.tsx decoded them when it loaded, so the
// scatter entry, which imports only `valueLabels` from it, carried them: it grew from 6.8 to 11.1KB
// gzip. Each built entry is bundled here as an app's bundler would, with esbuild (as
// scripts/size.mjs does) and with Rollup, react and @vaneui/ui left out, and its output searched
// for the tables. Runs on the build: after `npm run build`, and skipped while dist is older than the
// sources it is built from.

const root = path.join(__dirname, "..", "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")) as { exports: Record<string, { import?: { default: string } }> };
const external = ["react", "react/*", "react-dom", "react-dom/*", "@vaneui/ui", "@vaneui/ui/*"];
const isExternal = (id: string) => /^(react|react-dom|@vaneui\/ui)(\/|$)/.test(id);

/** The entries whose charts fit category labels under the plot: they need the tables. */
const LABELLED = ["./line", "./area", "./bar", "./combo", "./heatmap"];
const entries = Object.keys(pkg.exports).filter((subpath) => subpath !== "." && subpath !== "./css");
const unlabelled = entries.filter((subpath) => !LABELLED.includes(subpath));
const fileOf = (subpath: string) => path.join(root, pkg.exports[subpath].import!.default);

/**
 * Pieces of the tables' text that any bundler writes as they are: the longest run of each table
 * string that holds only letters, digits, commas, `~` and `?`, which no bundler escapes.
 */
const MARKERS = [...GLYPH_WIDTHS, SYMBOL_WIDTHS, ZERO_WIDTH].map((table) => {
  const runs = table.match(/[A-Za-z0-9,~?]+/g) ?? [];
  const longest = runs.reduce((a, b) => (b.length > a.length ? b : a), "");
  return longest.slice(0, 40);
});

/** The tables whose text is in `code`, by their names in src/glyphs.ts. */
function tablesIn(code: string): string[] {
  const names = [...GLYPH_WIDTHS.map((_, i) => `GLYPH_WIDTHS[${i}]`), "SYMBOL_WIDTHS", "ZERO_WIDTH"];
  return names.filter((_, i) => code.includes(MARKERS[i]));
}

/** Why the bundles cannot be checked now, or null: dist is missing or older than a source it is built from. */
function staleBuild(): string | null {
  const built = entries.map(fileOf);
  const missing = built.filter((file) => !fs.existsSync(file));
  if (missing.length) return `dist has no ${missing.map((f) => path.relative(root, f)).join(", ")}: run npm run build`;
  const oldest = Math.min(...built.map((file) => fs.statSync(file).mtimeMs));
  const sources = [
    path.join(root, "rollup.config.mjs"),
    ...fs
      .readdirSync(path.join(root, "src"))
      .filter((f) => /\.(ts|tsx)$/.test(f) && f !== "setupTests.ts")
      .map((f) => path.join(root, "src", f)),
  ];
  const newer = sources.filter((file) => fs.statSync(file).mtimeMs > oldest);
  return newer.length ? `dist is older than ${newer.map((f) => path.relative(root, f)).join(", ")}: run npm run build` : null;
}

async function withEsbuild(file: string): Promise<string> {
  const result = await build({ entryPoints: [file], bundle: true, minify: true, write: false, format: "esm", external, logLevel: "silent" });
  return result.outputFiles[0].text;
}

async function withRollup(file: string): Promise<string> {
  const bundle = await rollup({ input: file, external: isExternal, treeshake: true, onwarn: () => {} });
  const { output } = await bundle.generate({ format: "es" });
  await bundle.close();
  return output.map((chunk) => (chunk.type === "chunk" ? chunk.code : "")).join("\n");
}

const BUNDLERS: [string, (file: string) => Promise<string>][] = [
  ["esbuild", withEsbuild],
  ["Rollup", withRollup],
];

const stale = staleBuild();

describe("the glyph tables reach only the entries that fit category labels", () => {
  it("finds a piece of every table to look for", () => {
    expect(MARKERS.every((marker) => marker.length >= 16)).toBe(true);
  });

  if (stale) {
    console.warn(`bundle.test.ts: the bundles are not checked: ${stale}`);
    it.skip(`skipped: ${stale}`, () => {});
    return;
  }

  describe.each(BUNDLERS)("bundled with %s", (_, bundle) => {
    it.each(unlabelled)("%s carries no glyph table", async (subpath) => {
      expect(tablesIn(await bundle(fileOf(subpath)))).toEqual([]);
    });

    // the search finds the tables where they are needed, so an empty result above means they are gone
    it.each(LABELLED)("%s carries every glyph table", async (subpath) => {
      expect(tablesIn(await bundle(fileOf(subpath)))).toHaveLength(MARKERS.length);
    });
  });
});
