import { expect, test } from "./base";
import { findLabelProblems, findStubs } from "./labels";
import { FIXTURE_PAGES, search } from "./sections";
import { findSpills } from "./spills";

// The phone pass: every fixture chart at the width of a phone's card. The fixtures sit in cards of
// a fixed width for the screenshots; here each card takes the screen's width instead, so every
// chart is drawn as narrow as a phone draws it. Every card is checked: the label sweeps on their own
// page (e2e/sections.ts), the other cards on the default page.
for (const fixtures of FIXTURE_PAGES) {
  test.describe(fixtures.name, () => {
    for (const width of [320, 375]) {
      test.describe(`at ${width}px`, () => {
        test.beforeEach(async ({ page, open }) => {
          await page.setViewportSize({ width, height: 800 });
          await open(search(fixtures.query));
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

        test("the plot keeps at least half of the chart beside long names", async ({ page }) => {
          const narrow = await page.evaluate(() =>
            Array.from(document.querySelectorAll(".vane-chart-body[data-y]")).flatMap((body) => {
              const plot = body.querySelector(".vane-chart-plot")!.getBoundingClientRect();
              const share = plot.width / body.getBoundingClientRect().width;
              return share < 0.5 ? [`${body.closest("[data-testid]")?.getAttribute("data-testid")}: ${Math.round(share * 100)}%`] : [];
            }),
          );
          expect(narrow).toEqual([]);
        });

        test("a label cut short keeps its first letters", async ({ page }) => {
          expect(await page.evaluate(findStubs, "[data-fixture]")).toEqual([]);
        });
      });
    }

    // The cards at their own widths (600px, and narrower ones): what a dashboard on a desktop shows.
    test.describe("at the cards' widths", () => {
      test.beforeEach(async ({ page, open }) => {
        await open(search(fixtures.query));
        await page.evaluate(() => document.fonts.ready);
      });

      test("every label stays inside its chart and clear of the others", async ({ page }) => {
        expect(await page.evaluate(findLabelProblems, "[data-fixture]")).toEqual([]);
      });

      test("a label cut short keeps its first letters", async ({ page }) => {
        expect(await page.evaluate(findStubs, "[data-fixture]")).toEqual([]);
      });
    });
  });
}
