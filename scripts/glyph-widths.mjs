// Writes src/glyphs.ts, the widths `textEm` reads. Rerun after a font change; needs the Chromium of Playwright.
import fs from "node:fs";
import path from "node:path";
import { brotliDecompressSync } from "node:zlib";
import { chromium } from "@playwright/test";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "src/glyphs.ts");

/** The characters with a width of their own in each font's table. */
const RUNS = [
  [0x20, 0x52f],
  [0x1e00, 0x1eff],
  [0x2000, 0x218f],
];
/** Symbols take one width per 16 code points, at least an emoji's. */
const SYMBOLS = [0x2190, 0x2bff];
const GROUP = 16;
/** The emoji blocks, where a character outside the tables gets an emoji's room. */
const EMOJI = [0x1f000, 0x1faff];
const EMOJI_EM = 1.25;
const DRAWS_NOTHING = /^[\p{Mn}\p{Me}\p{Cf}\p{Zl}\p{Zp}]$/u;
/** The scripts whose letters join, and the characters they share with them. */
const JOINS =
  /^[\p{scx=Arabic}\p{scx=Syriac}\p{scx=Nko}\p{scx=Mongolian}\p{scx=Mandaic}\p{scx=Manichaean}\p{scx=Psalter_Pahlavi}\p{scx=Hanifi_Rohingya}\p{scx=Sogdian}\p{scx=Old_Uyghur}\p{scx=Adlam}\p{scx=Phags_Pa}]$/u;
/** The Arabic presentation forms: each is a letter in one of its forms, the letter its compatibility decomposition. */
const PRESENTATION_FORMS = [
  [0xfb50, 0xfdff],
  [0xfe70, 0xfeff],
];

/** The glyph of each code point, from the first Unicode subtable (format 12 or 4) that has one for it. */
function cmapOf(b, cmap) {
  const glyphs = new Map();
  for (let i = 0; i < b.readUInt16BE(cmap + 2); i++) {
    const record = cmap + 4 + i * 8;
    const [platform, encoding] = [b.readUInt16BE(record), b.readUInt16BE(record + 2)];
    const offset = cmap + b.readUInt32BE(record + 4);
    const format = b.readUInt16BE(offset);
    if (!(platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10)))) continue;
    if (format === 12) {
      for (let g = 0; g < b.readUInt32BE(offset + 12); g++) {
        const group = offset + 16 + g * 12;
        const start = b.readUInt32BE(group);
        for (let cp = start; cp <= b.readUInt32BE(group + 4); cp++) {
          const glyph = b.readUInt32BE(group + 8) + cp - start;
          if (glyph && !glyphs.has(cp)) glyphs.set(cp, glyph);
        }
      }
    } else if (format === 4) {
      const segments = b.readUInt16BE(offset + 6) / 2;
      const ends = offset + 14;
      const starts = ends + segments * 2 + 2;
      const deltas = starts + segments * 2;
      const ranges = deltas + segments * 2;
      for (let s = 0; s < segments; s++) {
        const start = b.readUInt16BE(starts + s * 2);
        const delta = b.readInt16BE(deltas + s * 2);
        const range = b.readUInt16BE(ranges + s * 2);
        for (let cp = start; cp <= b.readUInt16BE(ends + s * 2) && cp !== 0xffff; cp++) {
          let glyph = (cp + delta) & 0xffff;
          if (range !== 0) {
            const g = b.readUInt16BE(ranges + s * 2 + range + (cp - start) * 2);
            glyph = g === 0 ? 0 : (g + delta) & 0xffff;
          }
          if (glyph && !glyphs.has(cp)) glyphs.set(cp, glyph);
        }
      }
    }
  }
  return glyphs;
}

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
  const em = (cp) => (glyphOf(cp) ? advance(glyphOf(cp)) / unitsPerEm : undefined);
  em.codePoints = () => Array.from(cmapOf(b, tables.cmap).keys());
  return em;
}

/** A number of the WOFF2 table directory (UIntBase128), read at `at.i`, which it moves past. */
function base128(b, at) {
  let value = 0;
  for (let n = 0; n < 5; n++) {
    const byte = b[at.i++];
    value = value * 128 + (byte & 0x7f);
    if (!(byte & 0x80)) return value;
  }
  throw new Error("a WOFF2 table length runs past five bytes");
}

