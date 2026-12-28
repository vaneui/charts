import { readFileSync } from "node:fs";

/** A font's horizontal metrics: whether it has a glyph for a code point, and that glyph's advance in em. */
export interface FontMetrics {
  has(codePoint: number): boolean;
  em(codePoint: number): number;
}

/**
 * Reads the advance widths of a TrueType font (`.ttf`) from its `cmap` (Windows Unicode subtables,
 * format 12 or 4), `hmtx`, `hhea` and `head` tables, with no shaping and no kerning: the width of
 * each character drawn on its own, which is what a label's width adds up to before kerning (which
 * narrows it).
 */
export function loadFont(file: string): FontMetrics {
  const b = readFileSync(file);
  const tables: Record<string, number> = {};
  const count = b.readUInt16BE(4);
  for (let i = 0; i < count; i++) {
    const record = 12 + i * 16;
    tables[b.toString("latin1", record, record + 4)] = b.readUInt32BE(record + 8);
  }
  for (const name of ["cmap", "head", "hhea", "hmtx"]) if (tables[name] === undefined) throw new Error(`${file} has no ${name} table`);
  const unitsPerEm = b.readUInt16BE(tables.head + 18);
  const metrics = b.readUInt16BE(tables.hhea + 34);
  const advance = (glyph: number) => b.readUInt16BE(tables.hmtx + 4 * Math.min(glyph, metrics - 1));

  let format4 = -1;
  let format12 = -1;
  const subtables = b.readUInt16BE(tables.cmap + 2);
  for (let i = 0; i < subtables; i++) {
    const record = tables.cmap + 4 + i * 8;
    const platform = b.readUInt16BE(record);
    const encoding = b.readUInt16BE(record + 2);
    const offset = tables.cmap + b.readUInt32BE(record + 4);
    const format = b.readUInt16BE(offset);
    if (platform === 3 && encoding === 10 && format === 12) format12 = offset;
    if (platform === 3 && encoding === 1 && format === 4) format4 = offset;
  }
  if (format12 < 0 && format4 < 0) throw new Error(`${file} has no Unicode cmap subtable of format 4 or 12`);

  const glyphOf = (cp: number): number => {
    if (format12 >= 0) {
      const groups = b.readUInt32BE(format12 + 12);
      for (let i = 0; i < groups; i++) {
        const group = format12 + 16 + i * 12;
        const start = b.readUInt32BE(group);
        const end = b.readUInt32BE(group + 4);
        if (cp >= start && cp <= end) return b.readUInt32BE(group + 8) + cp - start;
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
  return { has: (cp) => glyphOf(cp) !== 0, em: (cp) => advance(glyphOf(cp)) / unitsPerEm };
}
