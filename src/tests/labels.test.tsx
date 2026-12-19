import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { AreaChart, BarChart, ComboChart, Heatmap, LineChart } from "../index";
import { GEOMETRY, timeAxis } from "../core";

// Category labels are fitted to the plot without measuring it: a wide plot names as many
// categories as fit, narrower ones fewer, and each label gets the room to its neighbours at each
// width, so nothing overlaps or leaves the chart. These tests read that room from the markup.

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

const xLabels = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLElement>(".vane-chart-xlabel"));
const texts = (container: HTMLElement) => xLabels(container).map((l) => l.textContent ?? "");

type Tier = 1 | 2 | 4;
type Align = "start" | "centre" | "end";
const pct = (v: string) => (v.trim() === "" ? undefined : parseFloat(v));

/** Where a label sits, how it is aligned and how wide it may be under a plot of that width tier. */
function placeAt(label: HTMLElement, tier: Tier) {
  const read = (name: string) => pct(label.style.getPropertyValue(name));
  const chain = tier === 4 ? ["-4", "-2", ""] : tier === 2 ? ["-2", ""] : [""];
  const first = <T,>(get: (suffix: string) => T | undefined) => chain.map(get).find((v) => v !== undefined);
  const pos = first((s) => read(`--vane-chart-at${s}`));
  const room = first((s) => read(`--vane-chart-room${s}`));
  const align = (first((s) => label.getAttribute(`data-edge${s}`) ?? undefined) ?? "centre") as Align;
  return { pos, room, align };
}

/** The labels shown under a plot of that width tier: 2 hides every `data-thin="2"`, 4 every thinned one. */
const shownAt = (labels: HTMLElement[], tier: Tier) =>
  labels.filter((l) => {
    const thin = l.getAttribute("data-thin");
    return tier === 1 || !thin || (tier === 2 && thin === "4");
  });

/** Each label's span along the axis at that tier, in percent: where its text may reach. */
function spans(labels: HTMLElement[], tier: Tier) {
  return shownAt(labels, tier).map((l) => {
    const { pos, room, align } = placeAt(l, tier);
    expect(pos).toBeDefined();
    expect(room).toBeDefined();
    const before = align === "start" ? 0 : align === "end" ? 1 : 0.5;
    return { text: l.textContent, from: pos! - before * room!, to: pos! + (1 - before) * room!, room: room! };
  });
}

const charts: [string, ReactElement][] = [
  ["30 days of bars", <BarChart data={month} x="day" />],
  ["30 days of lines", <LineChart data={month} x="day" />],
  ["30 days of bars and lines", <ComboChart data={month} x="day" bars={["orders"]} lines={["returns"]} />],
  ["200 points of area", <AreaChart data={many} x="point" />],
  ["long plan names as bars", <BarChart data={plans} x="plan" />],
  ["long plan names as lines", <LineChart data={plans} x="plan" />],
  ["72 hours on a time axis", <LineChart data={hourly} x="time" />],
  ["24 hours of a heatmap", <Heatmap data={regions} y="region" columns={day24} />],
  ["large text, 30 days of bars", <BarChart data={month} x="day" lg />],
  ["four quarters", <BarChart data={quarters} x="quarter" />],
];

