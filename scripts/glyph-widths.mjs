// Writes src/glyphs.ts: how wide each character is drawn, the table the x axis lays its labels
// out with (`textEm` in src/cartesian.tsx). Run `node scripts/glyph-widths.mjs` after a change to
// the fonts the promise is made for; it needs the Chromium of the e2e tests
// (`npx playwright install chromium`).
//
// The widths are advances, with no kerning (which only narrows a word): Inter with the tabular
// digits the charts set, read in Chromium from the @fontsource-variable/inter files the e2e
// fixtures load, and DejaVu Sans and Liberation Sans (the metrics of Arial and Helvetica), read
// from the font files bundled with the e2e fixtures. Each is rounded up to a hundredth of an em. A
// character a font has no glyph for takes the widest of the others, which is what a fallback font
// may draw. The marks and format characters (Unicode's Mn, Me, Cf, Zl and Zp) are read from this
// Node's Unicode tables here, once, so the package itself never asks the JavaScript engine about a
// character: the server and every browser give a label the same room.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "src/glyphs.ts");

/** The code points with a width of their own in each font's table: Latin, IPA, Greek, Cyrillic, Latin Extended Additional, punctuation, currency, letterlike forms and number forms. */
const RUNS = [
  [0x20, 0x52f],
  [0x1e00, 0x1eff],
  [0x2000, 0x218f],
];
/** Arrows, technical symbols, enclosed numbers, box drawing, shapes, dingbats and supplemental arrows: one width per 16 code points, at least an emoji's. */
const SYMBOLS = [0x2190, 0x2bff];
const GROUP = 16;
const EMOJI_EM = 1.25;
const DRAWS_NOTHING = /^[\p{Mn}\p{Me}\p{Cf}\p{Zl}\p{Zp}]$/u;

/** A TrueType font's advances: whether it has a glyph for a code point, and its advance in em. */
function ttf(file) {
  const b = fs.readFileSync(file);
  const tables = {};
  for (let i = 0; i < b.readUInt16BE(4); i++) {
    const record = 12 + i * 16;
    tables[b.toString("latin1", record, record + 4)] = b.readUInt32BE(record + 8);
  }
  const unitsPerEm = b.readUInt16BE(tables.head + 18);
  const metrics = b.readUInt16BE(tables.hhea + 34);
  const advance = (glyph) => b.readUInt16BE(tables.hmtx + 4 * Math.min(glyph, metrics - 1));
  let format4 = -1;
  let format12 = -1;
  for (let i = 0; i < b.readUInt16BE(tables.cmap + 2); i++) {
    const record = tables.cmap + 4 + i * 8;
    const offset = tables.cmap + b.readUInt32BE(record + 4);
    const [platform, encoding, format] = [b.readUInt16BE(record), b.readUInt16BE(record + 2), b.readUInt16BE(offset)];
    if (platform === 3 && encoding === 10 && format === 12) format12 = offset;
    if (platform === 3 && encoding === 1 && format === 4) format4 = offset;
  }
  const glyphOf = (cp) => {
    if (format12 >= 0) {
      for (let i = 0; i < b.readUInt32BE(format12 + 12); i++) {
        const group = format12 + 16 + i * 12;
        if (cp >= b.readUInt32BE(group) && cp <= b.readUInt32BE(group + 4)) return b.readUInt32BE(group + 8) + cp - b.readUInt32BE(group);
      }
      return 0;
    }
    if (cp > 0xffff) return 0;
    const segments = b.readUInt16BE(format4 + 6) / 2;
    const ends = format4 + 14;
    const starts = ends + segments * 2 + 2;
    const deltas = starts + segments * 2;
    const ranges = deltas + segments * 2;
    for (let i = 0; i < segments; i++) {
      if (cp > b.readUInt16BE(ends + i * 2)) continue;
      const start = b.readUInt16BE(starts + i * 2);
      if (cp < start) return 0;
      const delta = b.readInt16BE(deltas + i * 2);
      const range = b.readUInt16BE(ranges + i * 2);
      if (range === 0) return (cp + delta) & 0xffff;
      const glyph = b.readUInt16BE(ranges + i * 2 + range + (cp - start) * 2);
      return glyph === 0 ? 0 : (glyph + delta) & 0xffff;
    }
    return 0;
  };
  return (cp) => (glyphOf(cp) ? advance(glyphOf(cp)) / unitsPerEm : undefined);
}

const fonts = path.join(root, "e2e/fixtures/fonts");
const dejavu = ttf(path.join(fonts, "DejaVuSans.ttf"));
const liberation = ttf(path.join(fonts, "LiberationSans-Regular.ttf"));

