/** @jest-environment node */
import { join } from "node:path";
import * as cartesian from "../cartesian";
import { loadFont } from "./fontMetrics";

// The room a category label gets is worked out on the server from its letters alone, so the
// estimate of its width must hold for every font the promise is made for: a name of 10 characters
// or fewer is shown whole or left out, never cut. The promise holds for Inter (the estimate's own
// table), DejaVu Sans (what `ui-sans-serif, system-ui`, the default font of @vaneui/ui, draws on
// many Linux machines, and the widest common UI sans) and Liberation Sans (the metrics of Arial and
// Helvetica), in the Latin, Greek and Cyrillic letters they draw. The two are bundled with the e2e
// fixtures (e2e/fixtures/fonts), where e2e/whole-labels.spec.ts checks the drawn labels; here each
// character is checked against its advance in the font files, with no kerning (which narrows a word).
// The estimate is read from `textEm(text)` in src/cartesian.tsx: how wide a label is, in em.

/** How wide a label is, in em, as the axis works it out. */
function textEm(text: string): number {
  const estimate = (cartesian as unknown as Record<string, unknown>).textEm;
  if (typeof estimate !== "function") throw new Error("src/cartesian.tsx exports no textEm(text): how wide a label is, in em, as the axis works it out");
  return (estimate as (text: string) => number)(text);
}

const FONTS = [
  { name: "DejaVu Sans", metrics: loadFont(join(__dirname, "../../e2e/fixtures/fonts/DejaVuSans.ttf")) },
  { name: "Liberation Sans", metrics: loadFont(join(__dirname, "../../e2e/fixtures/fonts/LiberationSans-Regular.ttf")) },
];

/** The blocks of the scripts the promise covers, as far as each font draws them. */
const BLOCKS: [name: string, from: number, to: number][] = [
  ["Basic Latin", 0x20, 0x7e],
  ["Latin-1 Supplement", 0xa0, 0xff],
  ["Latin Extended-A", 0x100, 0x17f],
  ["Latin Extended-B", 0x180, 0x24f],
  ["Latin Extended Additional", 0x1e00, 0x1eff],
  ["Greek and Coptic", 0x370, 0x3ff],
  ["Cyrillic", 0x400, 0x4ff],
  ["Cyrillic Supplement", 0x500, 0x52f],
  ["General Punctuation", 0x2010, 0x205e],
  ["Currency Symbols", 0x20a0, 0x20c0],
];

/**
 * What a label never draws with an advance of its own: combining marks (they sit on the letter
 * before them), format characters, line and paragraph separators, and the soft hyphen (shown only
 * where a line breaks, and a label stays on one line). Read from the test's own Unicode tables,
 * only to choose what is compared.
 */
const DRAWS_NOTHING = /^[\p{Mn}\p{Me}\p{Cf}\p{Zl}\p{Zp}]$/u;
/**
 * What the check of every character a font has leaves out: what draws nothing of its own, the
 * controls, and the private use code points, which name another glyph in every font, so no room
 * can be promised for them.
 */
const NOT_COMPARED = /^[\p{Mn}\p{Me}\p{Cf}\p{Zl}\p{Zp}\p{Cc}\p{Co}]$/u;

const hex = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;
const fixed = (em: number) => `${Math.round(em * 1000) / 1000}em`;

