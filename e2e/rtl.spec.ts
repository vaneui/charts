import type { Locator, Page } from "@playwright/test";
import { box, chart, expect, test } from "./base";
import { LABEL_WIDTHS, activePlace, categoryCharts, findCutShortNames, findLabelProblems, findLabelsOffTheirCategory, findLoneLabelProblems, findStubs } from "./labels";
import type { CategoryChart } from "./labels";
import { FIXTURE_PAGES, search } from "./sections";
import type { FixturePage } from "./sections";
import { findSpills } from "./spills";

// Right-to-left pages. A chart's plots, tracks and scales run left to right in every direction,
// like its axes, so a period, a part or a step sits in the same place on any page; its lists (the
// legend, a bar list, a donut's parts) follow the page. Each check runs on a left-to-right page too,
// so the two directions are held to the same picture.

const centreX = (b: { x: number; width: number }) => b.x + b.width / 2;
const centreY = (b: { y: number; height: number }) => b.y + b.height / 2;

async function boxes(locator: Locator) {
  const out = [];
  for (let i = 0; i < (await locator.count()); i++) out.push(await box(locator.nth(i)));
  return out;
}

async function hoverCentre(page: Page, mark: Locator) {
  await mark.scrollIntoViewIfNeeded();
  const b = await box(mark);
  await page.mouse.move(centreX(b), centreY(b));
}

/**
 * The charts with a category axis that must be among those checked at every width, on the default
 * page and on the page of the label sweeps (e2e/sections.ts).
 */
const CATEGORY_CHARTS = (fixtures: FixturePage) =>
  fixtures.sweeps
    ? ["stress-long-bar", "stress-long-line", "stress-long-heatmap", "widths-years", "widths-caps"]
    : ["stress-bar", "stress-combo", "stress-heatmap", "stress-line", "stress-area", "stress-bar-names", "stress-line-names", "bar", "combo", "heatmap", "line", "lone-bar", "lone-bar-long", "lone-line-long"];

/** Where the chart draws its first and its last category, from the keyboard: Home and End. */
async function categoryEnds(page: Page, c: CategoryChart) {
  const root = chart(page, c.id);
  const plot = root.locator('[role="application"]');
  await plot.focus();
  const at = async (key: "Home" | "End", i: number) => {
    await page.keyboard.press(key);
    if (c.kind === "cells") await expect(root.locator(".vane-chart-cell").nth(i), `${c.id}: ${key}`).toHaveAttribute("data-active", "");
    // the live region reads the category first (a custom tooltip has no title of its own)
    else await expect(root.locator('[aria-live="polite"]'), `${c.id}: ${key}`).toHaveText(new RegExp(`^${c.names[i].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:`));
    const place = await root.evaluate(activePlace, c.kind);
    if (!place) throw new Error(`${c.id}: ${key} shows no category`);
    return place;
  };
  const first = await at("Home", 0);
  const last = await at("End", c.names.length - 1);
  await page.keyboard.press("Escape");
  await plot.blur();
  return { first, last };
}

// Each category label names the category under it: the middle of a label lies in its own
// category's slot (bars, a heatmap's columns) or nearer its own point than any other (lines,
// areas). Only the first and the last category own the ends of the plot. Long axes thin their
// labels, and a label that ended at the plot's end then sat under the bars of later days.
async function checkCategoryLabels(page: Page, fixtures: FixturePage, { viewport, card }: (typeof LABEL_WIDTHS)[number]) {
  await page.setViewportSize({ width: viewport, height: 900 });
  await page.addStyleTag({ content: `[data-fixture] { width: ${card} !important; }` });
  await page.evaluate(() => document.fonts.ready);
  const charts = await page.evaluate(categoryCharts, "[data-fixture]");
  expect(charts.map((c) => c.id)).toEqual(expect.arrayContaining(CATEGORY_CHARTS(fixtures)));
  const width = card === "auto" ? viewport : parseInt(card);
  const problems: string[] = [];
  for (const c of charts) {
    const { first, last } = await categoryEnds(page, c);
    problems.push(...(await page.evaluate(findLabelsOffTheirCategory, { chart: c, first, last, width })));
  }
  // and, as before, no label runs out of its chart, covers another or is cut to a stub, and a
  // short name is never cut to another one
  expect([
    ...problems,
    ...(await page.evaluate(findLabelProblems, "[data-fixture]")),
    ...(await page.evaluate(findStubs, "[data-fixture]")),
    ...(await page.evaluate(findCutShortNames, { ids: charts.map((c) => c.id), width })),
  ]).toEqual([]);
}

