import { textEm } from "../src/cartesian";
import { expect, test } from "./base";
import { fontCodePoints, stylesheetCodePoints } from "./cmap";
import { sections } from "./sections";

// The room of a category label is worked out on the server from its letters alone (`textEm` in
// src/cartesian.tsx, from the tables of src/glyphs.ts), and the promise of e2e/whole-labels.spec.ts
// rests on it: in Inter, DejaVu Sans and Liberation Sans a name of 10 characters or fewer is shown
// whole or left out, never cut. That holds only while no character is drawn wider than the room it
// is counted at. src/tests/label-width.test.ts checks the scripts of the tables against the font
// files' advances; here every character each bundled font has a glyph for (read from its `cmap`, so
// the font itself draws it and no fallback of the machine) is drawn in the browser, in the labels'
// own text style, and its room must be at least what it takes. That covers what the tables leave
// out too: a character outside them was counted at an em, but DejaVu Sans draws the Arabic س at
// 1.22em on its own and 1.28em as the last letter of a word, Canadian syllabics, Ogham and Old
// Italic up to 1.63em, and all three fonts draw Greek Extended capitals with breathing marks wider
// than an em (Ὃ 1.10em in DejaVu Sans, Ἣ 1.08em in Inter, 1.02em in Liberation Sans). A letter of a
// script whose letters join (Arabic and the others) is taken at its widest form: on its own, first,
// in the middle and last of a word (drawn next to a zero-width joiner), since a label holds it in
// any of them.

const FONTS = [
  { name: "Inter", family: "Inter Variable", codePoints: () => stylesheetCodePoints(new URL("../node_modules/@fontsource-variable/inter/index.css", import.meta.url)) },
  { name: "DejaVu Sans", family: "Fixture DejaVu Sans", codePoints: () => fontCodePoints(new URL("./fixtures/fonts/DejaVuSans.ttf", import.meta.url)) },
  { name: "Liberation Sans", family: "Fixture Liberation Sans", codePoints: () => fontCodePoints(new URL("./fixtures/fonts/LiberationSans-Regular.ttf", import.meta.url)) },
];

/**
 * What is not compared, read from the test's own Unicode tables only to choose: what a label never
 * draws with an advance of its own (combining marks, format characters, line and paragraph
 * separators, controls), which the room gives none (src/tests/label-width.test.ts checks that), and
 * the private use code points, which name another glyph in every font, so no room can be promised
 * for them.
 */
const NOT_COMPARED = /^[\p{Mn}\p{Me}\p{Cf}\p{Zl}\p{Zp}\p{Cc}\p{Co}]$/u;
/** The letters that take another form next to a letter they join: the scripts whose letters join, and the characters they share with them (the tatweel). */
const JOINS = /^[\p{scx=Arabic}\p{scx=Syriac}\p{scx=Nko}\p{scx=Mongolian}\p{scx=Mandaic}\p{scx=Manichaean}\p{scx=Psalter_Pahlavi}\p{scx=Hanifi_Rohingya}\p{scx=Sogdian}\p{scx=Old_Uyghur}\p{scx=Adlam}\p{scx=Phags_Pa}]$/u;
/** The scripts a failure is grouped by, in the report. */
const SCRIPTS = ["Latin", "Greek", "Cyrillic", "Armenian", "Hebrew", "Arabic", "Thaana", "Nko", "Lao", "Georgian", "Canadian_Aboriginal", "Ogham", "Tifinagh", "Old_Italic", "Gothic", "Braille", "Common"];

/**
 * How wide `family` draws each character, in em, in the text style of the first category label of
 * the page, at 1000px for the precision: on its own, and with `joins` also its widest form next to
 * a zero-width joiner (before it, after it, on both sides), less the joiner's own width. Runs in
 * the page (`page.evaluate(drawnWidths, ...)`).
 */
