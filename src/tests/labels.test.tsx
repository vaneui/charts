import { render } from "@testing-library/react";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { ReactElement } from "react";
import { AreaChart, BarChart, ComboChart, Heatmap, LineChart } from "../index";
import { GEOMETRY, timeAxis } from "../core";
import { stylesheetCodePoints } from "../../e2e/cmap";
import * as scriptNames from "../../e2e/script-names";
import { loadFont } from "./fontMetrics";
import { CHARTS_CSS, compileMath, cssRules } from "./stylesheet";
import type { Axis, Tick } from "./xAxis";
import {
  MOST_NAMED,
  crowding,
  fewerWhenWider,
  firstAloneAt,
  fitsWhole,
  labelRules,
  loneAt,
  mostThatFit,
  offCategoryAt,
  offTimeAt,
  ownPlace,
  promisedSets,
  readAxis,
  readLabelRules,
  shownAt,
  unevenAt,
  widthOf,
  widthsOf,
} from "./xAxis";

// Category labels are fitted to the plot without measuring it: the server works out which labels
// a plot of each width has room for, and the stylesheet shows them from the plot's own width. These
// tests read the labels, their points and their room from the markup and lay them out as the
// stylesheet does (src/tests/xAxis.ts) at every width from a phone's narrowest plot to past the
// widest one the labels are planned for, and at both sides of each width where the labels change:
// nothing a reader sees may overlap, leave the plot, be cut to less than its name, or sit over
// another category.

const month = Array.from({ length: 30 }, (_, i) => ({ day: `Dec ${i + 1}`, orders: 40 + ((i * 17) % 23), returns: 5 + ((i * 7) % 9) }));
const many = Array.from({ length: 200 }, (_, i) => ({ point: `Day ${i + 1}`, load: 50 + (i % 7) }));
const plans = ["Enterprise annual plan", "Business monthly plan", "Professional with add-ons", "Starter for small teams", "Education and nonprofit", "Legacy grandfathered plan"].map(
  (plan, i) => ({ plan, revenue: [48100, 32400, 17800, 6100, 3900, 1200][i] }),
);
const hourly = Array.from({ length: 72 }, (_, i) => ({ time: new Date(Date.UTC(2026, 11, 1, i)), requests: 300 + ((i * 53) % 170) }));
const day24 = Array.from({ length: 24 }, (_, h) => ({ key: `${h}`, label: `${h}:00` }));
const regions = ["North America and Canada", "Europe, Middle East and Africa", "Asia Pacific and Japan"].map((region, r) => {
  const row: Record<string, string | number> = { region };
  for (const { key } of day24) row[key] = ((Number(key) * 7 + r * 13) % 40) + 5;
  return row;
});
const quarters = ["Q1", "Q2", "Q3", "Q4"].map((quarter, i) => ({ quarter, sales: [12, 18, 15, 21][i] }));

const days = month.map((r) => r.day);
const axisOf = (chart: ReactElement) => readAxis(render(chart).container);
/** The text of the labels shown on a plot `width` px wide. */
const textsAt = (axis: Axis, width: number) => shownAt(axis, width).map((p) => p.slot.text);

/**
 * The ticks of a time axis over `times`, as LineChart lays them out at `size` in `timeZone`: along
 * the span of the times, and a lone time in the middle of the plot, where the chart draws its one
 * point.
 */
function ticksOf(times: readonly number[], size: keyof typeof GEOMETRY = "md", timeZone = "UTC"): Tick[] {
  const t0 = times[0];
  const span = times[times.length - 1] - t0;
  return timeAxis(times, GEOMETRY[size].ticks + 1, "en-US", timeZone).ticks.map((t) => ({ text: t.text, at: span > 0 ? ((t.time - t0) / span) * 100 : 50 }));
}

type Kind = "slots" | "points";
/** Each chart with labels, the categories its axis names and how it draws them (none for a time axis). */
const charts: [string, ReactElement, string[] | null, Kind][] = [
  ["30 days of bars", <BarChart data={month} x="day" />, days, "slots"],
  ["30 days of lines", <LineChart data={month} x="day" />, days, "points"],
  ["30 days of bars and lines", <ComboChart data={month} x="day" bars={["orders"]} lines={["returns"]} />, days, "slots"],
  ["200 points of area", <AreaChart data={many} x="point" />, many.map((r) => r.point), "points"],
  ["long plan names as bars", <BarChart data={plans} x="plan" />, plans.map((r) => r.plan), "slots"],
  ["long plan names as lines", <LineChart data={plans} x="plan" />, plans.map((r) => r.plan), "points"],
  ["72 hours on a time axis", <LineChart data={hourly} x="time" />, null, "points"],
  ["24 hours of a heatmap", <Heatmap data={regions} y="region" columns={day24} />, day24.map((c) => c.label), "slots"],
  ["large text, 30 days of bars", <BarChart data={month} x="day" lg />, days, "slots"],
  ["four quarters", <BarChart data={quarters} x="quarter" />, quarters.map((r) => r.quarter), "slots"],
];

/**
 * Widths at which the axis shows fewer than half the labels, evenly spaced from the first, that
 * fit the plot (see `mostThatFit`), counted up to the 40 the markup holds. Each width shows one
 * set of labels; a plot that names one category where ten fit leaves the reader nothing to read
 * the chart by.
 */
function tooFew(axis: Axis, names: readonly string[], kind: Kind): string[] {
  const points = names.map((_, i) => ownPlace(kind, i, names.length).at);
  const px = axis.slots[0]?.px ?? 12;
  return widthsOf(axis).flatMap((w) => {
    const fit = Math.min(40, mostThatFit(names, points, px, w));
    const shown = textsAt(axis, w);
    return shown.length < Math.floor(fit / 2) ? [`at ${Math.round(w * 100) / 100}px ${shown.length} labels show (${shown.join(", ")}), and ${fit} fit`] : [];
  });
}