/**
 * The charts that name one thing, on the default page: one category, one date, and a time axis whose
 * span holds one round time. `point` is the point the label names, from the first: the data of
 * `lone-tick` and `lone-tick-edge` runs every 30 seconds from 12:05:30 AM, and 12:10 AM, the one
 * time their axes name, is the 10th point (at 69% of the plot, and at 90% of the xs chart's).
 */
const LONE: { id: string; kind: CategoryChart["kind"]; point: number; title: RegExp }[] = [
  { id: "lone-bar", kind: "slots", point: 0, title: /^Nov$/ },
  { id: "lone-bar-long", kind: "slots", point: 0, title: /^Enterprise annual plan/ },
  { id: "lone-line-long", kind: "points", point: 0, title: /^Enterprise annual plan/ },
  { id: "lone-date", kind: "points", point: 0, title: /^Nov 1, 2026$/ },
  { id: "lone-tick", kind: "points", point: 9, title: /12:10:00 AM$/ },
  { id: "lone-tick-edge", kind: "points", point: 9, title: /12:10:00 AM$/ },
];

/**
 * A time axis whose first time lies past the middle of the plot (`lone-first` in the fixtures):
 * 2:00 AM, the 19th point, at 75% of the plot, and 2:30 AM at its end, on the night New York's
 * clocks go back. A phone's plot and a 300px card's are too narrow for both, so the axis shows 2:00
 * AM alone, and the label holds to what a label of a chart of one thing holds to.
 */
const FIRST_ALONE: typeof LONE = [{ id: "lone-first", kind: "points", point: 18, title: /, 2:00:00 AM$/ }];
const FIRST_ALONE_WIDTHS = LABEL_WIDTHS.filter((w) => w.card === "auto" || parseInt(w.card) <= 300);

// A chart that names one thing writes one label, and the plot is all its own: the label sits over
// the chart's one bar or point (the point at its time, on a time axis whose span holds one round
// time), centred on it where it fits, inside the plot, whole while the plot holds it, and cut with
// an ellipsis and its first letters kept when it is longer. The mark is read from the keyboard
// (Home, then the right arrow), so the label is held to what the chart draws.
async function checkLoneLabels(page: Page, { name, viewport, card }: (typeof LABEL_WIDTHS)[number], charts = LONE) {
  await page.setViewportSize({ width: viewport, height: 900 });
  await page.addStyleTag({ content: `[data-fixture] { width: ${card} !important; }` });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const problems: string[] = [];
  for (const { id, kind, point, title } of charts) {
    const root = chart(page, id);
    const plot = root.locator('[role="application"]');
    await plot.focus();
    await page.keyboard.press("Home");
    for (let i = 0; i < point; i++) await page.keyboard.press("ArrowRight");
    // the point the label names: its tooltip names the same category or time
    await expect(root.locator(".vane-chart-tooltip-title"), `${id}: point ${point}`).toHaveText(title);
    const place = await root.evaluate(activePlace, kind);
    await page.keyboard.press("Escape");
    await plot.blur();
    if (!place) {
      problems.push(`${id}: the keyboard shows no mark at point ${point}`);
      continue;
    }
    problems.push(...(await root.evaluate(findLoneLabelProblems, { mark: (place.from + place.to) / 2, width: name })));
  }
  expect(problems).toEqual([]);
}