describe("category labels fit the plot", () => {
  const days = month.map((r) => r.day);
  it.each([
    ["30 days of bars", <BarChart data={month} x="day" />, days],
    ["30 days of lines", <LineChart data={month} x="day" />, days],
    ["30 days of bars and lines", <ComboChart data={month} x="day" bars={["orders"]} lines={["returns"]} />, days],
    ["200 points of area", <AreaChart data={many} x="point" />, many.map((r) => r.point)],
    ["24 hours of a heatmap", <Heatmap data={regions} y="region" columns={day24} />, day24.map((c) => c.label)],
  ] as [string, ReactElement, string[]][])("%s name at most a dozen categories, evenly spaced from the first", (_, chart, all) => {
    const { container } = render(chart);
    const names = texts(container);
    expect(names.length).toBeGreaterThan(2);
    expect(names.length).toBeLessThanOrEqual(12);
    // the first category is named, and the others at one step apart
    const at = names.map((t) => all.indexOf(t));
    expect(at[0]).toBe(0);
    const step = at[1] - at[0];
    expect(step).toBeGreaterThan(1);
    for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBe(step);
  });

  it("a few short categories are all named, each centred under its own bar", () => {
    const { container } = render(<BarChart data={quarters} x="quarter" />);
    expect(texts(container)).toEqual(["Q1", "Q2", "Q3", "Q4"]);
    for (const [i, label] of xLabels(container).entries()) {
      expect(placeAt(label, 1)).toEqual({ pos: 12.5 + 25 * i, room: 25, align: "centre" });
      expect(label.hasAttribute("data-thin")).toBe(false);
    }
  });

  it("twelve short columns of a heatmap are all named on a wide plot", () => {
    const hours = Array.from({ length: 12 }, (_, i) => ({ key: `${i * 2}`, label: `${i * 2}:00` }));
    const { container } = render(<Heatmap data={regions} y="region" columns={hours} />);
    expect(texts(container)).toEqual(hours.map((h) => h.label));
  });

  describe.each(charts)("%s", (_, chart) => {
    it.each([1, 2, 4] as Tier[])("every label shown under a plot of tier %i has room of its own inside the axis", (tier) => {
      const { container } = render(chart);
      const s = spans(xLabels(container), tier);
      expect(s.length).toBeGreaterThan(0);
      for (const [i, span] of s.entries()) {
        expect(span.room).toBeGreaterThan(0);
        // inside the chart: the text never runs past either end of the axis
        expect(span.from).toBeGreaterThanOrEqual(-1e-6);
        expect(span.to).toBeLessThanOrEqual(100 + 1e-6);
        // clear of the next label: their rooms meet at most
        if (i > 0) expect(span.from).toBeGreaterThanOrEqual(s[i - 1].to - 1e-6);
      }
    });

    it("narrower plots show fewer labels, each with at least as much room", () => {
      const { container } = render(chart);
      const labels = xLabels(container);
      const [wide, mid, narrow] = ([1, 2, 4] as Tier[]).map((t) => spans(labels, t));
      expect(mid.length).toBeLessThanOrEqual(wide.length);
      expect(narrow.length).toBeLessThanOrEqual(mid.length);
      expect(narrow.length).toBeGreaterThan(0);
      const least = (s: { room: number }[]) => Math.min(...s.map((x) => x.room));
      expect(least(mid)).toBeGreaterThanOrEqual(least(wide) - 1e-6);
      expect(least(narrow)).toBeGreaterThanOrEqual(least(mid) - 1e-6);
    });
  });

  it("the first day of a month of bars starts at the plot's start, and only the last day may end at the plot's end", () => {
    // The ends of the axis belong to the first and the last category. A label that names another
    // day and ends at the plot's end sits under the bars of the days after it (Dec 28 under Dec 29
    // and Dec 30), at every width.
    const { container } = render(<BarChart data={month} x="day" />);
    const labels = xLabels(container);
    expect(placeAt(labels[0], 1)).toMatchObject({ pos: 0, align: "start" });
    for (const tier of [1, 2, 4] as Tier[]) {
      for (const label of shownAt(labels, tier)) {
        const { pos, align } = placeAt(label, tier);
        if (align === "end" && pos! >= 100 - 1e-6) expect(`${label.textContent} ends at the plot's end under a plot of tier ${tier}`).toBe(`Dec 30 ends at the plot's end under a plot of tier ${tier}`);
        if (align === "start" && pos! <= 1e-6) expect(`${label.textContent} starts at the plot's start under a plot of tier ${tier}`).toBe(`Dec 1 starts at the plot's start under a plot of tier ${tier}`);
      }
    }
  });

  it("a long name keeps the room up to its neighbours and no more", () => {
    const { container } = render(<BarChart data={plans} x="plan" />);
    for (const span of spans(xLabels(container), 1)) expect(span.room).toBeLessThan(100);
  });
});

// A category label names the category under it. On a bar chart, a combo chart or a heatmap the
// category is a whole slot (its bars, its column of cells): the label's middle lies inside that
// slot. On a line or an area chart it is a point: the label's middle lies nearer its own point
// than any other, so the point under the label's middle is its own. Only the first and the last
// category own an end of the axis, and their labels may start or end there. These tests read each
// label's place, alignment and room from the markup at every width tier and check where its middle
// can fall: a label that starts or ends at a place may be as wide as its room, so its middle can
// lie anywhere up to half its room away.