describe("category labels fit the plot at every width", () => {
  it.each([
    ["30 days of bars", <BarChart data={month} x="day" />, days],
    ["30 days of lines", <LineChart data={month} x="day" />, days],
    ["30 days of bars and lines", <ComboChart data={month} x="day" bars={["orders"]} lines={["returns"]} />, days],
    ["200 points of area", <AreaChart data={many} x="point" />, many.map((r) => r.point)],
    ["24 hours of a heatmap", <Heatmap data={regions} y="region" columns={day24} />, day24.map((c) => c.label)],
  ] as [string, ReactElement, string[]][])("%s never crowd: each label keeps its gap and its name at every width, evenly spaced from the first", (_, chart, all) => {
    const axis = axisOf(chart);
    expect(crowding(axis)).toEqual([]);
    expect(widthsOf(axis).flatMap((w) => unevenAt(axis, all, w))).toEqual([]);
  });

  describe.each(charts)("%s", (_, chart, names, kind) => {
    it("every label shown has room for its name inside the plot, clear of its neighbours", () => {
      expect(crowding(axisOf(chart))).toEqual([]);
    });

    it("a narrower plot shows no more labels than a wider one", () => {
      expect(fewerWhenWider(axisOf(chart))).toEqual([]);
    });

    if (names) {
      it("names at least half as many categories as fit, at every width", () => {
        expect(tooFew(axisOf(chart), names, kind)).toEqual([]);
      });
    }
  });

  it("a few short categories are all named on any plot, each centred under its own bar", () => {
    const axis = axisOf(<BarChart data={quarters} x="quarter" />);
    for (const w of widthsOf(axis)) {
      const shown = shownAt(axis, w);
      expect(shown.map((p) => p.slot.text)).toEqual(["Q1", "Q2", "Q3", "Q4"]);
      for (const [i, p] of shown.entries()) {
        const b = p.box(widthOf(p.slot.text, p.slot.px));
        expect((b.left + b.right) / 2).toBeCloseTo(((12.5 + 25 * i) * w) / 100, 1);
      }
    }
  });

  it("twelve short columns of a heatmap are all named on a plot 480px wide and wider", () => {
    const hours = Array.from({ length: 12 }, (_, i) => ({ key: `${i * 2}`, label: `${i * 2}:00` }));
    const axis = axisOf(<Heatmap data={regions} y="region" columns={hours} />);
    for (const w of widthsOf(axis, 480)) expect(textsAt(axis, w)).toEqual(hours.map((h) => h.label));
  });

  it("30 daily bars: a plot 1400px wide names each day, one 700px wide every other one and one 310px wide every 5th (the README's example)", () => {
    const axis = axisOf(<BarChart data={month} x="day" />);
    const every = (step: number) => days.filter((_, i) => i % step === 0);
    expect(textsAt(axis, 1400)).toEqual(days);
    expect(textsAt(axis, 700)).toEqual(every(2));
    expect(textsAt(axis, 310)).toEqual(every(5));
  });

  it("the markup names at most 40 categories, in labels the stylesheet reads", () => {
    const manyCells: Record<string, string | number>[] = [{ r: "a", ...Object.fromEntries(many.map((_, i) => [`c${i}`, i])) }];
    for (const chart of [<AreaChart data={many} x="point" />, <BarChart data={many} x="point" />, <Heatmap data={manyCells} y="r" columns={many.map((d, i) => ({ key: `c${i}`, label: d.point }))} />]) {
      const { container, unmount } = render(chart);
      const axis = readAxis(container);
      expect(axis.problems).toEqual([]);
      expect(axis.slots.length).toBeGreaterThan(1);
      expect(axis.slots.length).toBeLessThanOrEqual(40);
      unmount();
    }
  });

  it("the first day of a month of bars starts at the plot's start, and only the first and the last day reach the plot's ends", () => {
    // The ends of the axis belong to the first and the last category. A label that names another
    // day and ends at the plot's end sits under the bars of the days after it (Dec 28 under Dec 29
    // and Dec 30), at every width. Each label here is as wide as its name.
    const axis = axisOf(<BarChart data={month} x="day" />);
    const first = shownAt(axis, 600)[0];
    expect(first.slot.text).toBe("Dec 1");
    expect(first.box(widthOf("Dec 1", first.slot.px)).left).toBeLessThanOrEqual(0.5);
    const problems: string[] = [];
    for (const w of widthsOf(axis)) {
      for (const p of shownAt(axis, w)) {
        const b = p.box(widthOf(p.slot.text, p.slot.px));
        if (b.left <= 0.5 && p.slot.text !== "Dec 1") problems.push(`at ${w}px "${p.slot.text}" starts at the plot's start`);
        if (b.right >= w - 0.5 && p.slot.text !== "Dec 30") problems.push(`at ${w}px "${p.slot.text}" ends at the plot's end`);
      }
    }
    expect(problems).toEqual([]);
  });

  it.each([
    ["bars", <BarChart data={plans} x="plan" />],
    ["lines", <LineChart data={plans} x="plan" />],
  ])("a long name on %s keeps room for its first ten characters, up to its neighbours and no more", (_, chart) => {
    // "Enterprise annual plan" reads as "Enterprise…": cut shorter, a name reads as no plan at all
    const axis = axisOf(chart);
    const problems: string[] = [];
    for (const w of widthsOf(axis)) {
      const shown = shownAt(axis, w);
      for (const p of shown) {
        const ten = widthOf(p.slot.text, p.slot.px, 10);
        if (p.cap < ten - 0.03) problems.push(`at ${w}px "${p.slot.text}" may be ${p.cap}px wide, and its first ten characters take ${ten}px`);
        if (shown.length > 1 && p.cap >= w) problems.push(`at ${w}px "${p.slot.text}" may be as wide as the plot beside ${shown.length - 1} other labels`);
      }
    }
    expect(problems).toEqual([]);
    expect(crowding(axis)).toEqual([]);
  });
});

// A category label names the category under it. On a bar chart, a combo chart or a heatmap the
// category is a whole slot (its bars, its column of cells): the label's middle lies inside that
// slot. On a line or an area chart it is a point: the label's middle lies nearer its own point
// than any other, so the point under the label's middle is its own. Only the first and the last
// category own an end of the axis, and their labels may start or end there. These tests read each
// label's point and room from the markup at every width and check where its middle can fall, for
// text of any width up to the widest the label may show.

/** Every shown label, at every width, whose middle can fall outside its own category's place. */
const offCategory = (axis: Axis, names: readonly string[], kind: Kind) => [...axis.problems, ...widthsOf(axis).flatMap((w) => offCategoryAt(axis, names, kind, w))];

const dec = (n: number) => Array.from({ length: n }, (_, i) => (n <= 31 ? `Dec ${i + 1}` : `Day ${i + 1}`));
const clock = (n: number) => Array.from({ length: n }, (_, i) => `${i % 24}:${String(Math.floor(i / 24) * 5).padStart(2, "0")}`);
const longer = (n: number) => Array.from({ length: n }, (_, i) => `${longNames[i % longNames.length]} ${i + 1}`);
const longNames = ["Enterprise annual plan", "Business monthly", "Professional add-ons", "Starter teams", "Education", "Legacy plan"];

