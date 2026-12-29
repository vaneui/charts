import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";

/**
 * Which characters a font has: every code point its `cmap` maps to a glyph, read from the font file
 * (TrueType `.ttf`, or `.woff2`), with no browser. A spec draws these characters in the browser and
 * knows that the font drew each of them, not a fallback font of the machine.
 */

/** The code points the `cmap` table at `at` in `b` maps to a glyph other than .notdef: its Unicode subtables of format 4 and 12. */
function cmapCodePoints(b: Buffer, at: number): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < b.readUInt16BE(at + 2); i++) {
    const record = at + 4 + i * 8;
    const platform = b.readUInt16BE(record);
    const encoding = b.readUInt16BE(record + 2);
    const offset = at + b.readUInt32BE(record + 4);
    const format = b.readUInt16BE(offset);
    const unicode = platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10));
    if (!unicode) continue;
    if (format === 12) {
      for (let g = 0; g < b.readUInt32BE(offset + 12); g++) {
        const group = offset + 16 + g * 12;
        const start = b.readUInt32BE(group);
        const end = b.readUInt32BE(group + 4);
        const glyph = b.readUInt32BE(group + 8);
        for (let cp = start; cp <= end; cp++) if (glyph + cp - start !== 0) out.add(cp);
      }
    } else if (format === 4) {
      const segments = b.readUInt16BE(offset + 6) / 2;
      const ends = offset + 14;
      const starts = ends + segments * 2 + 2;
      const deltas = starts + segments * 2;
      const ranges = deltas + segments * 2;
      for (let s = 0; s < segments; s++) {
        const start = b.readUInt16BE(starts + s * 2);
        const end = b.readUInt16BE(ends + s * 2);
        const delta = b.readInt16BE(deltas + s * 2);
        const range = b.readUInt16BE(ranges + s * 2);
        for (let cp = start; cp <= end && cp !== 0xffff; cp++) {
          let glyph: number;
          if (range === 0) glyph = (cp + delta) & 0xffff;
          else {
            const g = b.readUInt16BE(ranges + s * 2 + range + (cp - start) * 2);
            glyph = g === 0 ? 0 : (g + delta) & 0xffff;
          }
          if (glyph !== 0) out.add(cp);
        }
      }
    }
  }
  return out;
}

/** A number of the WOFF2 table directory (UIntBase128), read at `at.i`, which it moves past. */
function base128(b: Buffer, at: { i: number }): number {
  let value = 0;
  for (let n = 0; n < 5; n++) {
    const byte = b[at.i++];
    value = value * 128 + (byte & 0x7f);
    if (!(byte & 0x80)) return value;
  }
  throw new Error("a WOFF2 table length runs past five bytes");
}

/**
 * The code points a font file has a glyph for: a TrueType file's `cmap`, or a WOFF2 file's, from its
 * Brotli stream (the `cmap` table is never transformed: the tables lie in the stream in the order of
 * the directory, each its transformed length or its own).
 */
export function fontCodePoints(file: string | URL): Set<number> {
  const b = readFileSync(file);
  const signature = b.toString("latin1", 0, 4);
  if (signature === "wOF2") {
    const tables = b.readUInt16BE(12);
    const compressed = b.readUInt32BE(20);
    const at = { i: 48 };
    const lengths: { cmap: boolean; length: number }[] = [];
    for (let t = 0; t < tables; t++) {
      const flags = b[at.i++];
      const index = flags & 0x3f;
      const version = flags >> 6;
      const tag = index === 63 ? b.toString("latin1", at.i, (at.i += 4)) : index;
      const own = base128(b, at);
      // glyf (10) and loca (11) are transformed at version 0, every other table at any other version
      const transformed = index === 10 || index === 11 ? version === 0 : version !== 0;
      lengths.push({ cmap: tag === 0 || tag === "cmap", length: transformed ? base128(b, at) : own });
    }
    const data = brotliDecompressSync(b.subarray(at.i, at.i + compressed));
    let offset = 0;
    for (const { cmap, length } of lengths) {
      if (cmap) return cmapCodePoints(data, offset);
      offset += length;
    }
    throw new Error(`${file} has no cmap table`);
  }
  if (signature !== "\0\x01\0\0" && signature !== "true") throw new Error(`${file} is neither a TrueType nor a WOFF2 font`);
  for (let i = 0; i < b.readUInt16BE(4); i++) {
    const record = 12 + i * 16;
    if (b.toString("latin1", record, record + 4) === "cmap") return cmapCodePoints(b, b.readUInt32BE(record + 8));
  }
  throw new Error(`${file} has no cmap table`);
}

/**
 * The code points a stylesheet of `@font-face` rules draws from its own files: each file's code
 * points within its rule's `unicode-range` (a browser takes a character from a file only inside
 * that range). `url(...)` paths are read relative to the stylesheet.
 */
export function stylesheetCodePoints(stylesheet: URL): Set<number> {
  const css = readFileSync(stylesheet, "utf8");
  const out = new Set<number>();
  const rules = Array.from(css.matchAll(/@font-face\s*{([^}]*)}/g), (m) => m[1]);
  for (const rule of rules) {
    const src = /url\(\s*['"]?([^'")]+)['"]?\s*\)/.exec(rule)?.[1];
    if (!src) continue;
    const ranges = (/unicode-range:\s*([^;]+)/.exec(rule)?.[1] ?? "U+0-10FFFF").split(",").map((part) => {
      const [from, to = from] = part.trim().replace(/^U\+/i, "").split("-");
      return [parseInt(from, 16), parseInt(to, 16)] as const;
    });
    for (const cp of fontCodePoints(new URL(src, stylesheet))) if (ranges.some(([from, to]) => cp >= from && cp <= to)) out.add(cp);
  }
  return out;
}
