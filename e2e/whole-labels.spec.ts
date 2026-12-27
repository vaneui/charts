import { chart, expect, test } from "./base";
import { LABEL_WIDTHS, findCutLabels } from "./labels";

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

for (const theme of ["light", "dark"] as const) {
  for (const dir of ["ltr", "rtl"] as const) {
    test.describe(`${theme}, ${dir}`, () => {
      for (const { name, viewport, card } of WIDTHS) {
        test(`with ${name}, no label is cut that fits`, async ({ page, open }) => {
          await page.emulateMedia({ reducedMotion: "reduce" });
          await page.setViewportSize({ width: viewport, height: 900 });
          const query = [theme === "dark" ? "theme=dark" : "", dir === "rtl" ? "dir=rtl" : "", card ? `cards=${card}` : ""].filter(Boolean).join("&");
          await open(query ? `?${query}` : "");
          await page.evaluate(() => document.fonts.ready);
          await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
          // the label sets this spec is about are on the page
          await expect(chart(page, "widths-horizontal").locator(".vane-chart-tick")).toHaveText(["Jill", "Max", "Will", "Mo"]);
          await expect(chart(page, "widths-line").locator(".vane-chart-tick")).toHaveText(["1.5M", "1M", "500K", "0"]);
          const cut = (kind: "y" | "x" | "list") => page.evaluate(findCutLabels, { selector: "[data-fixture]", kind, width: name });
          expect.soft(await cut("y"), "every label beside the plot that fits the column of labels is whole").toEqual([]);
          expect.soft(await cut("x"), "every name of 10 characters or fewer under the plot is whole or left out").toEqual([]);
          expect.soft(await cut("list"), "every bar list name that fits its row beside the value is whole").toEqual([]);
        });
      }
    });
  }
}
