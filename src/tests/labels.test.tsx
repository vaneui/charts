import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { AreaChart, BarChart, ComboChart, Heatmap, LineChart } from "../index";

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

  it("the first and last day of a month of bars start and end at the plot's edges when they need the room", () => {
    const { container } = render(<BarChart data={month} x="day" />);
    const labels = xLabels(container);
    const first = placeAt(labels[0], 1);
    expect(first).toMatchObject({ pos: 0, align: "start" });
    const last = shownAt(labels, 4).at(-1)!;
    expect(["centre", "end"]).toContain(placeAt(last, 4).align);
  });

  it("a long name keeps the room up to its neighbours and no more", () => {
    const { container } = render(<BarChart data={plans} x="plan" />);
    for (const span of spans(xLabels(container), 1)) expect(span.room).toBeLessThan(100);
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
