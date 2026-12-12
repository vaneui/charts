import AxeBuilder from "@axe-core/playwright";
import { chart, css, expect, test } from "./base";

for (const theme of ["light", "dark"]) {
  test(`no axe violations in ${theme}`, async ({ page, open }) => {
    await open(theme === "dark" ? "?theme=dark" : "");
    const results = await new AxeBuilder({ page }).include(".vane-chart").include(".vane-chart-spark").include(".vane-chart-gauge").analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });

  test(`no axe violations with a tooltip open in ${theme}`, async ({ page, open }) => {
    await open(theme === "dark" ? "?theme=dark" : "");
    await chart(page, "line").locator(".vane-chart-plot").focus();
    await expect(chart(page, "line").locator(".vane-chart-tooltip")).toBeVisible();
    const results = await new AxeBuilder({ page }).include('[data-testid="line"]').analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
}

test("a chart is one tab stop with a name and a hint", async ({ page, open }) => {
  await open();
  const plot = chart(page, "line").locator(".vane-chart-plot");
  await expect(plot).toHaveAttribute("role", "application");
  await expect(plot).toHaveAccessibleName(/This year and Last year by month/i);
  await expect(plot).toHaveAccessibleDescription(/Arrow keys move between the points/);
  await page.keyboard.press("Tab");
  await expect(plot).toBeFocused();
  expect(await css(plot, "outline-style")).toBe("solid");
  await page.keyboard.press("Tab");
  await expect(plot).not.toBeFocused();
});

test("every chart carries a data table for screen readers", async ({ page, open }) => {
  await open();
  const c = chart(page, "bar");
  const table = c.locator("table");
  await expect(table).toHaveCount(1);
  await expect(table.locator("caption")).toHaveText(/visits by day/i);
  await expect(table.locator("tbody tr")).toHaveCount(4);
});

test("forced colours draw the marks in the text colour", async ({ page, open }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open();
  const text = await page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "CanvasText";
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  expect(await css(chart(page, "line").locator(".vane-chart-line"), "stroke")).toBe(text);
  expect(await css(chart(page, "bar").locator(".vane-chart-bar"), "background-color")).toBe(text);
});

test("reduced motion turns the transitions off", async ({ page, open }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open();
  const duration = await css(chart(page, "donut").locator(".vane-chart-segment"), "transition-duration");
  expect(duration.split(",").every((d) => parseFloat(d) === 0)).toBe(true);
});
