import { box, chart, css, expect, test } from "./base";

// The features and charts added after the first six: the time and log axes, shaded ranges, the
// legend that toggles series, the custom tooltip, entry animation, and the combo, scatter, funnel,
// heatmap, gauge and status tracker charts.

/** The centre of each element the locator matches, on one axis. */
async function centres(locator: ReturnType<typeof chart>, axis: "x" | "y") {
  const out: number[] = [];
  for (let i = 0; i < (await locator.count()); i++) {
    const b = await box(locator.nth(i));
    out.push(axis === "x" ? b.x + b.width / 2 : b.y + b.height / 2);
  }
  return out;
}

/**
 * Hovers the plot over an element that takes no pointer events of its own (a scatter point): the
 * plot finds the nearest one. hover() with a position scrolls the chart into view first.
 */
async function hoverOver(plot: ReturnType<typeof chart>, target: ReturnType<typeof chart>) {
  await plot.scrollIntoViewIfNeeded();
  const p = await box(plot);
  const t = await box(target);
  await plot.hover({ position: { x: t.x + t.width / 2 - p.x, y: t.y + t.height / 2 - p.y } });
}

test.describe("axes and ranges", () => {
  test("a date x axis puts its ticks on whole weeks", async ({ page, open }) => {
    await open();
    const c = chart(page, "time");
    await expect(c.locator(".vane-chart-xlabel")).toHaveText(["Mar 2", "Mar 9", "Mar 16", "Mar 23"]);
    // The ticks sit 7 days apart on a 27-day axis (the first label is held at the start edge).
    const x = await centres(c.locator(".vane-chart-xlabel"), "x");
    const plot = await box(c.locator(".vane-chart-plot"));
    expect(x[2] - x[1]).toBeCloseTo((plot.width * 7) / 27, 0);
    expect(x[3] - x[2]).toBeCloseTo(x[2] - x[1], 0);
  });

  test("hovering a date chart names the day", async ({ page, open }) => {
    await open();
    const c = chart(page, "time");
    const plot = c.locator(".vane-chart-plot");
    await plot.hover({ position: { x: 2, y: 20 } });
    await expect(c.locator(".vane-chart-tooltip")).toContainText("Mar 2");
  });

  test("shaded ranges cover their span and carry a label", async ({ page, open }) => {
    await open();
    const c = chart(page, "time");
    const ranges = c.locator(".vane-chart-range");
    await expect(ranges).toHaveCount(2);
    await expect(c.locator(".vane-chart-range-label")).toHaveText("Weekend");
    const plot = await box(c.locator(".vane-chart-plot"));
    // Saturday to Sunday: one day of the 27.
    expect((await box(ranges.nth(0))).width).toBeCloseTo(plot.width / 27, 0);
    // 500 to 600 on a 200 to 700 axis: a fifth of the height.
    expect((await box(ranges.nth(1))).height).toBeCloseTo(plot.height / 5, 0);
  });

  test("a range label stays inside its band, however narrow, and shows its whole text", async ({ page, open }) => {
    await open();
    for (const id of ["ranges-narrow", "time"]) {
      const labels = chart(page, id).locator(".vane-chart-range-label");
      for (let i = 0; i < (await labels.count()); i++) {
        const label = labels.nth(i);
        const text = await label.textContent();
        const band = await box(label.locator(".."));
        const b = await box(label);
        expect(b.x, `${id} ${text}`).toBeGreaterThanOrEqual(band.x - 0.5);
        expect(b.x + b.width, `${id} ${text}`).toBeLessThanOrEqual(band.x + band.width + 0.5);
        expect(b.y + b.height, `${id} ${text}`).toBeLessThanOrEqual(band.y + band.height + 0.5);
        // Nothing cut off: the text fits the label's box.
        const cut = await label.evaluate((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
        expect(cut, `${id} ${text}`).toBe(false);
      }
    }
  });

  test("a log scale spaces powers of ten evenly", async ({ page, open }) => {
    await open();
    const ticks = chart(page, "log").locator(".vane-chart-tick");
    await expect(ticks).toHaveText(["100K", "10K", "1K", "100", "10", "1"]);
    const y = await centres(ticks, "y");
    for (let i = 2; i < y.length; i++) expect(y[i] - y[i - 1]).toBeCloseTo(y[1] - y[0], 0);
  });
});

test.describe("legend and tooltip", () => {
  test("a toggling legend hides and shows a series", async ({ page, open }) => {
    await open();
    const c = chart(page, "toggle");
    const last = c.getByRole("button", { name: "Last year" });
    await expect(last).toHaveAttribute("aria-pressed", "true");
    await expect(c.locator(".vane-chart-line")).toHaveCount(2);
    await last.click();
    await expect(last).toHaveAttribute("aria-pressed", "false");
    await expect(c.locator(".vane-chart-line")).toHaveCount(1);
    // The series that stays keeps its colour.
    expect(await css(c.locator(".vane-chart-line"), "stroke")).toBe("rgb(21, 93, 252)");
    await last.focus();
    await page.keyboard.press("Space");
    await expect(last).toHaveAttribute("aria-pressed", "true");
    await expect(c.locator(".vane-chart-line")).toHaveCount(2);
    // A legend button is at least 24px tall.
    expect((await box(last)).height).toBeGreaterThanOrEqual(24);
  });

  test("a custom tooltip replaces the rows", async ({ page, open }) => {
    await open();
    const c = chart(page, "custom-tooltip");
    await c.locator(".vane-chart-bar").nth(3).hover();
    const tip = c.locator(".vane-chart-tooltip");
    await expect(tip.getByTestId("custom-content")).toHaveText("Thu: 210 visits");
    await expect(tip.locator(".vane-chart-key")).toHaveCount(0);
  });
});

test.describe("entry animation", () => {
  test("bars grow from the baseline when animate is set", async ({ page, open }) => {
    await open();
    const bars = chart(page, "custom-tooltip").locator(".vane-chart-bar");
    await expect(bars.first()).toHaveAttribute("data-grow", "up");
    expect(await css(bars, "animation-name")).toBe("vane-chart-grow-y");
    // A chart without the prop does not move.
    expect(await css(chart(page, "bar").locator(".vane-chart-bar"), "animation-name")).toBe("none");
  });

  test("reduced motion turns the animation off", async ({ page, open }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open();
    expect(await css(chart(page, "custom-tooltip").locator(".vane-chart-bar"), "animation-name")).toBe("none");
  });
});

test.describe("combo and scatter", () => {
  test("a combo chart draws bars and a dashed line on one axis", async ({ page, open }) => {
    await open();
    const c = chart(page, "combo");
    await expect(c.locator(".vane-chart-bar")).toHaveCount(6);
    await expect(c.locator(".vane-chart-line")).toHaveCount(1);
    expect(await css(c.locator(".vane-chart-line"), "stroke-dasharray")).not.toBe("none");
    await c.locator(".vane-chart-bar").nth(3).hover();
    const tip = c.locator(".vane-chart-tooltip");
    await expect(tip).toContainText("Apr");
    await expect(tip).toContainText("This year");
    await expect(tip).toContainText("Last year");
  });

  test("scatter axes start at zero for positive values", async ({ page, open }) => {
    await open();
    const c = chart(page, "scatter");
    await expect(c.locator(".vane-chart-point")).toHaveCount(8);
    await expect(c.locator(".vane-chart-xlabel").first()).toHaveText("$0");
    await expect(c.locator(".vane-chart-tick").last()).toHaveText("0");
    await expect(c.locator(".vane-chart-legend-item")).toHaveText(["Europe", "Americas", "Asia"]);
  });

  test("hovering a point names it", async ({ page, open }) => {
    await open();
    const c = chart(page, "scatter");
    // Lima has the lowest income: the point furthest to the start.
    const points = c.locator(".vane-chart-point");
    const x = await centres(points, "x");
    await hoverOver(c.locator(".vane-chart-plot"), points.nth(x.indexOf(Math.min(...x))));
    const tip = c.locator(".vane-chart-tooltip");
    await expect(tip).toContainText("Lima");
    await expect(tip).toContainText("450");
    await expect(c.locator(".vane-chart-point[data-active]")).toHaveCount(1);
  });

  test("bubble size follows the size key by area", async ({ page, open }) => {
    await open();
    const points = chart(page, "bubble").locator(".vane-chart-point");
    // Larger bubbles are drawn first, so the smaller ones stay on top.
    const boxes = [];
    for (let i = 0; i < 8; i++) boxes.push(await box(points.nth(i)));
    for (let i = 1; i < 8; i++) expect(boxes[i].width).toBeLessThanOrEqual(boxes[i - 1].width);
    // Lima (10M people) and Lisbon (0.55M) are the two lowest incomes, the first two from the left.
    const [lima, lisbon] = [...boxes].sort((a, b) => a.x + a.width / 2 - (b.x + b.width / 2));
    expect(lima.width).toBeGreaterThan(lisbon.width * 2);
  });
});

test.describe("funnel", () => {
  test("steps show their share of the first step", async ({ page, open }) => {
    await open();
    const c = chart(page, "funnel");
    await expect(c.locator(".vane-chart-funnel-share")).toHaveText(["100%", "25%", "14.9%", "3.4%"]);
    const bars = c.locator(".vane-chart-bar:not(.vane-chart-funnel-ghost)");
    await expect(bars).toHaveCount(4);
    const a = await box(bars.nth(0));
    const b = await box(bars.nth(1));
    expect(b.height / a.height).toBeCloseTo(3100 / 12400, 1);
    // The previous step stays as a faint bar behind each later one.
    await expect(c.locator(".vane-chart-funnel-ghost")).toHaveCount(3);
  });

  test("step names stay inside the chart and under their bars", async ({ page, open }) => {
    await open();
    const c = chart(page, "funnel");
    const frame = await box(c);
    const names = c.locator(".vane-chart-funnel-steps > *");
    await expect(names).toHaveText(["Visited", "Signed up", "Activated", "Paid"]);
    const bars = await centres(c.locator(".vane-chart-bar:not(.vane-chart-funnel-ghost)"), "x");
    const labels = await centres(names, "x");
    for (let i = 0; i < 4; i++) expect(labels[i]).toBeCloseTo(bars[i], 0);
    const last = await box(names.last());
    expect(last.y + last.height).toBeLessThanOrEqual(frame.y + frame.height);
  });

  test("hovering a step shows the conversion from the step before", async ({ page, open }) => {
    await open();
    const c = chart(page, "funnel");
    await c.locator(".vane-chart-bar:not(.vane-chart-funnel-ghost)").nth(2).hover();
    const tip = c.locator(".vane-chart-tooltip");
    await expect(tip).toContainText("Activated");
    await expect(tip).toContainText("1,850");
    await expect(tip).toContainText("From the step before");
    await expect(tip).toContainText("59.7%");
  });
});

test.describe("heatmap", () => {
  test("a cell per value, darker for more", async ({ page, open }) => {
    await open();
    const c = chart(page, "heatmap");
    await expect(c.locator(".vane-chart-cell")).toHaveCount(84);
    await expect(c.locator(".vane-chart-xlabel")).toHaveCount(12);
    await expect(c.locator(".vane-chart-tick")).toHaveText(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    // Rows run top to bottom in data order.
    const y = await centres(c.locator(".vane-chart-tick"), "y");
    for (let i = 1; i < y.length; i++) expect(y[i]).toBeGreaterThan(y[i - 1]);
  });

  test("hover and arrow keys move between cells", async ({ page, open }) => {
    await open();
    const c = chart(page, "heatmap");
    await c.locator(".vane-chart-cell").nth(3).hover();
    const tip = c.locator(".vane-chart-tooltip");
    await expect(tip).toContainText("Mon");
    await expect(tip).toContainText("6:00");
    await expect(c.locator(".vane-chart-cell[data-active]")).toHaveCount(1);
    await page.mouse.move(0, 0);
    await expect(tip).toHaveCount(0);
    // Keyboard focus starts where the pointer left off.
    await c.locator(".vane-chart-plot").focus();
    await expect(tip).toContainText("6:00");
    await page.keyboard.press("ArrowDown");
    await expect(tip).toContainText("Tue");
    await page.keyboard.press("ArrowRight");
    await expect(tip).toContainText("8:00");
    await expect(c.locator("[aria-live]")).toHaveText(/Tue/);
  });

  test("a cell click gives its row and column", async ({ page, open }) => {
    await open();
    const c = chart(page, "click-heatmap");
    await c.locator(".vane-chart-cell").nth(13).click();
    await expect(page.getByTestId("picked")).toHaveText("1 Tue 2");
  });
});

test.describe("gauge and status tracker", () => {
  test("a gauge is a meter with its value", async ({ page, open }) => {
    await open();
    const g = chart(page, "gauge");
    await expect(g).toHaveAttribute("role", "meter");
    await expect(g).toHaveAccessibleName("Storage used");
    await expect(g).toHaveAttribute("aria-valuenow", "72");
    await expect(g).toHaveAttribute("aria-valuetext", "72%");
    await expect(g.locator(".vane-chart-gauge-center")).toHaveText("72%");
    await expect(g.locator(".vane-chart-gauge-labels")).toHaveText("0%100%");
    expect(await css(g.locator(".vane-chart-gauge-value"), "stroke-dasharray")).toMatch(/^72(px)?,? 100(px)?$/);
    expect(await css(g.locator(".vane-chart-gauge-value"), "stroke")).toBe("rgb(21, 93, 252)");
  });

  test("a status tracker colours each period by its status", async ({ page, open }) => {
    await open();
    const c = chart(page, "tracker");
    const blocks = c.locator(".vane-chart-block");
    await expect(blocks).toHaveCount(30);
    const ok = await css(blocks.nth(0), "background-color");
    const down = await css(blocks.nth(11), "background-color");
    const slow = await css(blocks.nth(20), "background-color");
    expect(new Set([ok, down, slow]).size).toBe(3);
    await expect(c.locator(".vane-chart-tracker-labels")).toHaveText("Nov 1Nov 30");
    await expect(c.locator(".vane-chart-plot")).toHaveAccessibleName("API uptime, last 30 days");
  });

  test("hovering a period shows its note", async ({ page, open }) => {
    await open();
    const c = chart(page, "tracker");
    await c.locator(".vane-chart-block").nth(11).hover();
    const tip = c.locator(".vane-chart-tooltip");
    await expect(tip).toContainText("Nov 12");
    await expect(tip).toContainText("Outage, 14 minutes");
    await c.locator(".vane-chart-block").nth(20).hover();
    await expect(tip).toContainText("Degraded");
  });

  test("a period click gives its index and label", async ({ page, open }) => {
    await open();
    await chart(page, "click-tracker").locator(".vane-chart-block").nth(2).click();
    await expect(page.getByTestId("picked")).toHaveText("2 Nov 3");
  });
});
