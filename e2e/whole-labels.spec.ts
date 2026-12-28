import type { Page } from "@playwright/test";
import { chart, expect, test } from "./base";
import { LABEL_WIDTHS, findCutLabels } from "./labels";
import { FIXTURE_PAGES } from "./sections";

// A label ends in an ellipsis only when the chart has no room for it. Beside the plot, the column of
// value labels and row names is as wide as its widest label, up to 40% of the chart; under the plot
// a short name is shown whole or left out; a bar list's name keeps its row beside the value. Width
// is not the number of characters: "Wed" beside horizontal bars was cut to "W…" in a column sized
// for "Mon", which has as many letters and is narrower. The `label-widths` fixtures hold label sets
// whose longest is not their widest: "Jill" beside "Max", "1.5M" above "500K", years in tabular
// digits, weekdays in capitals.

// Each width is its own page load, with the cards at that width from the first paint: a forced
// layout right after a resize can still hold the container queries of the wider page (Chromium).
const WIDTHS = [{ name: "the cards' own widths", viewport: 1280, card: "" }, ...LABEL_WIDTHS];

// The labels' room is worked out on the server, from the letters alone, so it holds for each font
// the promise is made for: Inter (the fixtures' own), DejaVu Sans (what `ui-sans-serif, system-ui`,
// the default of @vaneui/ui, draws on many Linux machines, and the widest common UI sans) and
// Liberation Sans (the metrics of Arial and Helvetica). The two are bundled with the fixtures
// (`?font=`), so the check runs the same on every machine. The `label-tight` fixtures hold names
// whose room is close to their width in Inter and less than it in a font with wider capitals; the
// `label-scripts` fixtures hold Cyrillic, Greek, Arabic, Chinese, Korean and Devanagari names, which
// the machine's own fonts draw where the page's font has no glyph.
const FONTS = [
  { name: "Inter", param: "" },
  { name: "DejaVu Sans", param: "dejavu" },
  { name: "Liberation Sans", param: "liberation" },
];

// Every card is checked: the label sweeps on their own page (e2e/sections.ts), the other cards on
// the default page, at each width, theme, direction and font.

/** The fixtures page with `query`, its fonts loaded and its container queries settled. */
async function openSettled(page: Page, open: (search?: string) => Promise<void>, viewport: number, query: string[]) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: viewport, height: 900 });
  const search = query.filter(Boolean).join("&");
  await open(search ? `?${search}` : "");
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

for (const theme of ["light", "dark"] as const) {
  for (const dir of ["ltr", "rtl"] as const) {
    test.describe(`${theme}, ${dir}`, () => {
      for (const { name, viewport, card } of WIDTHS) {
        for (const fixtures of FIXTURE_PAGES) {
          test(`with ${name}, no label is cut that fits, on ${fixtures.name}`, async ({ page, open }) => {
            await openSettled(page, open, viewport, [fixtures.query, theme === "dark" ? "theme=dark" : "", dir === "rtl" ? "dir=rtl" : "", card ? `cards=${card}` : ""]);
            // the label sets this spec is about are on the page of the label sweeps
            if (fixtures.sweeps) {
              await expect(chart(page, "widths-horizontal").locator(".vane-chart-tick")).toHaveText(["Jill", "Max", "Will", "Mo"]);
              await expect(chart(page, "widths-line").locator(".vane-chart-tick")).toHaveText(["1.5M", "1M", "500K", "0"]);
            }
            const cut = (kind: "y" | "x" | "list") => page.evaluate(findCutLabels, { selector: "[data-fixture]", kind, width: name });
            expect.soft(await cut("y"), "every label beside the plot that fits the column of labels is whole").toEqual([]);
            expect.soft(await cut("x"), "every name of 10 characters or fewer under the plot is whole or left out").toEqual([]);
            expect.soft(await cut("list"), "every bar list name that fits its row beside the value is whole").toEqual([]);
          });
        }
      }
    });
  }
}

for (const font of FONTS.slice(1)) {
  for (const dir of ["ltr", "rtl"] as const) {
    test.describe(`${font.name}, ${dir}`, () => {
      for (const { name, viewport, card } of WIDTHS) {
        for (const fixtures of FIXTURE_PAGES) {
          test(`with ${name}, no label is cut that fits, on ${fixtures.name}`, async ({ page, open }) => {
            await openSettled(page, open, viewport, [fixtures.query, `font=${font.param}`, dir === "rtl" ? "dir=rtl" : "", card ? `cards=${card}` : ""]);
            // the labels are drawn in that font, and on the page of the label sweeps the fixtures with
            // tight and non-Latin names are there
            const family = await chart(page, fixtures.sweeps ? "tight-sources-bar" : "bar").locator(".vane-chart-xlabel").first().evaluate((el) => getComputedStyle(el).fontFamily);
            expect(family).toContain(font.name.replace(" Sans", ""));
            expect(await page.evaluate((family) => document.fonts.check(`12px "Fixture ${family}"`), font.name)).toBe(true);
            if (fixtures.sweeps) await expect(chart(page, "script-cyrillic-caps").locator(".vane-chart-xlabel").first()).toBeAttached();
            const cut = (kind: "y" | "x" | "list") => page.evaluate(findCutLabels, { selector: "[data-fixture]", kind, width: `${name} in ${font.name}` });
            expect.soft(await cut("y"), `every label beside the plot that fits the column of labels is whole in ${font.name}`).toEqual([]);
            expect.soft(await cut("x"), `every name of 10 characters or fewer under the plot is whole or left out in ${font.name}`).toEqual([]);
            expect.soft(await cut("list"), `every bar list name that fits its row beside the value is whole in ${font.name}`).toEqual([]);
          });
        }
      }
    });
  }
}