/** A chart of `names` as its categories, on the axis kind it draws. */
const kinds: [string, Kind, (names: readonly string[], size: { lg?: boolean }) => ReactElement][] = [
  ["BarChart", "slots", (names, size) => <BarChart data={names.map((c, i) => ({ c, v: 10 + ((i * 7) % 13) }))} x="c" {...size} />],
  ["ComboChart", "slots", (names, size) => <ComboChart data={names.map((c, i) => ({ c, a: 10 + ((i * 7) % 13), b: 5 + (i % 4) }))} x="c" bars={["a"]} lines={["b"]} {...size} />],
  [
    "Heatmap",
    "slots",
    (names, size) => (
      <Heatmap
        data={["Mon", "Tue"].map((d, r) => ({ d, ...Object.fromEntries(names.map((_, i) => [`k${i}`, (i * 3 + r) % 11])) }) as Record<string, string | number>)}
        y="d"
        columns={names.map((label, i) => ({ key: `k${i}`, label }))}
        {...size}
      />
    ),
  ],
  ["LineChart", "points", (names, size) => <LineChart data={names.map((c, i) => ({ c, v: 10 + ((i * 7) % 13) }))} x="c" {...size} />],
  ["AreaChart", "points", (names, size) => <AreaChart data={names.map((c, i) => ({ c, v: 10 + ((i * 7) % 13) }))} x="c" {...size} />],
];
const counts = [1, 2, 3, 5, 7, 8, 10, 12, 14, 18, 20, 24, 29, 30, 31, 36, 41, 45, 52, 60, 80, 81, 90, 119, 120, 160, 200];
const namings: [string, (n: number) => string[]][] = [
  ["days", dec],
  ["times", clock],
  ["long names", longer],
];
const sweep = kinds.flatMap(([kind, axis, make]) =>
  namings.flatMap(([naming, names]) =>
    counts.flatMap((n) =>
      ([{}, { lg: true }] as const).map((size) => [`${kind}, ${n} ${naming}${"lg" in size ? ", lg" : ""}`, axis, names(n), make(names(n), size)] as const),
    ),
  ),
);

describe("every category label shown sits over its own category", () => {
  it.each(charts.filter((c): c is [string, ReactElement, string[], Kind] => c[2] !== null))("%s", (_, chart, names, kind) => {
    expect(offCategory(axisOf(chart), names, kind)).toEqual([]);
  });

  it("28 days of bars on a date axis", () => {
    const daily = Array.from({ length: 28 }, (_, i) => ({ date: new Date(Date.UTC(2026, 2, 2 + i)), visits: 400 + ((i * 37) % 90) }));
    const label = timeAxis(daily.map((d) => d.date.getTime()), GEOMETRY.md.ticks + 1).label;
    expect(offCategory(axisOf(<BarChart data={daily} x="date" />), daily.map((d) => label(d.date.getTime())), "slots")).toEqual([]);
  });

  it.each(sweep)("%s, inside the plot, clear of each other and over their own categories at every width", (_, kind, names, chart) => {
    const axis = axisOf(chart);
    expect(crowding(axis)).toEqual([]);
    expect(fewerWhenWider(axis)).toEqual([]);
    expect(widthsOf(axis).flatMap((w) => unevenAt(axis, names, w))).toEqual([]);
    expect(offCategory(axis, names, kind)).toEqual([]);
  });

  it.each(sweep)("%s, as many labels as fit, half of them at least, at every width", (_, kind, names, chart) => {
    expect(tooFew(axisOf(chart), names, kind)).toEqual([]);
  });
});

// Past 40 categories the markup cannot name every category (it holds at most 40 labels), so every
// set of labels the axis shows comes from one densest set: every k-th category from the first, for
// the smallest k whose set names at most 40, with its last member or without it, whichever names
// more and still fits 40. A plot wide enough shows all of that set; a narrower one shows the set
// with the most labels its width holds among the densest set's sub-sets of every 2k-th, 3k-th and
// so on from the first, each with and without its last member (`promisedSets` in xAxis.ts). Before,
// the step was rounded up past the smallest one and no set without its last label was taken: a
// plot of any width named at most 21 of 41 categories, 27 of 80 or 81, 30 of 119 or 120 and 34 of
// 200. Each name is taken as wide as the widest of Inter, DejaVu Sans and Liberation Sans draw it
// (`textEm`, which src/tests/label-width.test.ts holds to those fonts); e2e/label-fit.spec.ts
// checks the same promise with the names measured in each of those fonts in a browser.

/** The widest plot the labels are planned for, in px (`MAX_PLOT` in src/cartesian.tsx): a wider one shows the labels of this width. */
const PLANNED = 2400;
/**
 * How much wider than the narrowest plot that holds a set the plot may have to be before the set
 * shows, in px. The markup writes each label's room in thousandths of a percent of the axis,
 * rounded down, and the widths of the plans in hundredths of a px, rounded up. Where a set first
 * fits, a label `w` px wide has room for `w` and the 4px gap, `(w + 4) * 100 / width` percent of
 * the axis, so the 0.001% it may lose takes a plot `width * width / (100000 * (w + 4))` px wider to
 * make up: twice that for the narrowest name, and 0.05px for the rest.
 */
const late = (width: number, narrowest: number) => (2 * width * width) / (100000 * (narrowest + 4)) + 0.05;
const ordinal = (k: number) => (k === 1 ? "every category" : `every ${k}${k % 10 === 2 && k % 100 !== 12 ? "nd" : k % 10 === 3 && k % 100 !== 13 ? "rd" : "th"}`);

/**
 * What an axis of more than 40 categories shows that the promise does not: a label in the markup
 * outside the densest set, a width at which the labels shown are none of the promised sets, and a
 * width at which a promised set with more labels than those shown fits the plot whole.
 */
function offPromise(axis: ReturnType<typeof readAxis>, names: readonly string[], kind: Kind): string[] {
  const { densest, step, sets, alsoAllowed } = promisedSets(names.length);
  const px = axis.slots[0]?.px ?? 12;
  const narrowest = Math.min(...names.map((name) => widthOf(name, px, 10)));
  const allowed = new Set([...sets, ...alsoAllowed].map((set) => set.join(",")));
  const byLength = [...sets].sort((a, b) => b.length - a.length);
  const describe = (set: readonly number[]) => (set.length > 4 ? `${set.length} labels: ${set.slice(0, 3).map((i) => names[i]).join(", ")} ... ${names[set[set.length - 1]]}` : `${set.length} labels: ${set.map((i) => names[i]).join(", ")}`);
  const problems = [...axis.problems];
  const outside = axis.slots.filter((slot) => !densest.includes(names.indexOf(slot.text)));
  if (outside.length) {
    problems.push(`the markup names ${outside.map((slot) => `"${slot.text}"`).join(", ")}, outside the densest set (${ordinal(step)} from "${names[0]}", ${densest.length} of them)`);
  }
  if (axis.slots.length > MOST_NAMED) problems.push(`the markup names ${axis.slots.length} categories, more than ${MOST_NAMED}`);
  const fewer: string[] = [];
  const other: string[] = [];
  for (const w of widthsOf(axis)) {
    const at = `at ${Math.round(w * 100) / 100}px`;
    const shown = shownAt(axis, w).map((p) => names.indexOf(p.slot.text));
    const room = Math.min(w, PLANNED);
    const best = byLength.find((set) => set.length > shown.length && fitsWhole(names, kind, px, set, room - late(room, narrowest)));
    if (best) fewer.push(`${at} ${shown.length} labels show, and the plot holds ${describe(best)}`);
    if (!allowed.has(shown.join(","))) other.push(`${at} the labels name categories ${shown.join(", ")}`);
  }
  // a few of each, and how many widths each happens at
  if (fewer.length) problems.push(`at ${fewer.length} widths fewer labels show than the plot holds:`, ...fewer.slice(0, 5), ...(fewer.length > 5 ? [fewer[fewer.length - 1]] : []));
  if (other.length) problems.push(`at ${other.length} widths the labels shown are none of the sets the axis promises:`, ...other.slice(0, 3));
  return problems;
}

