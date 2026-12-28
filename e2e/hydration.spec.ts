import { chart, expect, test } from "./base";
import { FIXTURE_PAGES, search } from "./sections";

// The page renders the fixtures to a string first and hydrates over it, as a server-rendered app
// does. React reports any markup that differs between the two as an error. Every card is
// hydrated: the label sweeps on their own page (e2e/sections.ts), the other cards on the default
// page; on each a line chart by month answers the pointer once hydrated.

for (const fixtures of FIXTURE_PAGES) {
  test(`server markup hydrates without a mismatch, on ${fixtures.name}`, async ({ page, open }) => {
    const errors: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await open(search("hydrate", fixtures.query));
    await expect(page.locator("html[data-server-markup]")).toHaveCount(1);
    // After hydration the charts respond.
    const c = chart(page, fixtures.sweeps ? "widths-line" : "line");
    const plot = c.locator(".vane-chart-plot");
    await plot.scrollIntoViewIfNeeded();
    const b = (await plot.boundingBox())!;
    await page.mouse.move(b.x + 2, b.y + b.height / 2);
    await expect(c.locator(".vane-chart-tooltip")).toContainText("Jan");
    expect(errors).toEqual([]);
  });

  test(`server markup hydrates in dark mode too, on ${fixtures.name}`, async ({ page, open }) => {
    const errors: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await open(search("hydrate", "theme=dark", fixtures.query));
    if (fixtures.sweeps) await expect(chart(page, "many-90-heatmap").locator(".vane-chart-cell")).toHaveCount(2 * 90);
    else await expect(chart(page, "donut").locator(".vane-chart-segment")).toHaveCount(3);
    expect(errors).toEqual([]);
  });
}
