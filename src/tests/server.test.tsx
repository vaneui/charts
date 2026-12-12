/**
 * @jest-environment node
 */
import { renderToString } from "react-dom/server";
import { AreaChart, BarChart, BarList, DonutChart, LineChart, Sparkline } from "../index";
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

  it("writes the same markup on every render, so hydration matches", () => {
    const a = renderToString(<LineChart data={revenue} x="month" />);
    const b = renderToString(<LineChart data={revenue} x="month" />);
    expect(a).toBe(b);
  });
});
