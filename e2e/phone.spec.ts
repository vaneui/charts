import { expect, test } from "./base";
import { findLabelProblems } from "./labels";
import { findSpills } from "./spills";

// The phone pass: every fixture chart at the width of a phone's card. The fixtures sit in cards of
// a fixed width for the screenshots; here each card takes the screen's width instead, so every
// chart is drawn as narrow as a phone draws it.
for (const width of [320, 375]) {
  test.describe(`at ${width}px`, () => {
    test.beforeEach(async ({ page, open }) => {
      await page.setViewportSize({ width, height: 800 });
      await open();
      await page.addStyleTag({ content: "[data-fixture] { width: auto !important; }" });
      await page.evaluate(() => document.fonts.ready);
    });

    test("nothing is wider than its box and the page does not scroll sideways", async ({ page }) => {
      expect(await page.evaluate(findSpills, { selector: "[data-fixture]", scope: "all" as const })).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });

    test("every label stays inside its chart and clear of the others", async ({ page }) => {
      expect(await page.evaluate(findLabelProblems, "[data-fixture]")).toEqual([]);
    });
  });
}
