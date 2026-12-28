import { createRef } from "react";
import { render, screen, within } from "@testing-library/react";
import { AreaChart, BarChart, LineChart } from "../index";
import { profit, revenue, visits } from "./data";
import { fewerWhenWider, readAxis, shownAt } from "./xAxis";

const plot = (container: HTMLElement) => container.querySelector(".vane-chart-plot") as HTMLElement;
const lines = (container: HTMLElement) => Array.from(container.querySelectorAll("path.vane-chart-line"));

describe("LineChart", () => {
  it("draws one line per numeric key, with a legend and an accessible name", () => {
    const { container } = render(<LineChart data={revenue} x="month" />);
    expect(lines(container)).toHaveLength(2);
    expect(container.querySelector(".vane-chart-legend")).toHaveTextContent("This year");
    expect(container.querySelector(".vane-chart-legend")).toHaveTextContent("Last year");
    expect(plot(container)).toHaveAttribute("aria-label", "This year and Last year by month");
  });

  it("puts every value in a hidden data table", () => {
    render(<LineChart data={revenue} x="month" format={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }} />);
    const table = screen.getByRole("table", { name: "This year and Last year by month" });
    expect(within(table).getAllByRole("row")).toHaveLength(revenue.length + 1);
    expect(within(table).getByRole("rowheader", { name: "Jan" })).toBeInTheDocument();
    expect(within(table).getByRole("cell", { name: "$42,000" })).toBeInTheDocument();
  });

  it("follows series: order, labels, colours and dashes", () => {
    const { container } = render(
      <LineChart data={revenue} x="month" series={["lastYear", { key: "thisYear", label: "2026", color: "danger", dashed: true }]} />,
    );
    const [first, second] = lines(container);
    expect(first).toHaveStyle({ stroke: "var(--chart-1)" });
    expect(second).toHaveStyle({ stroke: "var(--chart-danger)" });
    expect(second).toHaveAttribute("stroke-dasharray", "4 4");
    expect(container.querySelector(".vane-chart-legend")).toHaveTextContent("2026");
    expect(container.querySelector('.vane-chart-legend [data-kind="dash"]')).not.toBeNull();
  });

  it("colours a one-series chart with its appearance and shows no legend", () => {
    const { container } = render(<LineChart data={visits} x="day" success />);
    expect(lines(container)[0]).toHaveStyle({ stroke: "var(--chart-success)" });
    expect(container.querySelector(".vane-chart-legend")).toBeNull();
  });

  it("shows a legend for one series with legend, and none with noLegend", () => {
    const { container, rerender } = render(<LineChart data={visits} x="day" legend />);
    expect(container.querySelector(".vane-chart-legend")).not.toBeNull();
    rerender(<LineChart data={revenue} x="month" noLegend />);
    expect(container.querySelector(".vane-chart-legend")).toBeNull();
  });

  it("sizes the plot with the size props and the height prop", () => {
    const { container, rerender } = render(<LineChart data={visits} x="day" />);
    expect(plot(container)).toHaveStyle({ height: "192px" });
    rerender(<LineChart data={visits} x="day" xs />);
    expect(plot(container)).toHaveStyle({ height: "96px" });
    rerender(<LineChart data={visits} x="day" xl />);
    expect(plot(container)).toHaveStyle({ height: "320px" });
    expect(lines(container)[0]).toHaveAttribute("stroke-width", "3");
    rerender(<LineChart data={visits} x="day" height={150} />);
    expect(plot(container)).toHaveStyle({ height: "150px" });
  });

  it("draws the chosen curve", () => {
    const { container, rerender } = render(<LineChart data={visits} x="day" />);
    expect(lines(container)[0].getAttribute("d")).toContain("C");
    rerender(<LineChart data={visits} x="day" curveLinear />);
    expect(lines(container)[0].getAttribute("d")).not.toMatch(/[CHV]/);
    rerender(<LineChart data={visits} x="day" curveStep />);
    expect(lines(container)[0].getAttribute("d")).toMatch(/H.*V/);
  });

  it("leaves a gap where a value is missing", () => {
    const data = [{ d: "a", v: 1 }, { d: "b", v: 2 }, { d: "c", v: null }, { d: "e", v: 3 }, { d: "f", v: 4 }];
    const { container } = render(<LineChart data={data} x="d" series={["v"]} />);
    expect(lines(container)).toHaveLength(2);
    expect(screen.getByRole("cell", { name: "No data" })).toBeInTheDocument();
  });

  it("hides the grid and the axes with their toggles", () => {
    const { container } = render(<LineChart data={visits} x="day" noGrid noXAxis noYAxis />);
    expect(container.querySelector(".vane-chart-grid")).toBeNull();
    expect(container.querySelector(".vane-chart-x")).toBeNull();
    expect(container.querySelector(".vane-chart-y")).toBeNull();
  });

  it("writes axis labels compact from 10,000 and in the given locale", () => {
    const { container, rerender } = render(<LineChart data={revenue} x="month" />);
    const ticks = () => Array.from(container.querySelectorAll(".vane-chart-tick")).map((t) => t.textContent);
    expect(ticks()).toContain("60K");
    rerender(<LineChart data={[{ m: "a", v: 1500.5 }, { m: "b", v: 2500.5 }]} x="m" locale="de-DE" format={{ maximumFractionDigits: 1 }} />);
    expect(screen.getByRole("cell", { name: "1.500,5" })).toBeInTheDocument();
  });

  it("draws dots and reference lines", () => {
    const { container } = render(<LineChart data={visits} x="day" dots referenceLines={[{ y: 160, label: "Target" }]} />);
    expect(container.querySelectorAll(".vane-chart-dot")).toHaveLength(visits.length);
    expect(container.querySelector(".vane-chart-ref")).toHaveTextContent("Target 160");
  });

  it("hides category labels evenly on narrow plots, more on narrower ones, and keeps the first", () => {
    // twelve short names, M11 among them, fit a wide plot side by side: it shows each
    const data = Array.from({ length: 12 }, (_, i) => ({ m: `M${i}`, v: i }));
    const names = data.map((d) => d.m);
    const { container } = render(<LineChart data={data} x="m" />);
    const axis = readAxis(container);
    expect(axis.problems).toEqual([]);
    const at = (width: number) => shownAt(axis, width).map((p) => names.indexOf(p.slot.text));
    expect(at(600)).toEqual(names.map((_, i) => i));
    const mid = at(300);
    const narrow = at(150);
    expect(mid[0]).toBe(0);
    expect(narrow[0]).toBe(0);
    expect(mid.length).toBeLessThan(12);
    expect(narrow.length).toBeLessThan(mid.length);
    for (const shown of [mid, narrow]) for (let i = 2; i < shown.length; i++) expect(shown[i] - shown[i - 1]).toBe(shown[1] - shown[0]);
    // and at no width does a narrower plot show more
    expect(fewerWhenWider(axis)).toEqual([]);
  });

  it("passes HTML attributes and the ref to the figure", () => {
    const ref = createRef<HTMLElement>();
    const { container } = render(<LineChart ref={ref} data={visits} x="day" id="visits" className="mine" data-testid="chart" />);
    const figure = container.querySelector("figure");
    expect(ref.current).toBe(figure);
    expect(figure).toHaveAttribute("id", "visits");
    expect(figure).toHaveClass("vane-chart", "mine");
    expect(figure).toHaveAttribute("data-testid", "chart");
  });

  it("renders an empty frame for no data", () => {
    const { container } = render(<LineChart data={[] as { m: string; v: number }[]} x="m" />);
    expect(lines(container)).toHaveLength(0);
    expect(plot(container)).toHaveAttribute("role", "img");
  });
});