async function drawnWidths({ family, chars, joins }: { family: string; chars: string[]; joins: boolean[] }) {
  const ZWJ = "\u200d";
  const SIZE = 1000;
  await document.fonts.load(`${SIZE}px "${family}"`, chars.join(""));
  await document.fonts.ready;
  const label = document.querySelector(".vane-chart-xlabel");
  if (!label) throw new Error("the page has no category label to take the text style from");
  const style = getComputedStyle(label);
  const FONT = ["font-weight", "font-style", "font-stretch", "font-variant-numeric", "font-variant-caps", "font-variant-ligatures", "font-variant-east-asian",
    "font-variant-position", "font-variant-alternates", "font-feature-settings", "font-variation-settings", "font-kerning", "font-optical-sizing", "letter-spacing",
    "word-spacing", "text-transform", "text-rendering"];
  const host = document.createElement("div");
  host.style.cssText = "position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: visible; visibility: hidden; pointer-events: none; white-space: pre;";
  for (const prop of FONT) host.style.setProperty(prop, style.getPropertyValue(prop));
  host.style.setProperty("font-family", `"${family}"`);
  host.style.setProperty("font-size", `${SIZE}px`);
  // in a shadow root of its own, so the page's selectors neither match nor style what is measured
  const root = host.attachShadow({ mode: "open" });
  const span = (text: string) => {
    const s = document.createElement("span");
    s.textContent = text;
    s.style.position = "absolute";
    root.append(s);
    return s;
  };
  const joiner = span(ZWJ);
  const spans = chars.map((c, i) => (joins[i] ? [span(c), span(`${ZWJ}${c}`), span(`${c}${ZWJ}`), span(`${ZWJ}${c}${ZWJ}`)] : [span(c)]));
  document.body.append(host);
  const zwj = joiner.getBoundingClientRect().width;
  const widths = spans.map((forms) => forms.map((s, f) => (s.getBoundingClientRect().width - (f === 0 ? 0 : f === 3 ? 2 : 1) * zwj) / SIZE));
  const loaded = document.fonts.check(`${SIZE}px "${family}"`, chars.join(""));
  host.remove();
  return { loaded, widths };
}

const FORMS = ["on its own", "as the last letter", "as the first letter", "in the middle"];
const hex = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;
const fixed = (em: number) => `${Math.round(em * 1000) / 1000}em`;

for (const font of FONTS) {
  test(`every character ${font.name} draws has at least the room it is drawn in`, async ({ page, open }) => {
    const codePoints = Array.from(font.codePoints())
      .sort((a, b) => a - b)
      .filter((cp) => !NOT_COMPARED.test(String.fromCodePoint(cp)));
    const chars = codePoints.map((cp) => String.fromCodePoint(cp));
    // the fonts as the fixtures load them, and a category label to take the text style from
    await open(`?${sections("label-scripts")}`);
    const { loaded, widths } = await page.evaluate(drawnWidths, { family: font.family, chars, joins: chars.map((c) => JOINS.test(c)) });
    expect(loaded, `${font.family} is loaded for every character it has`).toBe(true);

    const short = codePoints
      .map((cp, i) => {
        const drawn = Math.max(...widths[i]);
        return { cp, c: chars[i], room: textEm(chars[i]), drawn, form: FORMS[widths[i].indexOf(drawn)] };
      })
      .filter(({ room, drawn }) => room + 0.0005 < drawn)
      .sort((a, b) => b.drawn - b.room - (a.drawn - a.room));
    const scripts = new Map<string, number>();
    for (const { c } of short) {
      const script = SCRIPTS.find((s) => new RegExp(`^\\p{sc=${s}}$`, "u").test(c)) ?? "other";
      scripts.set(script, (scripts.get(script) ?? 0) + 1);
    }
    const summary = Array.from(scripts, ([script, n]) => `${script.replace(/_/g, " ")} ${n}`).join(", ");
    const worst = short.slice(0, 40).map(({ cp, c, room, drawn, form }) => `${hex(cp)} "${c}": room ${fixed(room)}, drawn ${fixed(drawn)} wide ${form}`);
    expect(
      worst,
      `${short.length} of the ${codePoints.length} characters ${font.name} draws are drawn wider than the room a label gives them (${summary}); the widest past their room first`,
    ).toEqual([]);
  });
}