const pastCounts = [41, 60, 80, 81, 90, 119, 120, 160, 200];
const pastSweep = sweep.filter(([, , names]) => names.length > MOST_NAMED && pastCounts.includes(names.length));

describe("an axis of more than 40 categories", () => {
  it.each([
    [41, "every one but the last", (i: number) => i < 40],
    [80, "every 2nd", (i: number) => i % 2 === 0],
    [81, "every 2nd but the last", (i: number) => i % 2 === 0 && i < 80],
    [119, "every 3rd", (i: number) => i % 3 === 0],
    [120, "every 3rd", (i: number) => i % 3 === 0],
    [160, "every 4th", (i: number) => i % 4 === 0],
    [200, "every 5th", (i: number) => i % 5 === 0],
  ] as const)("of %i short names, names 40 on a wide plot: %s", (n, _, named) => {
    const names = Array.from({ length: n }, (_, i) => `${i + 1}`);
    const want = names.filter((_, i) => named(i));
    expect(want).toHaveLength(40);
    for (const [kind, , make] of kinds) {
      const axis = axisOf(make(names, {}));
      for (const w of [PLANNED, 2800]) expect({ kind, width: w, shown: textsAt(axis, w) }).toEqual({ kind, width: w, shown: want });
    }
  });

  it("the sets it promises are every k-th category for the smallest k that names at most 40, and every 2k-th, 3k-th and so on of those", () => {
    // the arithmetic of the promise itself, against counts worked out by hand
    const of = (n: number) => promisedSets(n);
    expect([41, 60, 80, 81, 90, 119, 120, 160, 200].map((n) => [n, of(n).step, of(n).densest.length])).toEqual([
      [41, 1, 40],
      [60, 2, 30],
      [80, 2, 40],
      [81, 2, 40],
      [90, 3, 30],
      [119, 3, 40],
      [120, 3, 40],
      [160, 4, 40],
      [200, 5, 40],
    ]);
    expect(of(81).densest.at(-1)).toBe(78);
    expect(of(41).sets).toContainEqual(Array.from({ length: 20 }, (_, i) => i * 2));
    expect(of(41).sets).not.toContainEqual(Array.from({ length: 21 }, (_, i) => i * 2));
    expect(of(200).sets).toContainEqual(Array.from({ length: 20 }, (_, i) => i * 10));
    expect(of(200).sets).toContainEqual(Array.from({ length: 19 }, (_, i) => i * 10));
    expect(of(200).sets).toContainEqual([0]);
  });

  it.each(pastSweep)("%s, names its densest set's categories only, and at every width the promised set with the most labels that fit", (_, kind, names, chart) => {
    expect(offPromise(axisOf(chart), names, kind)).toEqual([]);
  });

  it.each(pastSweep)("%s, writes the same markup on every render", (_, __, ___, chart) => {
    const markup = () => {
      const { container, unmount } = render(chart);
      const html = container.querySelector(".vane-chart-x")?.outerHTML;
      unmount();
      return html;
    };
    const first = markup();
    expect(first).toBeTruthy();
    expect(markup()).toBe(first);
  });
});

describe("the labels of a plot of each width", () => {
  it("are the same on every render", () => {
    // planned on the server and drawn by the stylesheet: nothing differs from one render to the next
    const markup = (chart: ReactElement) => {
      const { container, unmount } = render(chart);
      const html = container.querySelector(".vane-chart-x")!.outerHTML;
      unmount();
      return html;
    };
    for (const [, chart] of charts) expect(markup(chart)).toBe(markup(chart));
  });
});

describe("time axis labels stay at their own time", () => {
  // A time axis names round times, not categories: each label is centred on its time, or the
  // first and the last start or end at the plot's ends with their time inside them, at every width.
  // An axis can repeat a text ("12:00 PM" on each of three days, "Jul" in each of two years), so the
  // text alone does not say which tick a label names: its own tick is one with its text at its
  // place, and no two labels shown at one width name the same tick.
  it.each([
    ["72 hours", Array.from({ length: 72 }, (_, i) => Date.UTC(2026, 11, 1, i))],
    ["28 days", Array.from({ length: 28 }, (_, i) => Date.UTC(2026, 2, 2 + i))],
    ["two years of months", Array.from({ length: 24 }, (_, i) => Date.UTC(2025, i, 1))],
  ] as [string, number[]][])("%s", (_, times) => {
    const axis = axisOf(<LineChart data={times.map((t, i) => ({ time: new Date(t), v: 10 + (i % 7) }))} x="time" />);
    expect(axis.slots.length).toBeGreaterThan(1);
    expect(crowding(axis)).toEqual([]);
    expect(fewerWhenWider(axis)).toEqual([]);
    expect(widthsOf(axis).flatMap((w) => offTimeAt(axis, ticksOf(times), w))).toEqual([]);
  });

  it.each([
    ["one day", [Date.UTC(2026, 10, 1)]],
    ["one afternoon", [Date.UTC(2026, 10, 1, 14, 30)]],
  ] as [string, number[]][])("%s: one label, at its time in the middle of the plot", (_, times) => {
    const axis = axisOf(<LineChart data={times.map((t) => ({ time: new Date(t), v: 12 }))} x="time" />);
    expect(axis.slots).toHaveLength(1);
    expect(crowding(axis)).toEqual([]);
    expect(fewerWhenWider(axis)).toEqual([]);
    expect(widthsOf(axis).flatMap((w) => offTimeAt(axis, ticksOf(times), w))).toEqual([]);
  });
});

// A chart that names one thing: a report filtered to one month, one region or one plan, a chart of
// one date, or a time axis whose span holds one round time (six and a half minutes of data every 30
// seconds, ten days on an xs chart). Its axis writes one label, and the plot is all that label's:
// it names its category or its time once, under its one bar or point (centred on it where it fits),
// inside the plot at every width. A name that fits the plot is shown whole, and one longer than the
// plot ends in an ellipsis that keeps its first letters. Where the chart draws a dot (lines, areas,
// a combo chart's line) the label is held to that dot, read from the markup; a bar's or a cell's
// category is its slot, here the whole plot.

/** The first few problems and how many there are, so a failure reads in a screen, not a thousand lines. */
const few = (problems: readonly string[]) => (problems.length > 6 ? [...problems.slice(0, 6), `and ${problems.length - 6} more`] : [...problems]);

/** Where a chart's dots sit along the axis, in percent, in order (a line or an area drawn with `dots`). */
const dotsOf = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLElement>(".vane-chart-dot:not([data-active])")).map((d) => parseFloat(d.style.left));