/** The code points a WOFF2 font has a glyph for, from the `cmap` in its Brotli stream (never transformed). */
function woff2CodePoints(file) {
  const b = fs.readFileSync(file);
  const at = { i: 48 };
  const lengths = [];
  for (let t = 0; t < b.readUInt16BE(12); t++) {
    const flags = b[at.i++];
    const index = flags & 0x3f;
    const tag = index === 63 ? b.toString("latin1", at.i, (at.i += 4)) : index;
    const own = base128(b, at);
    // glyf (10) and loca (11) are transformed at version 0, every other table at any other version
    const transformed = index === 10 || index === 11 ? flags >> 6 === 0 : flags >> 6 !== 0;
    lengths.push({ cmap: tag === 0 || tag === "cmap", length: transformed ? base128(b, at) : own });
  }
  const data = brotliDecompressSync(b.subarray(at.i, at.i + b.readUInt32BE(20)));
  let offset = 0;
  for (const { cmap, length } of lengths) {
    if (cmap) return Array.from(cmapOf(data, offset).keys());
    offset += length;
  }
  throw new Error(`${file} has no cmap table`);
}

/** The code points a stylesheet draws from its own files, each file's within its rule's `unicode-range`. */
function stylesheetCodePoints(file) {
  const css = fs.readFileSync(file, "utf8");
  const cps = new Set();
  for (const [, rule] of css.matchAll(/@font-face\s*{([^}]*)}/g)) {
    const src = /url\(\s*['"]?([^'")]+)['"]?\s*\)/.exec(rule)?.[1];
    if (!src) continue;
    const ranges = (/unicode-range:\s*([^;]+)/.exec(rule)?.[1] ?? "U+0-10FFFF").split(",").map((part) => {
      const [from, to = from] = part.trim().replace(/^U\+/i, "").split("-");
      return [parseInt(from, 16), parseInt(to, 16)];
    });
    for (const cp of woff2CodePoints(path.join(path.dirname(file), src))) if (ranges.some(([from, to]) => cp >= from && cp <= to)) cps.add(cp);
  }
  return Array.from(cps);
}

const fonts = path.join(root, "e2e/fixtures/fonts");
const interDir = path.join(root, "node_modules/@fontsource-variable/inter");
const dejavu = ttf(path.join(fonts, "DejaVuSans.ttf"));
const liberation = ttf(path.join(fonts, "LiberationSans-Regular.ttf"));

