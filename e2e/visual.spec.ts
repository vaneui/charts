import { expect, test } from "./base";

// One screenshot per fixture card, in light and dark. The fixtures use a bundled font, so the
// pictures match on every Linux machine; small anti-aliasing differences are allowed.
const IDS = ["line", "line-lg", "area-stacked", "bar", "bar-grouped", "bar-stacked", "bar-stacked-up", "bar-horizontal", "narrow", "donut", "donut-plain", "split", "split-inline", "spark", "bar-list",
  "time", "log", "toggle", "combo", "scatter", "bubble", "funnel", "heatmap", "gauge", "tracker", "custom-tooltip"];

for (const theme of ["light", "dark"]) {
  test(`charts look the same in ${theme}`, async ({ page, open }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(theme === "dark" ? "?theme=dark" : "");
    await page.evaluate(() => document.fonts.ready);
    for (const id of IDS) {
      await expect.soft(page.locator(`[data-fixture="${id}"]`)).toHaveScreenshot(`${id}-${theme}.png`);
    }
  });
}

test("the tooltip looks the same", async ({ page, open }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open();
  await page.evaluate(() => document.fonts.ready);
  const card = page.locator('[data-fixture="line"]');
  const plot = card.locator(".vane-chart-plot");
  const b = (await plot.boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.4, b.y + b.height / 2);
  await expect(card.locator(".vane-chart-tooltip")).toBeVisible();
  await expect(card).toHaveScreenshot("tooltip-light.png");
});