type Axis = "slots" | "points";

/** Where category `i` of `n` lies along the axis, in percent: its slot, or the stretch nearer its own point than any other. */
function ownPlace(axis: Axis, i: number, n: number) {
  if (axis === "slots") return { from: (i * 100) / n, to: ((i + 1) * 100) / n };
  if (n <= 1) return { from: 0, to: 100 };
  const point = (i * 100) / (n - 1);
  const half = 50 / (n - 1);
  return { from: Math.max(0, point - half), to: Math.min(100, point + half) };
}

/** The category whose place holds `at` percent, for the message. */
const categoryAt = (axis: Axis, n: number, at: number) =>
  axis === "slots" ? Math.min(n - 1, Math.max(0, Math.floor((at * n) / 100))) : Math.round((at * (n - 1)) / 100);

const fmt = (v: number) => Math.round(v * 100) / 100;

/** Every shown label, at every width tier, whose middle can fall outside its own category's place. */
function offCategory(container: HTMLElement, names: readonly string[], axis: Axis): string[] {
  const problems: string[] = [];
  const n = names.length;
  const labels = xLabels(container);
  for (const tier of [1, 2, 4] as Tier[]) {
    for (const label of shownAt(labels, tier)) {
      const text = label.textContent ?? "";
      const i = names.indexOf(text);
      if (i < 0) {
        problems.push(`"${text}" names no category`);
        continue;
      }
      const { pos, room, align } = placeAt(label, tier);
      if (pos === undefined || room === undefined) {
        problems.push(`tier ${tier}: "${text}" has no place or room`);
        continue;
      }
      // the ends of the axis: only the first category's label starts at its start, only the last's ends at its end
      if (i === 0 && align === "start" && pos <= 1e-6) continue;
      if (i === n - 1 && align === "end" && pos >= 100 - 1e-6) continue;
      const lo = align === "end" ? pos - room / 2 : pos;
      const hi = align === "start" ? pos + room / 2 : pos;
      const own = ownPlace(axis, i, n);
      if (lo < own.from - 1e-6 || hi > own.to + 1e-6) {
        const other = names[categoryAt(axis, n, own.from - lo > hi - own.to ? lo : hi)];
        problems.push(
          `tier ${tier}: "${text}" (${align} at ${fmt(pos)}%, room ${fmt(room)}%) can have its middle at ${fmt(lo)} to ${fmt(hi)}%, over "${other}", outside its own ${axis === "slots" ? "slot" : "point's stretch"} at ${fmt(own.from)} to ${fmt(own.to)}%`,
        );
      }
    }
  }
  return problems;
}

const dec = (n: number) => Array.from({ length: n }, (_, i) => (n <= 31 ? `Dec ${i + 1}` : `Day ${i + 1}`));
const clock = (n: number) => Array.from({ length: n }, (_, i) => `${i % 24}:${String(Math.floor(i / 24) * 5).padStart(2, "0")}`);
const longer = (n: number) => Array.from({ length: n }, (_, i) => `${longNames[i % longNames.length]} ${i + 1}`);
const longNames = ["Enterprise annual plan", "Business monthly", "Professional add-ons", "Starter teams", "Education", "Legacy plan"];