const span = ([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const cps = [...RUNS.flatMap(span), ...span(SYMBOLS)];

// Inter in Chromium: each character on its own at 1000px, with tabular digits and no kerning. Where
// Inter has no glyph the browser draws the next font of the list: both bundled fonts are tried.
const browser = await chromium.launch();
let inter;
try {
  const page = await browser.newPage();
  const interDir = path.join(root, "node_modules/@fontsource-variable/inter");
  await page.route("http://glyphs.local/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/") {
      return route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><link rel="stylesheet" href="/inter/index.css"><style>
          @font-face { font-family: "Fixture DejaVu Sans"; src: url(/fonts/DejaVuSans.ttf); }
          @font-face { font-family: "Fixture Liberation Sans"; src: url(/fonts/LiberationSans-Regular.ttf); }
        </style>`,
      });
    }
    const file = url.pathname.startsWith("/inter/") ? path.join(interDir, url.pathname.slice(7)) : path.join(fonts, url.pathname.slice(7));
    return route.fulfill({ body: fs.readFileSync(file), contentType: file.endsWith(".css") ? "text/css" : "font/woff2" });
  });
  await page.goto("http://glyphs.local/");
  inter = await page.evaluate(async (cps) => {
    const text = cps.map((cp) => String.fromCodePoint(cp)).join("");
    for (const family of ['"Inter Variable"', '"Fixture DejaVu Sans"', '"Fixture Liberation Sans"']) await document.fonts.load(`400 1000px ${family}`, text);
    await document.fonts.ready;
    const host = document.createElement("div");
    host.style.cssText = "position: absolute; left: 0; top: 0; white-space: pre; font-size: 1000px; font-weight: 400; font-variant-numeric: tabular-nums; font-kerning: none;";
    document.body.append(host);
    const widths = ['"Inter Variable", "Fixture DejaVu Sans"', '"Inter Variable", "Fixture Liberation Sans"'].map((family) => {
      const spans = cps.map((cp) => {
        const s = document.createElement("span");
        s.textContent = String.fromCodePoint(cp);
        s.style.cssText = `position: absolute; font-family: ${family};`;
        host.append(s);
        return s;
      });
      const em = spans.map((s) => s.getBoundingClientRect().width / 1000);
      host.textContent = "";
      return em;
    });
    return widths[0].map((w, i) => Math.max(w, widths[1][i]));
  }, cps);
} finally {
  await browser.close();
}
const interOf = new Map(cps.map((cp, i) => [cp, inter[i]]));

const hundredths = (em) => Math.ceil(em * 100 - 1e-6);
const drawsNothing = (cp) => DRAWS_NOTHING.test(String.fromCodePoint(cp));
/** Each font's width of a code point, in em; one it lacks takes the widest of the others. */
function widths(cp) {
  if (drawsNothing(cp)) return [0, 0, 0];
  const own = [interOf.get(cp), dejavu(cp), liberation(cp)];
  const widest = Math.max(...own.filter((w) => w !== undefined));
  return own.map((w) => (w === undefined ? widest : w));
}

/** One character per value, from 0 to 187 hundredths: a printable ASCII character, `~` and a second one from 94 up. */
function encode(values) {
  return values
    .map((v) => {
      if (!Number.isInteger(v) || v < 0 || v > 187) throw new Error(`a width of ${v} hundredths cannot be written`);
      return v < 94 ? String.fromCharCode(32 + v) : `~${String.fromCharCode(32 + v - 94)}`;
    })
    .join("");
}

const runCps = RUNS.flatMap(span);
const tables = [0, 1, 2].map((font) => encode(runCps.map((cp) => hundredths(widths(cp)[font]))));
const groups = [];
for (let from = SYMBOLS[0]; from <= SYMBOLS[1]; from += GROUP) {
  let widest = EMOJI_EM;
  for (let cp = from; cp < from + GROUP; cp++) if (!drawsNothing(cp)) widest = Math.max(widest, ...widths(cp));
  groups.push(hundredths(widest));
}

// Every other code point that draws nothing, in the BMP and among the variation selectors and tags.
const zero = [];
let start = -1;
for (const [from, to] of [[0, 0xffff], [0xe0000, 0xe0fff]]) {
  for (let cp = from; cp <= to + 1; cp++) {
    const nothing = cp <= to && drawsNothing(cp) && !RUNS.some(([a, b]) => cp >= a && cp <= b);
    if (nothing && start < 0) start = cp;
    if (!nothing && start >= 0) {
      zero.push([start, cp - 1]);
      start = -1;
    }
  }
}
let last = 0;
const zeroText = zero
  .flatMap(([a, b]) => {
    const pair = [(a - last).toString(36), (b - a).toString(36)];
    last = b;
    return pair;
  })
  .join(",");

const hex = (cp) => `0x${cp.toString(16)}`;
const source = `// Written by scripts/glyph-widths.mjs: do not edit by hand. How wide characters are drawn, for the
// room of the x axis labels (\`textEm\` in src/cartesian.tsx), from Unicode ${process.versions.unicode}.

/** The code points of the width tables, first and last of each run, in order. */
export const GLYPH_RUNS: readonly (readonly [number, number])[] = [${RUNS.map(([a, b]) => `[${hex(a)}, ${hex(b)}]`).join(", ")}];

/**
 * The advance of each code point of \`GLYPH_RUNS\`, in hundredths of an em, rounded up, in Inter
 * with tabular digits, DejaVu Sans and Liberation Sans: a character a font lacks takes the widest
 * of the others, and marks and format characters none. One character per value: its code less 32,
 * or \`~\` and a second one for 94 and up.
 */
export const GLYPH_WIDTHS: readonly string[] = [
${tables.map((t) => `  ${JSON.stringify(t)},`).join("\n")}
];

/** The arrows, symbols, shapes and dingbats from ${hex(SYMBOLS[0])} to ${hex(SYMBOLS[1])}: the widest of each ${GROUP} code points in the three fonts, and at least ${EMOJI_EM}em, an emoji's, written like \`GLYPH_WIDTHS\`. */
export const SYMBOL_FROM = ${hex(SYMBOLS[0])};
export const SYMBOL_TO = ${hex(SYMBOLS[1])};
export const SYMBOL_GROUP = ${GROUP};
export const SYMBOL_WIDTHS = ${JSON.stringify(encode(groups))};

/**
 * The other code points that draw nothing of their own (combining marks, format characters, the
 * line and paragraph separators) in the BMP and among the variation selectors and tags: pairs of
 * base 36 numbers, the distance from the end of the range before and the length less one.
 */
export const ZERO_WIDTH = ${JSON.stringify(zeroText)};
`;
fs.writeFileSync(out, source);
console.log(`glyph-widths: wrote ${path.relative(root, out)}, ${runCps.length} code points in 3 fonts, ${groups.length} symbol groups, ${zero.length} ranges that draw nothing`);