/** A chart of one category named `c`, on the axis kind it draws, with its dots where it has a line. */
const loneKinds: [string, Kind, (c: string, size: { lg?: boolean }) => ReactElement][] = [
  ["BarChart", "slots", (c, size) => <BarChart data={[{ c, v: 12 }]} x="c" {...size} />],
  ["ComboChart", "slots", (c, size) => <ComboChart data={[{ c, a: 12, b: 5 }]} x="c" bars={["a"]} lines={["b"]} dots {...size} />],
  ["Heatmap", "slots", (c, size) => <Heatmap data={[{ d: "Mon", k0: 4 }, { d: "Tue", k0: 9 }]} y="d" columns={[{ key: "k0", label: c }]} {...size} />],
  ["LineChart", "points", (c, size) => <LineChart data={[{ c, v: 12 }]} x="c" dots {...size} />],
  ["AreaChart", "points", (c, size) => <AreaChart data={[{ c, v: 12 }]} x="c" dots {...size} />],
];
const loneNames: [string, string][] = [
  ["a short name", "Q1"],
  ["a day", "Dec 1"],
  ["a long name", "Enterprise annual plan"],
  ["a name wider than a phone's plot", "Enterprise annual plan, billed yearly, for large organisations"],
  ["a name wider than any plot", Array.from({ length: 16 }, (_, i) => `Enterprise annual plan, billed yearly ${i + 1}`).join(", ")],
];
const sizes = [{}, { lg: true }] as const;
const sized = (size: { lg?: boolean }) => ("lg" in size ? ", lg" : "");
const loneCategories = loneKinds.flatMap(([kind, place, make]) =>
  loneNames.flatMap(([naming, name]) => sizes.map((size) => [`${kind} of one category, ${naming}${sized(size)}`, place, name, make(name, size)] as const)),
);

/** The mark of a chart's one category, in percent along the axis: its dot, or the middle of its slot. */
function loneMark(container: HTMLElement, kind: Kind): number {
  const dots = dotsOf(container);
  return dots.length ? dots[0] : ownPlace(kind, 0, 1).at;
}

// One date, on each chart that takes dates: lines and areas name it on a time axis, bars and combo
// charts as their one category. Midnight names the day, 2:30 PM the time, and a string date with
// `timeAxis` is read as a date too.
const oneDate = Date.UTC(2026, 10, 1);
const oneAfternoon = Date.UTC(2026, 10, 1, 14, 30);
const loneDateKinds: [string, (t: number, size: { lg?: boolean; xs?: boolean }) => ReactElement][] = [
  ["LineChart", (t, size) => <LineChart data={[{ t: new Date(t), v: 12 }]} x="t" dots {...size} />],
  ["AreaChart", (t, size) => <AreaChart data={[{ t: new Date(t), v: 12 }]} x="t" dots {...size} />],
  ["BarChart", (t, size) => <BarChart data={[{ t: new Date(t), v: 12 }]} x="t" {...size} />],
  ["ComboChart", (t, size) => <ComboChart data={[{ t: new Date(t), a: 12, b: 5 }]} x="t" bars={["a"]} lines={["b"]} dots {...size} />],
  ["LineChart of a string date", (t, size) => <LineChart data={[{ t: new Date(t).toISOString(), v: 12 }]} x="t" timeAxis dots {...size} />],
];
const loneDates = loneDateKinds.flatMap(([kind, make]) =>
  [oneDate, oneAfternoon].flatMap((t) =>
    ([{ xs: true }, {}, { lg: true }] as const).map((size) => {
      const geometry = "xs" in size ? "xs" : "lg" in size ? "lg" : "md";
      return [`${kind}, ${new Date(t).toISOString()}${"xs" in size ? ", xs" : sized(size)}`, ticksOf([t], geometry)[0].text, make(t, size)] as const;
    }),
  ),
);

// A time axis whose span holds one round time names that time alone, wherever it falls along the
// axis: of data every 30 seconds from 12:05:30 to 12:12 AM, 12:10 AM at 69% of the plot; from
// 12:02:30 AM, 12:05 AM at 38%; over five minutes from 12:05:30 AM on an xs chart, 12:10 AM at 90%;
// of ten days from November 3 on an xs chart, Nov 9 at 67%. Its label sits over its time, the point
// the chart draws for that time: centred on it where it fits, and moved to an end of the plot over
// it where it does not.
const every30s = (from: number, count = 14) => Array.from({ length: count }, (_, i) => Date.UTC(2026, 0, 1, 0, 0, from + i * 30));
const tenDays = Array.from({ length: 10 }, (_, i) => Date.UTC(2026, 10, 3 + i));
const loneTicks = (
  [
    ["six and a half minutes every 30 seconds from 12:05:30 AM", every30s(330), "md"],
    ["six and a half minutes every 30 seconds from 12:02:30 AM", every30s(150), "md"],
    ["five minutes every 30 seconds from 12:05:30 AM, xs", every30s(330, 11), "xs"],
    ["ten days from November 3, xs", tenDays, "xs"],
  ] as const
).flatMap(([what, times, size]) =>
  (
    [
      ["LineChart", (data: { t: Date; v: number }[]) => <LineChart data={data} x="t" dots {...{ [size]: true }} />],
      ["AreaChart", (data: { t: Date; v: number }[]) => <AreaChart data={data} x="t" dots {...{ [size]: true }} />],
    ] as const
  ).map(([kind, make]) => [`${kind} of ${what}`, times, size, make(times.map((t, i) => ({ t: new Date(t), v: 10 + ((i * 7) % 5) })))] as const),
);

describe("a chart that names one thing", () => {
  it.each(loneCategories)("%s: one label, centred under its one bar or point, inside the plot and whole while it fits, at every width", (_, kind, name, chart) => {
    const { container } = render(chart);
    const axis = readAxis(container);
    const at = loneMark(container, kind);
    // the one category's bar, cell or point is in the middle of the plot
    expect(at).toBeCloseTo(50, 3);
    expect(few([...axis.problems, ...widthsOf(axis).flatMap((w) => loneAt(axis, name, at, w))])).toEqual([]);
  });

  it.each(loneDates)("%s: one date, named once, centred under its one bar or point, inside the plot and whole at every width", (_, name, chart) => {
    const { container } = render(chart);
    const axis = readAxis(container);
    const at = loneMark(container, "slots");
    expect(at).toBeCloseTo(50, 3);
    expect(few([...axis.problems, ...widthsOf(axis).flatMap((w) => loneAt(axis, name, at, w))])).toEqual([]);
    expect(few(crowding(axis))).toEqual([]);
  });

  it.each(loneTicks)("%s: the one round time is named once, over its own point, inside the plot and whole at every width", (_, times, size, chart) => {
    const axis = timeAxis(times, GEOMETRY[size].ticks + 1);
    // the premise: the span holds one round time, and the data has a point at it
    expect(axis.ticks).toHaveLength(1);
    const index = times.indexOf(axis.ticks[0].time);
    expect(index).not.toBe(-1);
    const { container } = render(chart);
    const at = dotsOf(container)[index];
    expect(at).toBeCloseTo(ticksOf(times, size)[0].at, 3);
    const read = readAxis(container);
    expect(read.problems).toEqual([]);
    expect({
      "under its own time": few(widthsOf(read).flatMap((w) => loneAt(read, axis.ticks[0].text, at, w))),
      "at its own time": few(widthsOf(read).flatMap((w) => offTimeAt(read, ticksOf(times, size), w))),
      "inside the plot and whole": few(crowding(read)),
    }).toEqual({ "under its own time": [], "at its own time": [], "inside the plot and whole": [] });
  });

  it("the plan name of the e2e fixtures is wider than a phone's plot and narrower than a 600px card's, whole where it fits and cut to the plot where it does not", () => {
    // `lone-bar-long` and `lone-line-long` in e2e/fixtures/fixtures.tsx: on a 320px or 375px phone
    // the plot is 207 to 262px wide, and on a 600px card 519px
    const name = loneNames[3][1];
    const axis = axisOf(<BarChart data={[{ c: name, v: 12 }]} x="c" />);
    const own = widthOf(name, 12);
    expect(own).toBeGreaterThan(300);
    expect(own).toBeLessThan(480);
    expect(few(widthsOf(axis).flatMap((w) => loneAt(axis, name, 50, w)))).toEqual([]);
  });
});

