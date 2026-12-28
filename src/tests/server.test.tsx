/**
 * @jest-environment node
 */
import { renderToString } from "react-dom/server";
import { AreaChart, BarChart, BarList, ComboChart, DonutChart, FunnelChart, Gauge, Heatmap, LineChart, ScatterChart, SegmentedBar, Sparkline, StatusTracker } from "../index";
import { pages, regions, revenue, visits } from "./data";

// The server sends the finished chart: no measuring, so the markup has every mark.
describe("server rendering", () => {
  it("renders lines, areas and bars with their labels", () => {
    const line = renderToString(<LineChart data={revenue} x="month" />);
    expect(line).toContain('class="vane-chart-line"');
    expect(line).toContain("60K");
    expect(line).toContain("<table");
    const area = renderToString(<AreaChart data={visits} x="day" />);
    expect(area).toMatch(/<path class="vane-chart-area" d="M0,/);
    const bar = renderToString(<BarChart data={visits} x="day" />);
    expect(bar.match(/vane-chart-bar"/g)).toHaveLength(visits.length);
  });

  it("renders the donut, the sparkline and the bar list", () => {
    expect(renderToString(<DonutChart data={regions} />).match(/vane-chart-segment/g)).toHaveLength(regions.length);
    expect(renderToString(<Sparkline data={[1, 2, 3]} />)).toContain("vane-chart-line");
    expect(renderToString(<BarList data={pages} />)).toContain("/pricing");
  });

  it("renders the combo, scatter, funnel, heatmap, gauge, status tracker and segmented bar", () => {
    expect(renderToString(<ComboChart data={revenue} x="month" />)).toContain("vane-chart-line");
    expect(renderToString(<ScatterChart data={revenue} x="thisYear" y="lastYear" />).match(/vane-chart-point"/g)).toHaveLength(revenue.length);
    expect(renderToString(<FunnelChart data={pages} />)).toContain("vane-chart-funnel-share");
    expect(renderToString(<Heatmap data={revenue} y="month" />).match(/vane-chart-cell"/g)).toHaveLength(revenue.length * 2);
    expect(renderToString(<Gauge value={50} />)).toContain('role="meter"');
    expect(renderToString(<StatusTracker data={[{ label: "a", status: "success" }]} />)).toContain("vane-chart-block");
    const split = renderToString(<SegmentedBar data={regions} />);
    expect(split.match(/vane-chart-split-part"/g)).toHaveLength(regions.length);
    expect(split).toContain("flex-grow:48");
  });

  it("writes the same markup on every render, so hydration matches", () => {
    const a = renderToString(<LineChart data={revenue} x="month" />);
    const b = renderToString(<LineChart data={revenue} x="month" />);
    expect(a).toBe(b);
  });

  it("writes the same axis labels and plans on every render, whatever Math.random and the clock say", () => {
    // The browser hydrates the server's labels and the widths at which they change: a label planned
    // differently on the client would be a hydration mismatch, and a different plan per request a
    // page that changes its labels on every load.
    const month = Array.from({ length: 30 }, (_, i) => ({ day: `Dec ${i + 1}`, orders: 40 + ((i * 17) % 23) }));
    const many = Array.from({ length: 200 }, (_, i) => ({ point: `Day ${i + 1}`, load: 50 + (i % 7) }));
    const hourly = Array.from({ length: 72 }, (_, i) => ({ time: new Date(Date.UTC(2026, 11, 1, i)), requests: 300 + ((i * 53) % 170) }));
    const names = ["Enterprise annual plan", "Business monthly plan", "Professional with add-ons"].map((plan, i) => ({ plan, revenue: [48100, 32400, 17800][i] }));
    const columns = Array.from({ length: 24 }, (_, h) => ({ key: `${h}`, label: `${h}:00` }));
    const cells: Record<string, string | number>[] = [{ row: "A", ...Object.fromEntries(columns.map((c, i) => [c.key, i])) }];
    const charts = [
      <BarChart key="bar" data={month} x="day" />,
      <AreaChart key="area" data={many} x="point" />,
      <LineChart key="time" data={hourly} x="time" />,
      <BarChart key="names" data={names} x="plan" lg />,
      <Heatmap key="heatmap" data={cells} y="row" columns={columns} />,
    ];
    const plans = (html: string) => html.match(/--vane-chart-w\d+:[^;"]*/g) ?? [];
    for (const chart of charts) {
      const first = renderToString(chart);
      expect(plans(first).length).toBeGreaterThan(0);
      expect(renderToString(chart)).toBe(first);
      const random = jest.spyOn(Math, "random").mockReturnValue(0.987654);
      const now = jest.spyOn(Date, "now").mockReturnValue(Date.UTC(2031, 5, 15, 12));
      try {
        const other = renderToString(chart);
        expect(plans(other)).toEqual(plans(first));
        expect(other).toBe(first);
      } finally {
        random.mockRestore();
        now.mockRestore();
      }
    }
  });

  it("writes dates in UTC by default, whatever the server's time zone", () => {
    const daily = [0, 1, 2].map((d) => ({ day: new Date(Date.UTC(2026, 2, 1 + d)), n: d }));
    const html = renderToString(<BarChart data={daily} x="day" />);
    expect(html).toContain("Mar 1, 2026");
    expect(html).toContain(">Mar 1<");
  });
});
