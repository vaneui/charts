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

  it("writes dates in UTC by default, whatever the server's time zone", () => {
    const daily = [0, 1, 2].map((d) => ({ day: new Date(Date.UTC(2026, 2, 1 + d)), n: d }));
    const html = renderToString(<BarChart data={daily} x="day" />);
    expect(html).toContain("Mar 1, 2026");
    expect(html).toContain(">Mar 1<");
  });
});