// A time axis whose span starts just after a round time can put its first time past the middle of
// the plot, where months are not all as long or a clock goes back: daily data from January 2 to
// March 1 names Feb 1 at 52% of the plot and Mar 1 at its end, and data from 1:30:30 AM to 2:30 AM on
// the night New York's clocks go back names 2:00 AM at 75% (an hour and a half after the start, as
// the clock runs 1:30 AM twice, and half an hour before 2:30 AM at the end). A plot too narrow for
// both labels shows the first alone: under the xs chart of those months a plot narrower than about
// 79px, under the night's charts one narrower than about 313px (362px at lg), as wide as a phone's
// plot. The first label then stays inside the plot, over its own point: centred on it, since the
// plot's end belongs to the last label, and whole wherever the plot holds it so. A first label alone
// could be as wide as the plot, centred on its point, so its box ran past the plot's end by as much
// as its point lies past the middle (Feb 1's by 2% of every plot it showed alone on, 2:00 AM's by a
// quarter of the plot, which made a phone's page scroll sideways), and text wider than twice its
// point's distance to the end ran past the end.
const winter = Array.from({ length: 59 }, (_, i) => Date.UTC(2026, 0, 2 + i));
const lastBeforeMiddle = Array.from({ length: 61 * 24 }, (_, i) => Date.UTC(2026, 8, 1, i));
const nightClocksGoBack = [Date.UTC(2026, 10, 1, 5, 30, 30), ...Array.from({ length: 24 }, (_, i) => Date.UTC(2026, 10, 1, 5, 35 + i * 5))];
const firstPastMiddle = (
  [
    ["daily from January 2 to March 1, xs", winter, "UTC", "xs"],
    ["from 1:30:30 AM to 2:30 AM the night New York's clocks go back, xs", nightClocksGoBack, "America/New_York", "xs"],
    ["from 1:30:30 AM to 2:30 AM the night New York's clocks go back", nightClocksGoBack, "America/New_York", "md"],
    ["from 1:30:30 AM to 2:30 AM the night New York's clocks go back, lg", nightClocksGoBack, "America/New_York", "lg"],
  ] as const
).flatMap(([what, times, timeZone, size]) =>
  (
    [
      ["LineChart", (data: { t: Date; v: number }[]) => <LineChart data={data} x="t" dots timeZone={timeZone} {...{ [size]: true }} />],
      ["AreaChart", (data: { t: Date; v: number }[]) => <AreaChart data={data} x="t" dots timeZone={timeZone} {...{ [size]: true }} />],
    ] as const
  ).map(([kind, make]) => [`${kind} ${what}`, times, timeZone, size, make(times.map((t, i) => ({ t: new Date(t), v: 10 + ((i * 7) % 5) })))] as const),
);

describe("a time axis whose first time is past the middle of the plot", () => {
  it.each(firstPastMiddle)("%s: the first label, shown alone under a narrow plot, stays inside the plot over its own point", (_, times, timeZone, size, chart) => {
    const axis = timeAxis(times, GEOMETRY[size].ticks + 1, "en-US", timeZone);
    const ticks = ticksOf(times, size, timeZone);
    // the premise: more than one round time, the first past the middle, at a point of the data
    expect(axis.ticks.length).toBeGreaterThan(1);
    expect(ticks[0].at).toBeGreaterThan(50);
    const index = times.indexOf(axis.ticks[0].time);
    expect(index).not.toBe(-1);
    const { container } = render(chart);
    const at = dotsOf(container)[index];
    expect(at).toBeCloseTo(ticks[0].at, 3);
    const read = readAxis(container);
    expect(read.problems).toEqual([]);
    const name = axis.ticks[0].text;
    // the plots too narrow for any other set of labels, from 8px up: the first label alone names them
    const alone = Math.min(...read.thresholds.values());
    const narrow = widthsOf(read, 8, alone).filter((w) => w <= alone);
    expect(narrow.length).toBeGreaterThan(20);
    // from the narrowest plot that holds the first label whole, centred on its point, every label
    // shown keeps its name whole, inside the plot and clear of the others
    const holds = widthOf(name, read.slots[0].px) / (2 * (1 - at / 100));
    expect(holds).toBeLessThan(alone);
    expect({
      "alone, inside the plot over its own point": few(narrow.flatMap((w) => firstAloneAt(read, name, at, w))),
      "at its own time": few(widthsOf(read, 8).flatMap((w) => offTimeAt(read, ticks, w))),
      "inside the plot, whole and clear of the others": few(crowding(read, widthsOf(read, holds))),
      "no more labels on a narrower plot": few(fewerWhenWider(read, widthsOf(read, 8))),
    }).toEqual({
      "alone, inside the plot over its own point": [],
      "at its own time": [],
      "inside the plot, whole and clear of the others": [],
      "no more labels on a narrower plot": [],
    });
  });

  // The other end of the same mistake: the last of several times before the middle of the plot, as
  // hourly data from September 1 to the last hour of October 31 puts Oct 1 at 49%. The label is
  // marked by the plot's end, as the last, and never shown alone, so its room stays the room beside
  // the first label: it stays inside the plot, over its own point.
  it.each(
    (
      [
        ["LineChart", (data: { t: Date; v: number }[]) => <LineChart data={data} x="t" dots xs />],
        ["AreaChart", (data: { t: Date; v: number }[]) => <AreaChart data={data} x="t" dots xs />],
      ] as const
    ).map(([kind, make]) => [kind, make(lastBeforeMiddle.map((t, i) => ({ t: new Date(t), v: 10 + ((i * 7) % 5) })))] as const),
  )("%s hourly from September 1 to the end of October 31, xs: the last label, before the middle, stays inside the plot over its own point", (_, chart) => {
    const axis = timeAxis(lastBeforeMiddle, GEOMETRY.xs.ticks + 1);
    const ticks = ticksOf(lastBeforeMiddle, "xs");
    expect(axis.ticks.length).toBeGreaterThan(1);
    expect(ticks[ticks.length - 1].at).toBeLessThan(50);
    const index = lastBeforeMiddle.indexOf(axis.ticks[axis.ticks.length - 1].time);
    expect(index).not.toBe(-1);
    const { container } = render(chart);
    expect(dotsOf(container)[index]).toBeCloseTo(ticks[ticks.length - 1].at, 3);
    const read = readAxis(container);
    expect(read.problems).toEqual([]);
    const holds = widthOf(axis.ticks[0].text, read.slots[0].px) + 1;
    expect({
      "at its own time": few(widthsOf(read, 8).flatMap((w) => offTimeAt(read, ticks, w))),
      "inside the plot, whole and clear of the others": few(crowding(read, widthsOf(read, holds))),
      "no more labels on a narrower plot": few(fewerWhenWider(read, widthsOf(read, 8))),
    }).toEqual({ "at its own time": [], "inside the plot, whole and clear of the others": [], "no more labels on a narrower plot": [] });
  });

  it("the night's axis of the e2e fixture names 2:00 AM alone, at 75% of the plot, on a phone's plot and 2:30 AM beside it on a 600px card's", () => {
    // `lone-first` in e2e/fixtures/fixtures.tsx: on a 320px or 375px phone the plot is 207 to 262px
    // wide, on a 300px card 219px, and on a 600px card 519px
    const read = readAxis(render(<LineChart data={nightClocksGoBack.map((t, i) => ({ t: new Date(t), v: 300 + ((i * 53) % 170) }))} x="t" timeZone="America/New_York" />).container);
    expect(read.slots[0].pos).toBeCloseTo(74.9, 1);
    for (const w of [207, 219, 262]) expect(textsAt(read, w)).toEqual(["2:00 AM"]);
    expect(textsAt(read, 519)).toEqual(["2:00 AM", "2:30 AM"]);
  });
});

