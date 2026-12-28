import { expect, test } from "./base";
import { categoryCharts, findCutLabels, findOffPromise, findTooFewLabels } from "./labels";
import { search, sections } from "./sections";

// The labels under a plot thin out only where they would not fit: a plot shows as many evenly
// spaced names as it has room for, not the fewer a narrower plot of its width tier has room for.
// The `label-fit` fixtures hold names that fit a 600px card whole, each of them: full weekday
// names, years in tabular digits on bars and on a heatmap, month names in lower case and in
// capitals on lines, weekdays in capitals, in Japanese and abbreviated. On a 600px card 0.4.1 drew
// every weekday and every year; a plan made for the narrowest plot of the tier (480px) and a width
// per letter padded beyond the font showed every other one. Each card width here is checked in
// each font the labels' room is promised for (see e2e/whole-labels.spec.ts): the labels fitted on
// the server, from their letters alone, must leave room for the widest of them, so a denser step
// that fits even with every name 5% wider than in that font is one the chart should show. The
// names are measured whole in the browser, in the labels' own size and digits.

const CARDS = [280, 600, 800, 1100];
const FONTS = [
  { name: "Inter", param: "", family: "Inter Variable" },
  { name: "DejaVu Sans", param: "dejavu", family: "Fixture DejaVu Sans" },
  { name: "Liberation Sans", param: "liberation", family: "Fixture Liberation Sans" },
];
const FAMILIES = FONTS.map((f) => f.family);
const IDS = ["fit-days", "fit-years", "fit-years-heatmap", "fit-months", "fit-months-caps", "fit-caps", "fit-japanese", "fit-short"];
/** How much wider than in the widest font each name may be taken, for the room a server-side estimate needs. */
const SPARE = 1.05;
/** The space the stylesheet keeps between two labels, in px. */
const GAP = 4;

for (const font of FONTS) {
  test.describe(`labels in ${font.name}`, () => {
    for (const card of CARDS) {
      test(`on ${card}px cards, the axis shows as many whole labels as fit`, async ({ page, open }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width: Math.max(1280, card + 200), height: 900 });
        // the page of the label-fit card alone (e2e/sections.ts)
        await open(search(sections("label-fit"), `cards=${card}px`, font.param ? `font=${font.param}` : ""));
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate((families) => Promise.all(families.map((family) => document.fonts.load(`12px "${family}"`))), FAMILIES);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        for (const family of FAMILIES) expect(await page.evaluate((family) => document.fonts.check(`12px "${family}"`), family), `${family} is loaded`).toBe(true);

        const charts = await page.evaluate(categoryCharts, '[data-fixture="label-fit"]');
        expect(charts.map((c) => c.id).sort()).toEqual([...IDS].sort());
        const width = `${card}px cards in ${font.name}`;
        expect.soft(await page.evaluate(findTooFewLabels, { charts, families: FAMILIES, spare: SPARE, gap: GAP, width }), "a denser step that fits is shown").toEqual([]);
        expect.soft(await page.evaluate(findCutLabels, { selector: '[data-fixture="label-fit"]', kind: "x" as const, width }), "every label shown is whole").toEqual([]);
      });
    }
  });
}

// Past 40 categories the markup cannot name each one, so the axis names every k-th category for the
// smallest k whose set names at most 40, and a plot shows the set with the most labels it holds
// among that set and its every 2k-th, 3k-th and so on (each with and without its last member). The
// `label-many` fixtures hold 41, 81, 120 and 200 days on bars and lines and 90 heatmap columns. A
// step rounded up past the smallest, with no set taken without its last label, named at most 21 of
// 41 days and 34 of 200 at any width. Checked in each font the labels' room is promised for, the
// names measured whole in every one of them.
const MANY = ["many-41", "many-81", "many-90-heatmap", "many-120", "many-200"];
for (const font of FONTS) {
  test.describe(`more than 40 labels in ${font.name}`, () => {
    for (const card of CARDS) {
      test(`on ${card}px cards, the axis shows the promised set with the most labels that fit`, async ({ page, open }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setViewportSize({ width: Math.max(1280, card + 200), height: 900 });
        // the page of the label-many card alone (e2e/sections.ts)
        await open(search(sections("label-many"), `cards=${card}px`, font.param ? `font=${font.param}` : ""));
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate((families) => Promise.all(families.map((family) => document.fonts.load(`12px "${family}"`))), FAMILIES);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        for (const family of FAMILIES) expect(await page.evaluate((family) => document.fonts.check(`12px "${family}"`), family), `${family} is loaded`).toBe(true);

        const charts = await page.evaluate(categoryCharts, '[data-fixture="label-many"]');
        expect(charts.map((c) => c.id).sort()).toEqual([...MANY].sort());
        const width = `${card}px cards in ${font.name}`;
        expect.soft(await page.evaluate(findOffPromise, { charts, families: FAMILIES, spare: SPARE, gap: GAP, width }), "the promised set with the most labels that fit is shown").toEqual([]);
        expect.soft(await page.evaluate(findCutLabels, { selector: '[data-fixture="label-many"]', kind: "x" as const, width }), "every label shown is whole").toEqual([]);
      });
    }
  });
}