const span = ([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const within = (cp, [from, to]) => cp >= from && cp <= to;
const inTables = (cp) => RUNS.some((run) => within(cp, run)) || within(cp, SYMBOLS);
const drawsNothing = (cp) => DRAWS_NOTHING.test(String.fromCodePoint(cp));
const cps = [...RUNS.flatMap(span), ...span(SYMBOLS)];

/** Every code point each font has a glyph for and draws something of its own, by the family the page loads it as. */
const FONTS = [
  { family: "Inter Variable", codePoints: stylesheetCodePoints(path.join(interDir, "index.css")) },
  { family: "Fixture DejaVu Sans", codePoints: dejavu.codePoints(), file: dejavu },
  { family: "Fixture Liberation Sans", codePoints: liberation.codePoints(), file: liberation },
].map((font) => ({ ...font, codePoints: font.codePoints.filter((cp) => !drawsNothing(cp)).sort((a, b) => a - b) }));

const browser = await chromium.launch();
let inter;
/** For each font of `FONTS`, the widest it draws each of its code points, in em, in any of its forms. */
let drawn;
try {
  const page = await browser.newPage();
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
  // Measured at 1000px with tabular digits and no kerning. Where Inter has no glyph, the next font is measured.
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
  // Every code point in its font alone, so no fallback draws it, and a joining letter in each of its forms.
  drawn = [];
  for (const font of FONTS) {
    const chars = font.codePoints.map((cp) => String.fromCodePoint(cp));
    drawn.push(
      await page.evaluate(
        async ({ family, chars, joins }) => {
          const ZWJ = "\u200d";
          const SIZE = 1000;
          await document.fonts.load(`400 ${SIZE}px "${family}"`, chars.join(""));
          await document.fonts.ready;
          if (!document.fonts.check(`400 ${SIZE}px "${family}"`, chars.join(""))) throw new Error(`${family} did not load`);
          const host = document.createElement("div");
          host.style.cssText = `position: absolute; left: 0; top: 0; white-space: pre; font-size: ${SIZE}px; font-weight: 400; font-variant-numeric: tabular-nums; font-family: "${family}";`;
          const span = (text) => {
            const s = document.createElement("span");
            s.textContent = text;
            s.style.position = "absolute";
            host.append(s);
            return s;
          };
          const joiner = span(ZWJ);
          const spans = chars.map((c, i) => (joins[i] ? [span(c), span(`${ZWJ}${c}`), span(`${c}${ZWJ}`), span(`${ZWJ}${c}${ZWJ}`)] : [span(c)]));
          document.body.append(host);
          const zwj = joiner.getBoundingClientRect().width;
          const widest = spans.map((forms) => Math.max(...forms.map((s, f) => (s.getBoundingClientRect().width - (f === 0 ? 0 : f === 3 ? 2 : 1) * zwj) / SIZE)));
          host.remove();
          return widest;
        },
        { family: font.family, chars, joins: chars.map((c) => JOINS.test(c)) },
      ),
    );
  }
} finally {
  await browser.close();
}
const interOf = new Map(cps.map((cp, i) => [cp, inter[i]]));
/** The widest each font draws a code point, in em: in every form in Chromium, and by the font file's advances. */
const drawnOf = FONTS.map((font, f) => {
  const widest = new Map(font.codePoints.map((cp, i) => [cp, drawn[f][i]]));
  const raise = (cp, em) => widest.set(cp, Math.max(widest.get(cp) ?? 0, em));
  if (font.file) {
    for (const cp of font.codePoints) {
      raise(cp, font.file(cp));
      if (!PRESENTATION_FORMS.some((forms) => within(cp, forms))) continue;
      const letter = Array.from(String.fromCodePoint(cp).normalize("NFKC"));
      if (letter.length === 1 && !drawsNothing(letter[0].codePointAt(0))) raise(letter[0].codePointAt(0), font.file(cp));
    }
  }
  return widest;
});

const hundredths = (em) => Math.ceil(em * 100 - 1e-6);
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

// What each font draws must fit the tables.
for (const [f, font] of FONTS.entries()) {
  for (const [cp, em] of drawnOf[f]) {
    const room = RUNS.some((run) => within(cp, run)) ? hundredths(widths(cp)[f]) : within(cp, SYMBOLS) ? groups[Math.floor((cp - SYMBOLS[0]) / GROUP)] : Infinity;
    if (em > room / 100 + 0.0005) throw new Error(`${font.family} draws U+${cp.toString(16)} ${em}em wide, wider than its room in the tables (${room / 100}em)`);
  }
}

// Code points outside the tables that a font draws wider than the room they get otherwise.
const otherRoom = (cp) => hundredths(within(cp, EMOJI) ? EMOJI_EM : 1);
const wide = new Map();
for (const widest of drawnOf) {
  for (const [cp, em] of widest) {
    if (inTables(cp) || drawsNothing(cp) || hundredths(em) <= otherRoom(cp)) continue;
    wide.set(cp, Math.max(wide.get(cp) ?? 0, hundredths(em)));
  }
}
const wideRuns = [];
for (const cp of Array.from(wide.keys()).sort((a, b) => a - b)) {
  const last = wideRuns.at(-1);
  if (last && last.to === cp - 1 && last.width === wide.get(cp)) last.to = cp;
  else wideRuns.push({ from: cp, to: cp, width: wide.get(cp) });
}
let wideEnd = 0;
const wideText = wideRuns
  .map(({ from, to, width }) => {
    const triple = [(from - wideEnd).toString(36), (to - from).toString(36), (width - 100).toString(36)];
    wideEnd = to;
    return triple;
  })
  .join(",");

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
const source = `// Written by scripts/glyph-widths.mjs from Unicode ${process.versions.unicode}: do not edit by hand.

/** The code points of the width tables, first and last of each run, in order. */
export const GLYPH_RUNS: readonly (readonly [number, number])[] = [${RUNS.map(([a, b]) => `[${hex(a)}, ${hex(b)}]`).join(", ")}];

/** Each font's advances in hundredths of an em. One character per value: its code less 32, or \`~\` and a second one. */
export const GLYPH_WIDTHS: readonly string[] = [
${tables.map((t) => `  ${JSON.stringify(t)},`).join("\n")}
];

/** The widest of each ${GROUP} code points from ${hex(SYMBOLS[0])} to ${hex(SYMBOLS[1])}, at least an emoji's, written like \`GLYPH_WIDTHS\`. */
export const SYMBOL_FROM = ${hex(SYMBOLS[0])};
export const SYMBOL_TO = ${hex(SYMBOLS[1])};
export const SYMBOL_GROUP = ${GROUP};
export const SYMBOL_WIDTHS = ${JSON.stringify(encode(groups))};

/** The emoji blocks, and the width of an emoji in hundredths of an em. */
export const EMOJI_FROM = ${hex(EMOJI[0])};
export const EMOJI_TO = ${hex(EMOJI[1])};
export const EMOJI_WIDTH = ${hundredths(EMOJI_EM)};

/** Code points drawn wider than an em, as base 36 triples: distance from the run before, length - 1, width - 100. */
export const WIDE_RUNS = ${JSON.stringify(wideText)};

/** Code points that draw nothing: base 36 pairs of the distance from the last range and the length less one. */
export const ZERO_WIDTH = ${JSON.stringify(zeroText)};
`;
fs.writeFileSync(out, source);
console.log(
  `glyph-widths: wrote ${path.relative(root, out)}, ${runCps.length} code points in 3 fonts, ${groups.length} symbol groups, ${wide.size} wider code points in ${wideRuns.length} runs, ${zero.length} ranges that draw nothing`,
);