// The checks above lay the labels out by the stylesheet's own rules (`labelRules` in xAxis.ts), read
// from src/charts.css, so a change to those rules reaches them; a rule they cannot read fails them,
// rather than leaving them to lay the labels out by rules the stylesheet no longer has.
describe("the layout the label checks read from the stylesheet", () => {
  it("reads a rule for every data-edge the charts write", () => {
    const { edges } = labelRules();
    const written = new Set<string>();
    const lateTick = every30s(330, 11);
    for (const chart of [...charts.map((c) => c[1]), <BarChart data={[{ c: "Q1", v: 1 }]} x="c" />, <LineChart data={lateTick.map((t) => ({ t: new Date(t), v: 1 }))} x="t" xs />]) {
      const { container, unmount } = render(chart);
      for (const label of Array.from(container.querySelectorAll(".vane-chart-xslot > .vane-chart-xlabel[data-edge]"))) written.add(label.getAttribute("data-edge")!);
      unmount();
    }
    expect(written.size).toBeGreaterThan(0);
    for (const edge of written) expect(edges).toContain(edge);
  });

  it("works out CSS math as a browser does", () => {
    const run = (src: string, values: Record<string, number> = {}, basis = 200) =>
      compileMath(src, Object.fromEntries(Object.keys(values).map((k) => [k, k.endsWith("len") ? "length" : "number"])) as Record<string, "number" | "length">).run(basis, values);
    expect(run("calc(var(--pos) * 2%)", { "--pos": 25 })).toBe(100);
    expect(run("1px + 2 * 3px")).toBe(7);
    expect(run("(1px + 2px) * 3")).toBe(9);
    expect(run("max(0px, min(var(--len) - 4px, 50%, 100%))", { "--len": 30 })).toBe(26);
    expect(run("clamp(0%, (100% - var(--w, 0px)) * 1000000, 1%)")).toBe(2);
    expect(run("clamp(0%, (100% - var(--wlen, 0px)) * 1000000, 1%)", { "--wlen": 300 })).toBe(0);
    expect(run("calc((100 - var(--pos)) * 1%)", { "--pos": 75 })).toBe(50);
    expect(run("-50%")).toBe(-100);
    for (const wrong of ["1px * 2px", "1px + 2", "10em", "2cqw", "var(--nothing)", "round(1px, 2px)", "1px 2px"]) expect(() => run(wrong)).toThrow();
  });

  it("fails on a rule for the labels it cannot read, rather than laying them out by the rules it can", () => {
    const start = new Map([["data-edge", "start"]]);
    const read = (more: string) => {
      const rules = readLabelRules(cssRules(`${CHARTS_CSS}\n${more}`));
      rules.placing(start);
      rules.placing(new Map());
    };
    expect(() => read("")).not.toThrow();
    for (const more of [
      '.vane-chart-xslot > .vane-chart-xlabel[data-edge="start"] { margin-left: 2px; }',
      ".vane-chart-xslot > .vane-chart-xlabel { min-width: 2cqw; }",
      ".vane-chart-xslot > .vane-chart-xlabel { transform: rotate(10deg); }",
      ".vane-chart-xlabel { white-space: normal; }",
      "@media (max-width: 600px) { .vane-chart-xslot > .vane-chart-xlabel { left: 0; } }",
      ".vane-chart-x .vane-chart-xlabel { left: 0; }",
      ".vane-chart-xslot { padding-left: 2px; }",
    ]) {
      expect(() => read(more)).toThrow();
    }
    // and lays them out by a rule it can read, wherever the stylesheet puts it
    const later = readLabelRules(cssRules(`${CHARTS_CSS}\n.vane-chart-xslot > .vane-chart-xlabel[data-edge="start"] { max-width: 10px; min-width: 0; }`));
    expect(later.placing(start).maxWidth!(200, { "--vane-chart-pos": 75, "--vane-chart-room": 800 })).toBe(10);
  });
});

