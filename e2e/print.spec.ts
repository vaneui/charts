import { expect, test } from "./base";
import { FIXTURE_PAGES, search } from "./sections";

// A browser leaves backgrounds out of a printout unless the page asks for exact colours. Bars,
// heatmap cells, status blocks, segments, bar list bars, scatter points and legend keys are all
// drawn as backgrounds, so without it a printed chart keeps its axes and loses its data. Every card
// is checked: the label sweeps on their own page (e2e/sections.ts), the other cards on the default
// page, and the counts below are of both together.
for (const theme of ["light", "dark"]) {
  test(`every mark drawn as a background prints in colour in ${theme}`, async ({ page, open }) => {
    await page.emulateMedia({ media: "print" });
    const marks: string[] = [];
    const economy: string[] = [];
    for (const fixtures of FIXTURE_PAGES) {
      await open(search(fixtures.query, theme === "dark" ? "theme=dark" : ""));
      const found = await page.evaluate(() => {
        const marks: string[] = [];
        const economy: string[] = [];
        for (const root of Array.from(document.querySelectorAll(".vane-chart, .vane-chart-spark, .vane-chart-gauge"))) {
          for (const el of [root, ...Array.from(root.querySelectorAll("*"))]) {
            if (el.closest("table, .vane-chart-tip")) continue;
            const s = getComputedStyle(el);
            const painted = (s.backgroundColor !== "rgba(0, 0, 0, 0)" && s.backgroundColor !== "transparent") || s.backgroundImage !== "none";
            if (!painted) continue;
            const name = `${el.closest("[data-testid]")?.getAttribute("data-testid")} ${el.getAttribute("class")}`;
            marks.push(name);
            if (s.printColorAdjust !== "exact") economy.push(name);
          }
        }
        return { marks, economy };
      });
      marks.push(...found.marks);
      economy.push(...found.economy);
    }
    // the fixtures draw bars, cells, blocks, segments, bar list bars, points, spark bars and keys
    expect(marks.length).toBeGreaterThan(100);
    expect(new Set(marks.map((m) => m.split(" ")[1])).size).toBeGreaterThanOrEqual(8);
    expect([...new Set(economy)]).toEqual([]);
  });
}