async function checkNoSpills(page: Page) {
  expect(await page.evaluate(findLabelProblems, "[data-fixture]")).toEqual([]);
  expect(await page.evaluate(findSpills, { selector: "[data-fixture]", scope: "all" as const })).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

for (const dir of ["ltr", "rtl"] as const) {
  test.describe(dir, () => {
    test.beforeEach(async ({ page, open }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(dir === "rtl" ? "?dir=rtl" : "");
      await page.evaluate(() => document.fonts.ready);
    });

    // A mark, the item it stands for, and the name its tooltip shows.
    const marks = [
      { id: "tracker", mark: ".vane-chart-block", items: [0, 5, 29], name: (i: number) => `Nov ${i + 1}` },
      { id: "split-plain", mark: ".vane-chart-split-part", items: [0, 1, 2], name: (i: number) => ["Europe", "Americas", "Asia"][i] },
      { id: "bar", mark: ".vane-chart-bar", items: [0, 3], name: (i: number) => ["Mon", "Tue", "Wed", "Thu"][i] },
      { id: "bar-horizontal", mark: ".vane-chart-bar", items: [0, 3], name: (i: number) => ["Mon", "Tue", "Wed", "Thu"][i] },
      { id: "funnel", mark: ".vane-chart-bar:not(.vane-chart-funnel-ghost)", items: [0, 3], name: (i: number) => ["Visited", "Signed up", "Activated", "Paid"][i] },
    ];

    test("the pointer picks the mark under it", async ({ page }) => {
      for (const { id, mark, items, name } of marks) {
        const c = chart(page, id);
        for (const i of items) {
          await hoverCentre(page, c.locator(mark).nth(i));
          await expect(c.locator(".vane-chart-tooltip-title"), `${id}: the mark of ${name(i)}`).toHaveText(name(i));
        }
      }
      // a heatmap cell, by its place in the grid
      const heatmap = chart(page, "heatmap");
      for (const i of [0, 5, 11, 12 * 6 + 11]) {
        await hoverCentre(page, heatmap.locator(".vane-chart-cell").nth(i));
        const active = await heatmap.locator(".vane-chart-cell").evaluateAll((cells) => cells.findIndex((c) => c.hasAttribute("data-active")));
        expect(active, `heatmap cell ${i}`).toBe(i);
      }
      await page.mouse.move(0, 0);
    });

    test("the plots run left to right and the right arrow key moves right", async ({ page }) => {
      for (const { id, mark, name } of [...marks, { id: "heatmap", mark: ".vane-chart-cell", name: () => "" }]) {
        const c = chart(page, id);
        const all = await boxes(c.locator(mark));
        const horizontal = id === "bar-horizontal";
        // item 0 first, at the left (the top for horizontal bars)
        expect(horizontal ? all[1].y > all[0].y : all[1].x > all[0].x, `${id}: the second mark follows the first`).toBe(true);
        if (id === "heatmap") continue;
        const plot = c.locator('[role="application"]');
        await plot.focus();
        await page.keyboard.press("Home");
        await expect(c.locator(".vane-chart-tooltip-title"), id).toHaveText(name(0));
        await page.keyboard.press(horizontal ? "ArrowDown" : "ArrowRight");
        await expect(c.locator(".vane-chart-tooltip-title"), id).toHaveText(name(1));
        await page.keyboard.press("Escape");
      }
      const heatmap = chart(page, "heatmap");
      await heatmap.locator('[role="application"]').focus();
      await page.keyboard.press("Home");
      await page.keyboard.press("ArrowRight");
      const active = await box(heatmap.locator(".vane-chart-cell[data-active]"));
      const first = await box(heatmap.locator(".vane-chart-cell").first());
      expect(active.x, "the right arrow moves to the cell on the right").toBeGreaterThan(first.x);
      await page.keyboard.press("Escape");
    });

    test("labels sit under their marks", async ({ page }) => {
      // category labels under bars, step names under funnel steps, hours under heatmap columns
      for (const [id, mark, labels, count] of [
        ["bar", ".vane-chart-bar", ".vane-chart-xlabel", 4],
        ["funnel", ".vane-chart-bar:not(.vane-chart-funnel-ghost)", ".vane-chart-funnel-steps > *", 4],
        ["heatmap", ".vane-chart-cell", ".vane-chart-xlabel", 12],
      ] as const) {
        const c = chart(page, id);
        const m = (await boxes(c.locator(mark))).slice(0, count);
        const l = await boxes(c.locator(labels));
        expect(l.length, id).toBe(count);
        for (let i = 0; i < count; i++) expect(Math.abs(centreX(l[i]) - centreX(m[i])), `${id}: label ${i} under its mark`).toBeLessThan(2);
      }
      // horizontal bars: each name beside its bar, at the bar's start, where the values begin
      const h = chart(page, "bar-horizontal");
      const bars = await boxes(h.locator(".vane-chart-bar"));
      const names = await boxes(h.locator(".vane-chart-tick"));
      for (let i = 0; i < bars.length; i++) {
        expect(Math.abs(centreY(names[i]) - centreY(bars[i])), `row ${i}`).toBeLessThan(2);
        expect(bars[i].x - (names[i].x + names[i].width), `row ${i}: the name ends just before its bar starts`).toBeGreaterThanOrEqual(0);
        expect(bars[i].x - (names[i].x + names[i].width), `row ${i}: the name ends just before its bar starts`).toBeLessThan(24);
      }
      // a status tracker names its first period under the first block and its last under the last
      const t = chart(page, "tracker");
      const blocks = await boxes(t.locator(".vane-chart-block"));
      const ends = await boxes(t.locator(".vane-chart-tracker-labels > *"));
      await expect(t.locator(".vane-chart-tracker-labels > *").first()).toHaveText("Nov 1");
      expect(Math.abs(ends[0].x - blocks[0].x), "Nov 1 starts under the first block").toBeLessThan(2);
      expect(Math.abs(ends[1].x + ends[1].width - (blocks[29].x + blocks[29].width)), "Nov 30 ends under the last block").toBeLessThan(2);
    });

    for (const width of LABEL_WIDTHS) {
      test(`every category label shown sits over its own category, with ${width.name}`, async ({ page }) => {
        test.setTimeout(120_000);
        await checkCategoryLabels(page, FIXTURE_PAGES[0], width);
      });
    }

    for (const width of LABEL_WIDTHS) {
      test(`a chart of one category or one date names it once, over its mark, with ${width.name}`, async ({ page }) => {
        await checkLoneLabels(page, width);
      });
    }

    for (const width of FIRST_ALONE_WIDTHS) {
      test(`a time axis whose first time is past the middle names it alone, over its point and inside the plot, with ${width.name}`, async ({ page }) => {
        await checkLoneLabels(page, width, FIRST_ALONE);
      });
    }

    test("scales put their ends where the marks put them", async ({ page }) => {
      // the gauge fills from the left: its minimum is written on the left
      const gauge = chart(page, "gauge");
      const [min, max] = await boxes(gauge.locator(".vane-chart-gauge-labels > *"));
      await expect(gauge.locator(".vane-chart-gauge-labels > *").first()).toHaveText("0%");
      expect(min.x, "the gauge's minimum is on the left").toBeLessThan(max.x);
      // the heatmap scale runs from the lightest shade on the left: the low value sits next to it
      const scale = chart(page, "heatmap").locator(".vane-chart-scale");
      const bar = await box(scale.locator(".vane-chart-scale-bar"));
      const [low, high] = await boxes(scale.locator(":scope > :not(.vane-chart-scale-bar)"));
      expect(low.x + low.width, "the low value is left of the scale").toBeLessThanOrEqual(bar.x + 0.5);
      expect(high.x, "the high value is right of the scale").toBeGreaterThanOrEqual(bar.x + bar.width - 0.5);
      // spark bars run in time order like a sparkline's line: 2, 4, 8 grow to the right
      const spark = await boxes(chart(page, "spark-bars").locator(".vane-chart-spark-bar"));
      expect(spark[0].x).toBeLessThan(spark[2].x);
      expect(spark[0].height).toBeLessThan(spark[2].height);
    });

    test("a bar list's bars grow from the side its names start on", async ({ page }) => {
      const row = chart(page, "bar-list").locator(".vane-chart-list-row").nth(1);
      const r = await box(row);
      const bar = await box(row.locator(".vane-chart-list-bar"));
      const name = await box(row.locator(".vane-chart-list-label"));
      // the /docs row: 920 of 1,840 is half the row
      expect(bar.width / r.width).toBeCloseTo(0.5, 1);
      if (dir === "ltr") {
        expect(bar.x - r.x).toBeLessThan(1);
        expect(name.x).toBeLessThan(bar.x + bar.width);
      } else {
        expect(r.x + r.width - (bar.x + bar.width)).toBeLessThan(1);
        expect(name.x + name.width).toBeGreaterThan(bar.x);
      }
    });

    test("an animated bar list grows its bars from that side", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      const list = chart(page, "bar-list");
      await list.evaluate((el) => el.setAttribute("data-animate", ""));
      const bar = list.locator(".vane-chart-list-bar").nth(1);
      // the layout width: the box is scaled down while the bar grows
      const [width, origin] = await bar.evaluate((el) => [(el as HTMLElement).offsetWidth, parseFloat(getComputedStyle(el).transformOrigin)]);
      expect(origin, "the bar grows out of its start edge").toBeCloseTo(dir === "ltr" ? 0 : width, 0);
    });

    test("the shares of a segmented bar's legend line up at the end of their rows", async ({ page }) => {
      const rows = chart(page, "split").locator(".vane-chart-split-parts > *");
      const ends = [];
      for (let i = 0; i < (await rows.count()); i++) {
        const row = await box(rows.nth(i));
        const share = rows.nth(i).locator(".vane-chart-share");
        const range = await share.evaluate((el) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          const b = r.getBoundingClientRect();
          return { x: b.x, width: b.width };
        });
        ends.push(dir === "ltr" ? row.x + row.width - (range.x + range.width) : range.x - row.x);
      }
      for (const end of ends) expect(end, "the share's text touches the row's end").toBeLessThan(1);
    });

    test("a right-to-left name reads from its first letter, on either page", async ({ page }) => {
      // "רבעון Q1": the Hebrew word comes first, so it sits right of "Q1" whatever the page's direction
      const labels = page.locator('[data-fixture="bidi"]').locator(".vane-chart-xlabel, .vane-chart-tick, .vane-chart-funnel-steps > *")
        .filter({ hasText: /רבעון/ });
      expect(await labels.count()).toBe(12);
      const order = await labels.evaluateAll((els) =>
        els.map((el) => {
          const text = el.firstChild!;
          const at = (from: number, to: number) => {
            const r = document.createRange();
            r.setStart(text, from);
            r.setEnd(text, to);
            return r.getBoundingClientRect();
          };
          const word = at(0, 5);
          const latin = at(6, 8);
          return `${el.textContent}: ${word.left >= latin.right - 0.5 ? "word right of Q" : "word left of Q"}`;
        }),
      );
      for (const line of order) expect(line).toMatch(/word right of Q$/);
    });

    test("no label runs out of its chart or covers another, and nothing spills", async ({ page }) => {
      await checkNoSpills(page);
    });
  });

  // The cards of the label sweeps, on their own page: the same checks of every card on it.
  test.describe(`${dir}, ${FIXTURE_PAGES[1].name}`, () => {
    test.beforeEach(async ({ page, open }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(search(dir === "rtl" ? "dir=rtl" : "", FIXTURE_PAGES[1].query));
      await page.evaluate(() => document.fonts.ready);
    });

    for (const width of LABEL_WIDTHS) {
      test(`every category label shown sits over its own category, with ${width.name}`, async ({ page }) => {
        test.setTimeout(120_000);
        await checkCategoryLabels(page, FIXTURE_PAGES[1], width);
      });
    }

    test("no label runs out of its chart or covers another, and nothing spills", async ({ page }) => {
      await checkNoSpills(page);
    });
  });
}