describe("the width of a label, worked out from its letters", () => {
  describe.each(FONTS)("in $name", ({ name, metrics }) => {
    it.each(BLOCKS)(`leaves each character of %s at least the room ${name} draws it in`, (_, from, to) => {
      const short: string[] = [];
      for (let cp = from; cp <= to; cp++) {
        const c = String.fromCodePoint(cp);
        if (!metrics.has(cp) || DRAWS_NOTHING.test(c)) continue;
        const drawn = metrics.em(cp);
        const room = textEm(c);
        if (room + 0.0005 < drawn) short.push(`${hex(cp)} "${c}": ${fixed(room)}, drawn ${fixed(drawn)} wide`);
      }
      expect(short).toEqual([]);
    });

    it("leaves every character it has a glyph for at least the room it is drawn in, outside the tables too, a joining letter at its widest form", () => {
      // A character outside the tables was counted at an em, and DejaVu Sans draws the Arabic س at
      // 1.22em on its own and 1.28em as the last letter of a word (its final form, U+FEB2), the
      // Georgian ლ at 1.06em, Canadian syllabics and Ogham up to 1.63em, and both fonts draw Greek
      // Extended capitals with breathing marks wider than an em. A letter that joins is drawn in
      // the form of its place in a word, which the font file holds as the glyph of a presentation
      // form (U+FB50 to U+FDFF and U+FE70 to U+FEFF, the forms whose compatibility decomposition is
      // the letter); e2e/letter-widths.spec.ts draws every form in a browser.
      const forms = new Map<number, number[]>();
      for (const cp of metrics.codePoints()) {
        if (!((cp >= 0xfb50 && cp <= 0xfdff) || (cp >= 0xfe70 && cp <= 0xfeff))) continue;
        const letter = Array.from(String.fromCodePoint(cp).normalize("NFKC"));
        if (letter.length !== 1) continue;
        const of = letter[0].codePointAt(0)!;
        forms.set(of, [...(forms.get(of) ?? []), cp]);
      }
      const short: { line: string; by: number }[] = [];
      let compared = 0;
      for (const cp of metrics.codePoints()) {
        const c = String.fromCodePoint(cp);
        if (NOT_COMPARED.test(c)) continue;
        compared++;
        const own = metrics.em(cp);
        const widest = Math.max(own, ...(forms.get(cp) ?? []).map((f) => metrics.em(f)));
        const room = textEm(c);
        if (room + 0.0005 < widest) {
          const form = widest > own ? ` in a form of its own (${(forms.get(cp) ?? []).filter((f) => metrics.em(f) === widest).map(hex).join(", ")})` : "";
          short.push({ line: `${hex(cp)} "${c}": ${fixed(room)}, drawn ${fixed(widest)} wide${form}`, by: widest - room });
        }
      }
      short.sort((a, b) => b.by - a.by);
      const report = short.length ? [`${short.length} of the ${compared} characters ${name} draws are drawn wider than their room, the widest past it first:`, ...short.slice(0, 40).map((s) => s.line)] : [];
      expect(report).toEqual([]);
    });

    it("leaves the names of the e2e label sets at least the room they take", () => {
      const names = [
        ...["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "WEDNESDAY", "SATURDAY"],
        ...["January", "February", "September", "November", "DECEMBER", "SEPTEMBER", "REFERRER", "Submitted", "Timed out"],
        ...["Сентябрь", "Октябрь", "ШАХТЫ", "ЖЕЛЕЗО", "ЩЕБЕНЬ", "ЖЕМЧУГ", "МРАМОР", "ΠΑΡΑΣΚΕΥΗ", "ΚΥΡΙΑΚΗ", "Ιούλ"],
        ...["2026", "1.5M", "500K", "€1,200", "50%", "Q4 2026"],
      ];
      const short: string[] = [];
      for (const label of names) {
        const drawn = Array.from(label).reduce((sum, c) => sum + metrics.em(c.codePointAt(0)!), 0);
        if (textEm(label) + 0.0005 < drawn) short.push(`"${label}": ${fixed(textEm(label))}, drawn ${fixed(drawn)} wide`);
      }
      expect(short).toEqual([]);
    });
  });

  it("gives CJK ideographs, kana, Hangul and full-width forms a full em each", () => {
    const chars = ["日", "本", "語", "ア", "あ", "ー", "、", "。", "한", "글", "ㄱ", "Ａ", "１", "\u3000", "\u{20000}", "\u{2a6d6}", "ꀀ"];
    const words = ["日曜日", "十二月", "월요일"];
    const narrow = [...chars, ...words].filter((t) => !(textEm(t) >= Array.from(t).length)).map((t) => `"${t}": ${fixed(textEm(t))}`);
    expect(narrow).toEqual([]);
  });

  it("gives arrows, symbols and emoji at least the room a symbol font draws them in", () => {
    const dejaVu = FONTS[0].metrics;
    const short: string[] = [];
    for (const c of ["→", "⇒", "↗", "⌘", "⏱", "①", "■", "★", "✓", "⤴", "⬆"]) {
      const cp = c.codePointAt(0)!;
      const least = Math.max(textEm("a"), dejaVu.has(cp) ? dejaVu.em(cp) : 0);
      if (textEm(c) + 0.0005 < least) short.push(`"${c}": ${fixed(textEm(c))}, drawn ${fixed(least)} wide`);
    }
    // an emoji font draws each at least an em wide
    for (const c of ["😀", "🚀", "🟢", "🥇", "🔥", "🀄"]) if (!(textEm(c) >= 1)) short.push(`"${c}": ${fixed(textEm(c))}, drawn an em wide or more`);
    expect(short).toEqual([]);
  });

  it("gives combining marks, joiners, selectors, the soft hyphen and direction marks no room of their own", () => {
    const pairs: [withMark: string, without: string][] = [
      ["e\u0301", "e"],
      ["a\u0308", "a"],
      ["n\u0303", "n"],
      ["Cafe\u0301", "Cafe"],
      ["А\u0483", "А"],
      ["ש\u05c1", "ש"],
      ["ก\u0e34", "ก"],
      ["क\u0902", "क"],
      ["★\ufe0f", "★"],
      ["a\u200db", "ab"],
      ["a\u200cb", "ab"],
      ["co\u00adop", "coop"],
      ["a\u200bb", "ab"],
      ["a\u2060b", "ab"],
      ["\u200eab", "ab"],
      ["\u200fab", "ab"],
      ["\u2066ab\u2069", "ab"],
      ["\u202aab\u202c", "ab"],
      ["\ufeffab", "ab"],
    ];
    const wider = pairs.filter(([withMark, without]) => textEm(withMark) !== textEm(without)).map(([withMark, without]) => `${JSON.stringify(withMark)}: ${fixed(textEm(withMark))}, ${JSON.stringify(without)}: ${fixed(textEm(without))}`);
    expect(wider).toEqual([]);
  });

  it("gives the vowel signs that stand beside their letter room of their own", () => {
    // spacing marks: Devanagari, Bengali, Gujarati and Tamil vowel signs drawn beside the letter
    const pairs: [withSign: string, letter: string][] = [
      ["का", "क"],
      ["कि", "क"],
      ["की", "क"],
      ["को", "क"],
      ["কা", "ক"],
      ["કા", "ક"],
      ["கா", "க"],
    ];
    const none = pairs.filter(([withSign, letter]) => !(textEm(withSign) > textEm(letter))).map(([withSign, letter]) => `"${withSign}": ${fixed(textEm(withSign))}, "${letter}": ${fixed(textEm(letter))}`);
    expect(none).toEqual([]);
  });

  it("gives a letter with an accent the room of its letter", () => {
    const pairs: [accented: string, letter: string][] = [
      ["é", "e"], ["è", "e"], ["ê", "e"], ["ë", "e"], ["à", "a"], ["å", "a"], ["ç", "c"], ["ñ", "n"], ["ö", "o"], ["ü", "u"], ["ÿ", "y"],
      ["Å", "A"], ["É", "E"], ["Ç", "C"], ["Ö", "O"], ["Ñ", "N"], ["ő", "o"], ["ř", "r"], ["š", "s"], ["ž", "z"], ["Ž", "Z"], ["ă", "a"], ["ș", "s"], ["ț", "t"],
      ["ạ", "a"], ["ễ", "e"], ["ά", "α"], ["έ", "ε"], ["ώ", "ω"], ["ΐ", "ι"], ["й", "и"], ["Й", "И"], ["ё", "е"], ["Ё", "Е"],
    ];
    // at least its letter's room, and not much more: an accent sits above or below the letter
    const off = pairs
      .filter(([accented, letter]) => !(textEm(accented) >= textEm(letter) && textEm(accented) < textEm(letter) + 0.1))
      .map(([accented, letter]) => `"${accented}": ${fixed(textEm(accented))}, "${letter}": ${fixed(textEm(letter))}`);
    expect(off).toEqual([]);
  });
});