describe("short names in the scripts the width tables leave out", () => {
  // The checks above read how wide a name is from `textEm`, the estimate the room is planned from,
  // so they cannot see a letter it counts narrower than a font draws it: a letter outside its tables
  // was counted at an em, and DejaVu Sans draws the Arabic س at 1.22em on its own and 1.28em as the
  // last letter of a word, the Pashto ښ at 1.22em, the Georgian ლ at 1.06em, and both bundled fonts
  // draw Greek Extended capitals with breathing marks (Ὅ, Ἥ) wider than an em. These read the width
  // of each name from the font files bundled with the e2e fixtures instead, each letter at the
  // widest the fonts draw it, in any of the forms a joining letter takes in a word (the glyphs of its
  // presentation forms), and check the room each label shown has at every width the axis is read at
  // above. A letter none of the bundled fonts draws (the Pashto ۍ, the Urdu ہ, Thai) is drawn in a
  // font of the machine's, which the promise says nothing about, so it is checked at the room the
  // README promises it instead: an em, and 1.25em for a symbol or an emoji. e2e/whole-labels.spec.ts
  // draws the first twelve sets here (e2e/script-names.ts, in the label-scripts fixtures) in a
  // browser, at a few widths, in the bundled fonts, so those hold only letters a bundled font draws.
  const fonts = ["DejaVuSans.ttf", "LiberationSans-Regular.ttf"].map((file) => loadFont(join(__dirname, "../../e2e/fixtures/fonts", file)));
  /** The widest each font draws a letter, in em, in any of its forms. */
  const widest = new Map<number, number>();
  for (const font of fonts) {
    for (const cp of font.codePoints()) {
      const formOf = (cp >= 0xfb50 && cp <= 0xfdff) || (cp >= 0xfe70 && cp <= 0xfeff) ? Array.from(String.fromCodePoint(cp).normalize("NFKC")) : [];
      const letter = formOf.length === 1 ? formOf[0].codePointAt(0)! : cp;
      widest.set(letter, Math.max(widest.get(letter) ?? 0, font.em(cp)));
    }
  }
  /**
   * The letters Inter has, in the files the fixtures load (@fontsource-variable/inter): the third
   * bundled font, whose widths are read in a browser (e2e/letter-widths.spec.ts), not here.
   */
  const inter = stylesheetCodePoints(pathToFileURL(join(__dirname, "../../node_modules/@fontsource-variable/inter/index.css")));
  /** What draws nothing of its own: combining marks and format characters. */
  const DRAWS_NOTHING = /^[\p{Mn}\p{Me}\p{Cf}]$/u;
  /** The letters of a name that none of the bundled fonts draws. */
  const notDrawn = (name: string) => Array.from(name).filter((c) => !DRAWS_NOTHING.test(c) && !widest.has(c.codePointAt(0)!) && !inter.has(c.codePointAt(0)!));
  /** The room the README promises a character none of the bundled fonts draws: an em, and 1.25em for a symbol or an emoji. */
  const promisedEm = (cp: number) => ((cp >= 0x2190 && cp <= 0x2bff) || (cp >= 0x1f000 && cp <= 0x1faff) ? 1.25 : 1);
  /** How wide the fonts draw a name, in em: each letter at its widest, and a letter none of them draws at the room it is promised. */
  const drawnEm = (name: string) =>
    Array.from(name).reduce((sum, c) => {
      if (DRAWS_NOTHING.test(c)) return sum;
      const cp = c.codePointAt(0)!;
      const em = widest.get(cp);
      if (em !== undefined) return sum + em;
      if (inter.has(cp)) throw new Error(`only Inter of the bundled fonts draws "${c}", whose width this test does not read`);
      return sum + promisedEm(cp);
    }, 0);
  /** The markup rounds the room of a label by up to 0.03px (see PX in ./xAxis). */
  const ROUNDING = 0.03;

  /** The names of the label-scripts fixtures, each in the chart the fixture draws it in. */
  const fixtureSets: [set: string, names: readonly string[], chart: "bars" | "line"][] = [
    ["Arabic narrow weekday names", scriptNames.arabicNarrowDays, "bars"],
    ["Persian narrow weekday names", scriptNames.persianNarrowDays, "bars"],
    ["Arabic letters", scriptNames.arabicLetters, "bars"],
    ["Persian letters", scriptNames.persianLetters, "bars"],
    ["Pashto letters", scriptNames.pashtoLetters, "bars"],
    ["widest Arabic letters two at a time", scriptNames.widePairs, "bars"],
    ["Hebrew short month names", scriptNames.hebrewMonths, "bars"],
    ["Hebrew narrow weekday names", scriptNames.hebrewNarrowDays, "line"],
    ["Georgian short month names", scriptNames.georgianMonths, "bars"],
    ["Georgian letters", scriptNames.georgianLetters, "bars"],
    ["Armenian short month names", scriptNames.armenianMonths, "line"],
    ["polytonic Greek names", scriptNames.polytonicNames, "bars"],
  ];
  /**
   * Names with letters none of the bundled fonts draws, which the e2e fixtures leave out: what
   * `Intl.DateTimeFormat` gives for the short weekdays in Pashto (each but جمعه ends in ۍ, which
   * DejaVu Sans leaves out beside ی and ې) and Urdu (ہ, also left out), and the narrow weekdays in
   * Thai, which none of the three has.
   */
  const notDrawnSets: [set: string, names: readonly string[], chart: "bars" | "line"][] = [
    ["Pashto short weekday names", ["يونۍ", "دونۍ", "درېنۍ", "څلرنۍ", "پينځنۍ", "جمعه", "اونۍ"], "bars"],
    ["Urdu short weekday names", ["اتوار", "پیر", "منگل", "بدھ", "جمعرات", "جمعہ", "ہفتہ"], "line"],
    ["Thai narrow weekday names", ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"], "bars"],
  ];
  const sets = [...fixtureSets, ...notDrawnSets];

  it("hold in the e2e fixtures only letters a bundled font draws, and the names checked at the promised room letters none of them draws", () => {
    // every set of the fixtures is read here
    expect(Object.entries(scriptNames).filter(([, names]) => Array.isArray(names) && !fixtureSets.some(([, set]) => set === names)).map(([name]) => name)).toEqual([]);
    expect(fixtureSets.flatMap(([set, names]) => names.flatMap((name) => notDrawn(name).map((c) => `${set}: "${c}" in "${name}"`)))).toEqual([]);
    expect(notDrawnSets.filter(([, names]) => !names.some((name) => notDrawn(name).length > 0)).map(([set]) => set)).toEqual([]);
  });

  it.each(sets)("leave each of the %s shown the room the bundled fonts draw it in, or the room promised a letter none of them draws, at every plot width", (_, names, chart) => {
    const data = names.map((name, i) => ({ name, value: 20 + ((i * 7) % 11) }));
    const axis = axisOf(chart === "bars" ? <BarChart data={data} x="name" /> : <LineChart data={data} x="name" />);
    const short = new Map<string, { width: number; cap: number; drawn: number }>();
    let shown = 0;
    for (const width of widthsOf(axis)) {
      for (const p of shownAt(axis, width)) {
        shown++;
        if (Array.from(p.slot.text).length > 10) continue;
        const drawn = drawnEm(p.slot.text) * p.slot.px;
        const was = short.get(p.slot.text);
        if (p.cap + ROUNDING < drawn && (!was || p.cap - drawn < was.cap - was.drawn)) short.set(p.slot.text, { width, cap: p.cap, drawn });
      }
    }
    expect(shown).toBeGreaterThan(0);
    const fmt = (v: number) => Math.round(v * 100) / 100;
    expect(Array.from(short, ([name, s]) => `"${name}" on a ${fmt(s.width)}px plot: ${fmt(s.cap)}px of room, drawn ${fmt(s.drawn)}px wide`)).toEqual([]);
  });
});

describe("row names beside horizontal bars", () => {
  it("name every row, however many or long", () => {
    for (const [data, x] of [
      [plans, "plan"],
      [month, "day"],
    ] as const) {
      const { container, unmount } = render(<BarChart data={data as unknown as Record<string, unknown>[]} x={x} horizontal />);
      expect(Array.from(container.querySelectorAll(".vane-chart-tick")).map((t) => t.textContent)).toEqual(data.map((r) => (r as Record<string, unknown>)[x]));
      expect(container.querySelectorAll(".vane-chart-tick[data-thin]")).toHaveLength(0);
      unmount();
    }
  });
});