describe("AreaChart", () => {
  it("fills under each line with a gradient", () => {
    const { container } = render(<AreaChart data={visits} x="day" />);
    const area = container.querySelector("path.vane-chart-area") as SVGPathElement;
    expect(area.getAttribute("fill")).toMatch(/^url\(#vc.+-0\)$/);
    expect(area.getAttribute("d")).toMatch(/ Z$/);
    expect(container.querySelectorAll("linearGradient stop")[1]).toHaveStyle({ stopOpacity: "0.02" });
  });

  it("starts the value axis at zero", () => {
    const { container } = render(<AreaChart data={visits} x="day" />);
    const ticks = Array.from(container.querySelectorAll(".vane-chart-tick")).map((t) => t.textContent);
    expect(ticks[ticks.length - 1]).toBe("0");
  });

  it("stacks series so the top line is the total", () => {
    const data = [
      { m: "a", x1: 10, x2: 20 },
      { m: "b", x1: 10, x2: 20 },
    ];
    const { container } = render(<AreaChart data={data} x="m" stacked curveLinear noYAxis />);
    const [, top] = lines(container);
    // 30 of a 0..30 axis sits at the top of the plot.
    expect(top.getAttribute("d")).toBe("M0,0 L100,0");
  });

  it("uses a flat fill with noGradient", () => {
    const { container } = render(<AreaChart data={visits} x="day" noGradient />);
    const stops = container.querySelectorAll("linearGradient stop");
    expect(stops[0]).toHaveStyle({ stopOpacity: "0.14" });
    expect(stops[1]).toHaveStyle({ stopOpacity: "0.14" });
  });
});

describe("BarChart", () => {
  const bars = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLElement>(".vane-chart-bar"));
  // jsdom keeps a bare 0 as written; the browser reads it as 0px.
  const corners = (el: HTMLElement) => el.style.borderRadius.replace(/(^|\s)0(?=\s|$)/g, "$10px");
  // A rounded corner follows --br-scale like the @vaneui/ui corners around the chart.
  const r = (px: number) => `calc(${px}px * var(--br-scale, 1))`;

  it("draws a bar per value, grouped side by side", () => {
    const { container } = render(<BarChart data={revenue} x="month" />);
    expect(bars(container)).toHaveLength(revenue.length * 2);
    // The geometry itself is checked in the browser (e2e): jsdom cannot parse the calc().
    expect(bars(container)[0].style.left).not.toBe(bars(container)[1].style.left);
  });

  it("rounds only the data end, by the shape props", () => {
    const { container, rerender } = render(<BarChart data={visits} x="day" />);
    expect(corners(bars(container)[0])).toBe(`${r(4)} ${r(4)} 0px 0px`);
    rerender(<BarChart data={visits} x="day" pill />);
    expect(corners(bars(container)[0])).toBe("999px 999px 0px 0px");
    rerender(<BarChart data={visits} x="day" sharp />);
    expect(corners(bars(container)[0])).toBe("0px 0px 0px 0px");
    rerender(<BarChart data={visits} x="day" lg />);
    expect(corners(bars(container)[0])).toBe(`${r(5)} ${r(5)} 0px 0px`);
  });

  it("stacks gains above zero and losses below it, with a gap between parts", () => {
    const { container } = render(<BarChart data={profit} x="quarter" stacked />);
    const [gain, loss] = bars(container);
    expect(corners(gain)).toBe(`${r(4)} ${r(4)} 0px 0px`);
    expect(corners(loss)).toBe(`0px 0px ${r(4)} ${r(4)}`);
    expect(loss.style.width).toBe(gain.style.width);
    const ticks = Array.from(container.querySelectorAll(".vane-chart-tick")).map((t) => t.textContent);
    expect(ticks).toContain("-20");
  });

  it("separates stacked parts on the same side by 2px and rounds only the outer one", () => {
    const data = [{ m: "a", one: 10, two: 10 }];
    const { container } = render(<BarChart data={data} x="m" stacked />);
    const [inner, outer] = bars(container);
    expect(corners(inner)).toBe("0px 0px 0px 0px");
    expect(outer.style.height).toContain("- 2px");
    expect(corners(outer)).toBe(`${r(4)} ${r(4)} 0px 0px`);
  });

  it("dims every bar but the highlighted one", () => {
    const { container } = render(<BarChart data={visits} x="day" highlight={2} />);
    const dimmed = bars(container).map((b) => b.hasAttribute("data-dim"));
    expect(dimmed).toEqual([true, true, false, true]);
    // A muted step that keeps 3:1 on the card, not a tint that fades into it.
    expect(bars(container)[0].style.background).toContain("var(--chart-muted)");
    expect(bars(container)[0].style.background).not.toContain("transparent");
  });

  it("runs bars left to right with horizontal, categories down the side", () => {
    const { container } = render(<BarChart data={visits} x="day" horizontal />);
    const bar = bars(container)[0];
    expect(bar.style.left).toBe("0%");
    expect(corners(bar)).toBe(`0px ${r(4)} ${r(4)} 0px`);
    const rows = Array.from(container.querySelectorAll(".vane-chart-tick")).map((t) => t.textContent);
    expect(rows).toEqual(["Mon", "Tue", "Wed", "Thu"]);
    expect(container.querySelector(".vane-chart-grid line")).toHaveAttribute("y1", "0");
  });

  it("colours a one-series chart with its appearance", () => {
    const { container } = render(<BarChart data={visits} x="day" warning />);
    expect(bars(container)[0].style.background).toBe("var(--chart-warning)");
  });

  it("draws a reference line across the bars", () => {
    const { container } = render(<BarChart data={visits} x="day" referenceLines={[{ y: 200, label: "Goal" }]} />);
    expect(container.querySelector(".vane-chart-ref")).toHaveTextContent("Goal 200");
  });
});