/** A chart of `names` as its categories, on the axis kind it draws. */
const kinds: [string, Axis, (names: readonly string[], size: { lg?: boolean }) => ReactElement][] = [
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
const counts = [2, 3, 5, 7, 8, 10, 12, 14, 18, 20, 24, 29, 30, 31, 36, 45, 52, 60, 90, 120, 200];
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
  it.each([
    ["30 days of bars", "slots", month.map((r) => r.day), <BarChart data={month} x="day" />],
    ["30 days of lines", "points", month.map((r) => r.day), <LineChart data={month} x="day" />],
    ["30 days of bars and lines", "slots", month.map((r) => r.day), <ComboChart data={month} x="day" bars={["orders"]} lines={["returns"]} />],
    ["200 points of area", "points", many.map((r) => r.point), <AreaChart data={many} x="point" />],
    ["long plan names as bars", "slots", plans.map((r) => r.plan), <BarChart data={plans} x="plan" />],
    ["long plan names as lines", "points", plans.map((r) => r.plan), <LineChart data={plans} x="plan" />],
    ["24 hours of a heatmap", "slots", day24.map((c) => c.label), <Heatmap data={regions} y="region" columns={day24} />],
    ["large text, 30 days of bars", "slots", month.map((r) => r.day), <BarChart data={month} x="day" lg />],
    ["four quarters", "slots", quarters.map((r) => r.quarter), <BarChart data={quarters} x="quarter" />],
  ] as [string, Axis, string[], ReactElement][])("%s", (_, axis, names, chart) => {
    const { container } = render(chart);
    expect(offCategory(container, names, axis)).toEqual([]);
  });

  it("28 days of bars on a date axis", () => {
    const days = Array.from({ length: 28 }, (_, i) => ({ date: new Date(Date.UTC(2026, 2, 2 + i)), visits: 400 + ((i * 37) % 90) }));
    const { container } = render(<BarChart data={days} x="date" />);
    const label = timeAxis(days.map((d) => d.date.getTime()), GEOMETRY.md.ticks + 1).label;
    expect(offCategory(container, days.map((d) => label(d.date.getTime())), "slots")).toEqual([]);
  });

  it.each(sweep)("%s, inside the axis and clear of each other at every width", (_, axis, names, chart) => {
    const { container } = render(chart);
    // what held before the fix still holds: each label shown has room of its own inside the axis
    for (const tier of [1, 2, 4] as Tier[]) {
      const s = spans(xLabels(container), tier);
      expect(s.length).toBeGreaterThan(0);
      for (const [i, span] of s.entries()) {
        expect(span.room).toBeGreaterThan(0);
        expect(span.from).toBeGreaterThanOrEqual(-1e-6);
        expect(span.to).toBeLessThanOrEqual(100 + 1e-6);
        if (i > 0) expect(span.from).toBeGreaterThanOrEqual(s[i - 1].to - 1e-6);
      }
    }
    expect(offCategory(container, names, axis)).toEqual([]);
  });
});

describe("time axis labels stay at their own time", () => {
  // A time axis names round times, not categories: each label is centred on its time, or starts
  // or ends at it, at every width. An axis can repeat a text ("12:00 PM" on each of three days,
  // "Jul" in each of two years), so the text alone does not say which tick a label names: its own
  // tick is one with its text at its place, and no two labels shown at one width name the same tick.
  it.each([
    ["72 hours", Array.from({ length: 72 }, (_, i) => Date.UTC(2026, 11, 1, i))],
    ["28 days", Array.from({ length: 28 }, (_, i) => Date.UTC(2026, 2, 2 + i))],
    ["two years of months", Array.from({ length: 24 }, (_, i) => Date.UTC(2025, i, 1))],
  ] as [string, number[]][])("%s", (_, times) => {
    const { container } = render(<LineChart data={times.map((t, i) => ({ time: new Date(t), v: 10 + (i % 7) }))} x="time" />);
    const t0 = times[0];
    const span = times[times.length - 1] - t0;
    const ticks = timeAxis(times, GEOMETRY.md.ticks + 1).ticks.map((t) => ({ text: t.text, at: ((t.time - t0) / span) * 100 }));
    const labels = xLabels(container);
    expect(labels.length).toBeGreaterThan(1);
    const problems: string[] = [];
    for (const tier of [1, 2, 4] as Tier[]) {
      const named = new Set<number>();
      for (const label of shownAt(labels, tier)) {
        const text = label.textContent ?? "";
        const { pos } = placeAt(label, tier);
        const same = ticks.flatMap((t, k) => (t.text === text ? [k] : []));
        // the same tolerance as expect.closeTo(at, 6)
        const own = same.find((k) => !named.has(k) && pos !== undefined && Math.abs(ticks[k].at - pos) < 5e-7);
        if (own !== undefined) {
          named.add(own);
          continue;
        }
        const where = pos === undefined ? "with no place" : `at ${fmt(pos)}%`;
        problems.push(
          same.length
            ? `tier ${tier}: "${text}" ${where} is at none of its own times: "${text}" is at ${same.map((k) => `${fmt(ticks[k].at)}%${named.has(k) ? " (named by another label)" : ""}`).join(", ")}`
            : `tier ${tier}: "${text}" ${where} names no tick`,
        );
      }
    }
    expect(problems).toEqual([]);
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
