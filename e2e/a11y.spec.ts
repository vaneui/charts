import AxeBuilder from "@axe-core/playwright";
import type { Locator } from "@playwright/test";
import { chart, css, expect, test } from "./base";
import { FIXTURE_PAGES, search } from "./sections";

for (const theme of ["light", "dark"]) {
  // every card: the label sweeps on their own page (e2e/sections.ts), the other cards on the default page
  for (const fixtures of FIXTURE_PAGES) {
    test(`no axe violations in ${theme}, on ${fixtures.name}`, async ({ page, open }) => {
      await open(search(fixtures.query, theme === "dark" ? "theme=dark" : ""));
      const results = await new AxeBuilder({ page }).include(".vane-chart").include(".vane-chart-spark").include(".vane-chart-gauge").analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }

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

test("forced colours keep the series apart: a dash, a hatch or a shape per series, and keys to match", async ({ page, open }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open();
  const looks = (locator: Locator, properties: string[]) =>
    locator.evaluateAll((els, props) => els.map((el) => props.map((p) => getComputedStyle(el).getPropertyValue(p)).join(" | ")), properties);
  const distinct = (values: string[]) => [...new Set(values)];
  const keys = (id: string, list = ".vane-chart-legend") => chart(page, id).locator(`${list} .vane-chart-key`);
  const fill = ["background-image", "background-color"];

  // Lines and areas: a dash pattern each, and keys drawn as differently as the lines.
  for (const id of ["line", "area-stacked"]) {
    const lines = await looks(chart(page, id).locator(".vane-chart-line"), ["stroke-dasharray"]);
    expect(lines.length, id).toBe(2);
    expect(distinct(lines), id).toHaveLength(2);
    expect(distinct(await looks(keys(id), fill)), id).toHaveLength(2);
  }

  // Bars and the parts of a split bar: a hatch each, the same in each key.
  for (const [id, marks, list] of [
    ["bar-stacked", ".vane-chart-bar", ".vane-chart-legend"],
    ["split", ".vane-chart-split-part", ".vane-chart-split-parts"],
  ]) {
    const bars = distinct(await looks(chart(page, id).locator(marks), fill));
    const named = await looks(keys(id, list), fill);
    expect(bars.length, id).toBe(named.length);
    expect(distinct(named), id).toHaveLength(named.length);
    expect([...named].sort(), id).toEqual([...bars].sort());
  }

  // Donut segments: a hatch each from the SVG patterns, and parts whose keys differ.
  const segments = await looks(chart(page, "donut").locator(".vane-chart-segment"), ["stroke"]);
  expect(distinct(segments)).toHaveLength(segments.length);
  expect(segments.slice(1).every((s) => s.startsWith("url("))).toBe(true);
  expect(distinct(await looks(keys("donut", ".vane-chart-parts"), fill))).toHaveLength(segments.length);

  // Scatter groups: a shape each, and keys of those shapes.
  const shape = ["border-radius", "transform", "background-image", "background-color", "box-shadow"];
  const groups = await chart(page, "scatter").locator(".vane-chart-legend .vane-chart-key").count();
  expect(groups).toBeGreaterThan(1);
  expect(distinct(await looks(chart(page, "scatter").locator(".vane-chart-point"), shape))).toHaveLength(groups);
  expect(distinct(await looks(keys("scatter"), shape))).toHaveLength(groups);
});

test("reduced motion turns the transitions off", async ({ page, open }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open();
  const duration = await css(chart(page, "donut").locator(".vane-chart-segment"), "transition-duration");
  expect(duration.split(",").every((d) => parseFloat(d) === 0)).toBe(true);
});
