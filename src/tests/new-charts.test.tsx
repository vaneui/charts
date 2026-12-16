import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ComboChart, FunnelChart, Gauge, Heatmap, ScatterChart, StatusTracker } from "../index";
import { revenue } from "./data";

const plotOf = (container: HTMLElement) => container.querySelector(".vane-chart-plot") as HTMLElement;
const tooltip = (container: HTMLElement) => container.querySelector(".vane-chart-tooltip");
const live = (container: HTMLElement) => container.querySelector('[aria-live="polite"]') as HTMLElement;
const xLabels = (container: HTMLElement) => Array.from(container.querySelectorAll(".vane-chart-xlabel")).map((t) => t.textContent);

function sizePlot(el: HTMLElement, width = 400, height = 200) {
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width, height, right: width, bottom: height, x: 0, y: 0, toJSON: () => ({}) });
}

const cities = [
  { city: "Lisbon", income: 21, rent: 1100, people: 0.55, region: "Europe" },
  { city: "Berlin", income: 34, rent: 1350, people: 3.7, region: "Europe" },
  { city: "Austin", income: 52, rent: 1750, people: 0.97, region: "Americas" },
  { city: "Lima", income: 9, rent: 450, people: 10, region: "Americas" },
  { city: "Seoul", income: 36, rent: 1000, people: 9.4, region: "Asia" },
];

const steps = [
  { label: "Visited", value: 12400 },
  { label: "Signed up", value: 3100 },
  { label: "Activated", value: 1850 },
  { label: "Paid", value: 420 },
];

const grid = [
  { day: "Mon", am: 0, pm: 10 },
  { day: "Tue", am: 5, pm: null },
];

const days = [
  { label: "Nov 1", status: "success" as const },
  { label: "Nov 2", status: "success" as const },
  { label: "Nov 3", status: "danger" as const, note: "Outage, 14 minutes" },
  { label: "Nov 4", status: "warning" as const },
];

describe("ComboChart", () => {
  it("draws every number key but the last as bars and the last as a line", () => {
    const { container } = render(<ComboChart data={revenue} x="month" />);
    expect(container.querySelectorAll(".vane-chart-bar")).toHaveLength(revenue.length);
    expect(container.querySelectorAll(".vane-chart-line")).toHaveLength(1);
    const keys = Array.from(container.querySelectorAll(".vane-chart-legend .vane-chart-key")).map((k) => k.getAttribute("data-kind"));
    expect(keys).toEqual(["square", "line"]);
  });

  it("takes the bars and lines it is given, dashed lines and dots too", () => {
    const { container } = render(<ComboChart data={revenue} x="month" lines={[{ key: "lastYear", dashed: true }]} dots />);
    expect(container.querySelectorAll(".vane-chart-bar")).toHaveLength(revenue.length);
    expect(container.querySelector(".vane-chart-line")).toHaveAttribute("stroke-dasharray", "4 4");
    expect(container.querySelectorAll(".vane-chart-dot")).toHaveLength(revenue.length);
    const kinds = Array.from(container.querySelectorAll(".vane-chart-legend .vane-chart-key")).map((k) => k.getAttribute("data-kind"));
    expect(kinds).toEqual(["square", "dash"]);
  });

  it("draws only the bars it is given and the rest as lines", () => {
    const { container } = render(<ComboChart data={revenue} x="month" bars={["lastYear"]} />);
    expect(container.querySelectorAll(".vane-chart-bar")).toHaveLength(revenue.length);
    expect(container.querySelectorAll(".vane-chart-line")).toHaveLength(1);
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Month", "Last year", "This year"]);
  });

  it("reads both series at a point, with a line key for the line", async () => {
    const user = userEvent.setup();
    const { container } = render(<ComboChart data={revenue} x="month" />);
    await user.tab();
    expect(live(container)).toHaveTextContent("Jan: This year 42,000, Last year 38,000");
    expect(Array.from(tooltip(container)!.querySelectorAll(".vane-chart-key")).map((k) => k.getAttribute("data-kind"))).toEqual(["square", "line"]);
    expect(container.querySelectorAll(".vane-chart-dot[data-active]")).toHaveLength(1);
  });

  it("names the series of a clicked bar", () => {
    const onValueClick = jest.fn();
    const { container } = render(<ComboChart data={revenue} x="month" onValueClick={onValueClick} />);
    sizePlot(plotOf(container));
    fireEvent.pointerMove(plotOf(container), { clientX: 10, clientY: 50 });
    fireEvent.click(container.querySelector(".vane-chart-bar")!);
    expect(onValueClick).toHaveBeenCalledWith({ index: 0, row: revenue[0], label: "Jan", series: "thisYear" });
  });
});

describe("ScatterChart", () => {
  it("draws a point per row, coloured by group, with a legend and a table", () => {
    const { container } = render(<ScatterChart data={cities} x="income" y="rent" group="region" label="city" />);
    const points = container.querySelectorAll<HTMLElement>(".vane-chart-point");
    expect(points).toHaveLength(cities.length);
    expect(new Set(Array.from(points).map((p) => p.style.background))).toEqual(new Set(["var(--chart-1)", "var(--chart-2)", "var(--chart-3)"]));
    expect(container.querySelectorAll(".vane-chart-legend-item")).toHaveLength(3);
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["City", "Region", "Income", "Rent"]);
    expect(screen.getAllByRole("row")).toHaveLength(cities.length + 1);
    expect(plotOf(container)).toHaveAccessibleName("Rent by income");
  });

  it("keeps an axis of positive values at zero or above", () => {
    const { container } = render(<ScatterChart data={cities} x="income" y="rent" />);
    expect(xLabels(container)[0]).toBe("0");
    for (const label of xLabels(container)) expect(label).not.toMatch(/^-/);
  });

  it("marks every 2nd value label from the left to hide on a narrow chart, whatever their count", () => {
    const { container } = render(<ScatterChart data={cities} x="income" y="rent" />);
    const labels = Array.from(container.querySelectorAll<HTMLElement>(".vane-chart-xlabel"));
    expect(labels.length).toBeGreaterThan(2);
    expect(labels.map((l) => l.dataset.thin ?? "")).toEqual(["", "2", "4", "2", "", "2", "4", "2", ""].slice(0, labels.length));
    expect(labels.filter((l) => l.dataset.thin).every((l) => l.hasAttribute("data-value"))).toBe(true);
  });

  it("sizes bubbles by area, up to five dots wide", () => {
    const { container } = render(<ScatterChart data={cities} x="income" y="rent" size="people" />);
    const widths = Array.from(container.querySelectorAll<HTMLElement>(".vane-chart-point")).map((p) => parseFloat(p.style.width));
    expect(Math.max(...widths)).toBe(40);
    expect(Math.min(...widths)).toBeCloseTo(Math.sqrt(0.055) * 40, 1);
    // Larger bubbles first, so small ones stay on top.
    expect(widths).toEqual([...widths].sort((a, b) => b - a));
  });

  it("shows the point under the pointer and none far from every point", () => {
    const onValueClick = jest.fn();
    const { container } = render(<ScatterChart data={cities} x="income" y="rent" label="city" onValueClick={onValueClick} />);
    const plot = plotOf(container);
    sizePlot(plot);
    // Lima: income 9 on 0..60, rent 450 on 0..2000.
    fireEvent.pointerMove(plot, { clientX: 400 * 0.15 + 3, clientY: 200 * 0.775 - 2 });
    expect(tooltip(container)).toHaveTextContent("Lima");
    expect(tooltip(container)).toHaveTextContent("450");
    fireEvent.click(plot);
    expect(onValueClick).toHaveBeenCalledWith({ index: 3, row: cities[3], label: "Lima" });
    fireEvent.pointerMove(plot, { clientX: 395, clientY: 195 });
    expect(tooltip(container)).toBeNull();
  });

  it("moves from point to point by x with the keys", async () => {
    const user = userEvent.setup();
    const { container } = render(<ScatterChart data={cities} x="income" y="rent" label="city" />);
    await user.tab();
    expect(live(container)).toHaveTextContent("Lima: Income 9, Rent 450");
    await user.keyboard("{ArrowRight}");
    expect(live(container)).toHaveTextContent("Lisbon");
  });

  it("writes bubble sizes as plain numbers, or with sizeFormat, never with the y format", async () => {
    const user = userEvent.setup();
    const usd = { style: "currency", currency: "USD", maximumFractionDigits: 0 } as const;
    const { container, rerender } = render(<ScatterChart data={cities} x="income" y="rent" size="people" label="city" format={usd} />);
    await user.tab();
    expect(live(container)).toHaveTextContent("Lima: Income 9, Rent $450, People 10");
    expect(tooltip(container)).toHaveTextContent("People10");
    expect(screen.getAllByRole("row")[1]).toHaveTextContent("Lisbon21$1,1000.55");
    rerender(<ScatterChart data={cities} x="income" y="rent" size="people" label="city" format={usd} sizeFormat={(v) => `${v}M`} />);
    await user.keyboard("{ArrowRight}");
    expect(live(container)).toHaveTextContent("Lisbon: Income 21, Rent $1,100, People 0.55M");
    expect(tooltip(container)).toHaveTextContent("People0.55M");
    expect(screen.getAllByRole("row")[1]).toHaveTextContent("Lisbon21$1,1000.55M");
  });

  it("names x, y and size with { key, label }, in the tooltip, live region, table and accessible name", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <ScatterChart
        data={cities}
        x={{ key: "income", label: "Median income (k)" }}
        y={{ key: "rent", label: "MRR" }}
        size={{ key: "people", label: "Weekly active seats" }}
        label="city"
      />,
    );
    expect(plotOf(container)).toHaveAccessibleName("MRR by Median income (k)");
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["City", "Median income (k)", "MRR", "Weekly active seats"]);
    await user.tab();
    expect(live(container)).toHaveTextContent("Lima: Median income (k) 9, MRR 450, Weekly active seats 10");
    expect(tooltip(container)).toHaveTextContent("Median income (k)9MRR450Weekly active seats10");
    // A key in words keeps its lower-cased form after "by"; a key and a label mix freely.
    const { container: mixed } = render(<ScatterChart data={cities} x="income" y={{ key: "rent", label: "MRR" }} />);
    expect(plotOf(mixed)).toHaveAccessibleName("MRR by income");
  });

  it("hides a group with the toggling legend and leaves out non-positive values on a log scale", async () => {
    const user = userEvent.setup();
    const { container, rerender } = render(<ScatterChart data={cities} x="income" y="rent" group="region" legendToggle />);
    await user.click(screen.getByRole("button", { name: "Asia" }));
    expect(container.querySelectorAll(".vane-chart-point")).toHaveLength(cities.length - 1);
    rerender(<ScatterChart data={[...cities, { city: "Zero", income: 5, rent: 0, people: 1, region: "Asia" }]} x="income" y="rent" logScale />);
    expect(container.querySelectorAll(".vane-chart-point")).toHaveLength(cities.length);
  });

  it("names an empty chart and draws nothing", () => {
    const { container } = render(<ScatterChart data={[]} x={"a" as never} y={"b" as never} />);
    expect(container.querySelector(".vane-chart-point")).toBeNull();
    expect(screen.getByRole("img", { name: "No data" })).toBeInTheDocument();
  });
});

describe("FunnelChart", () => {
  it("writes each step's share of the first above its bar, with the step before behind it", () => {
    const { container } = render(<FunnelChart data={steps} />);
    expect(Array.from(container.querySelectorAll(".vane-chart-funnel-share")).map((s) => s.textContent)).toEqual(["100%", "25%", "14.9%", "3.4%"]);
    expect(container.querySelectorAll(".vane-chart-funnel-ghost")).toHaveLength(3);
    const first = container.querySelector(".vane-chart-bar:not(.vane-chart-funnel-ghost)") as HTMLElement;
    expect(parseFloat(first.style.top)).toBeCloseTo(18);
    expect(Array.from(container.querySelectorAll(".vane-chart-funnel-steps > *")).map((s) => s.textContent)).toEqual(steps.map((s) => s.label));
  });

  it("reads value, share and conversion, and puts them in the table", async () => {
    const user = userEvent.setup();
    const { container } = render(<FunnelChart data={steps} />);
    expect(plotOf(container)).toHaveAccessibleName("Visited, Signed up, Activated and Paid: steps of a funnel");
    await user.tab();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(live(container)).toHaveTextContent("Activated: Value 1,850, Share 14.9%, From the step before 59.7%");
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Step", "Value", "Share", "From the step before"]);
    expect(screen.getAllByRole("row")[1]).toHaveTextContent("Visited12,400100%");
  });

  it("gives the clicked step and follows the shape and appearance", () => {
    const onValueClick = jest.fn();
    const { container } = render(<FunnelChart data={steps} onValueClick={onValueClick} pill success />);
    sizePlot(plotOf(container));
    fireEvent.pointerMove(plotOf(container), { clientX: 390, clientY: 150 });
    fireEvent.click(plotOf(container));
    expect(onValueClick).toHaveBeenCalledWith({ index: 3, row: steps[3], label: "Paid" });
    const bar = container.querySelector(".vane-chart-bar:not(.vane-chart-funnel-ghost)") as HTMLElement;
    expect(bar.style.borderRadius).toBe("999px 999px 0 0");
    expect(bar.style.background).toBe("var(--chart-success)");
  });

  it("survives no data and steps with no value", () => {
    const { container, rerender } = render(<FunnelChart data={[]} />);
    expect(screen.getByRole("img", { name: "No data" })).toBeInTheDocument();
    rerender(<FunnelChart data={[{ label: "A", value: 0 }, { label: "B", value: NaN }]} noXAxis />);
    expect(container.querySelectorAll(".vane-chart-bar")).toHaveLength(0);
    expect(container.querySelector(".vane-chart-funnel-steps")).toBeNull();
  });
});

describe("Heatmap", () => {
  it("draws a cell per value, shaded from light to the full colour", () => {
    const { container } = render(<Heatmap data={grid} y="day" />);
    const cells = Array.from(container.querySelectorAll<HTMLElement>(".vane-chart-cell"));
    expect(cells).toHaveLength(4);
    expect(cells[0].style.background).toContain("10%");
    expect(cells[1].style.background).toContain("100%");
    expect(cells[2].style.background).toContain("55%");
    expect(cells[3]).toHaveAttribute("data-empty");
    expect(cells[3].style.background).toBe("var(--vane-chart-empty)");
    expect(xLabels(container)).toEqual(["Am", "Pm"]);
    expect(Array.from(container.querySelectorAll(".vane-chart-tick")).map((t) => t.textContent)).toEqual(["Mon", "Tue"]);
    expect(container.querySelector(".vane-chart-scale")).toHaveTextContent("010");
  });

  it("moves by row with up and down", async () => {
    const user = userEvent.setup();
    const { container } = render(<Heatmap data={grid} y="day" />);
    expect(plotOf(container)).toHaveAccessibleName("Values by day, from Am to Pm");
    await user.tab();
    expect(live(container)).toHaveTextContent("Mon, Am: 0");
    await user.keyboard("{ArrowDown}");
    expect(live(container)).toHaveTextContent("Tue, Am: 5");
    await user.keyboard("{ArrowDown}");
    expect(live(container)).toHaveTextContent("Tue, Am: 5");
    await user.keyboard("{ArrowRight}");
    expect(live(container)).toHaveTextContent("Tue, Pm: No data");
    await user.keyboard("{ArrowUp}");
    expect(live(container)).toHaveTextContent("Mon, Pm: 10");
    expect(container.querySelector(".vane-chart-cell[data-active]")).toBe(container.querySelectorAll(".vane-chart-cell")[1]);
  });

  it("finds the cell under the pointer and gives its column on a click", () => {
    const onValueClick = jest.fn();
    const { container } = render(<Heatmap data={grid} y="day" onValueClick={onValueClick} />);
    const plot = plotOf(container);
    sizePlot(plot);
    fireEvent.pointerMove(plot, { clientX: 300, clientY: 50 });
    expect(tooltip(container)).toHaveTextContent("Mon");
    expect(tooltip(container)).toHaveTextContent("Pm");
    fireEvent.click(plot);
    expect(onValueClick).toHaveBeenCalledWith({ index: 0, row: grid[0], label: "Mon", series: "pm" });
    fireEvent.pointerMove(plot, { clientX: 500, clientY: 50 });
    expect(tooltip(container)).toBeNull();
  });

  it("takes columns with labels, a range, and a height", () => {
    const { container } = render(<Heatmap data={grid} y="day" columns={[{ key: "pm", label: "Evening" }]} min={0} max={20} height={100} noLegend />);
    expect(xLabels(container)).toEqual(["Evening"]);
    expect(container.querySelector<HTMLElement>(".vane-chart-cell")!.style.background).toContain("55%");
    expect(plotOf(container).style.height).toBe("100px");
    expect(container.querySelector(".vane-chart-scale")).toBeNull();
  });

  it("gives the rows the size's height and renders the table", () => {
    const { container } = render(<Heatmap data={grid} y="day" lg />);
    expect(plotOf(container).style.height).toBe("64px");
    expect(screen.getAllByRole("row")[2]).toHaveTextContent("Tue5No data");
  });
});

describe("Gauge", () => {
  it("is a meter with its value, range and name", () => {
    render(<Gauge value={72} aria-label="Storage used" />);
    const meter = screen.getByRole("meter", { name: "Storage used" });
    expect(meter).toHaveAttribute("aria-valuenow", "72");
    expect(meter).toHaveAttribute("aria-valuemin", "0");
    expect(meter).toHaveAttribute("aria-valuemax", "100");
    expect(meter).toHaveAttribute("aria-valuetext", "72");
    expect(meter).toHaveTextContent("72");
  });

  it("fills the arc to the value's share of the range, within its ends", () => {
    const { container, rerender } = render(<Gauge value={3} min={1} max={5} />);
    const value = () => container.querySelector(".vane-chart-gauge-value");
    expect(value()).toHaveAttribute("stroke-dasharray", "50 100");
    rerender(<Gauge value={150} />);
    expect(value()).toHaveAttribute("stroke-dasharray", "100 100");
    rerender(<Gauge value={-4} />);
    expect(value()).toBeNull();
    rerender(<Gauge value={5} max={-1} />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuemax", "100");
  });

  it("writes the ends and the value in the format, or shows children", () => {
    const { container, rerender } = render(<Gauge value={0.42} max={1} format={{ style: "percent" }} />);
    expect(container.querySelector(".vane-chart-gauge-labels")).toHaveTextContent("0%100%");
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "42%");
    rerender(<Gauge value={0.42} max={1} noLabels>
      <span>Good</span>
    </Gauge>);
    expect(container.querySelector(".vane-chart-gauge-labels")).toBeNull();
    expect(screen.getByRole("meter")).toHaveTextContent("Good");
  });

  it("follows the size, appearance and shape", () => {
    const { container } = render(<Gauge value={50} lg success sharp />);
    expect(container.querySelector("svg")).toHaveAttribute("width", "230");
    expect((container.querySelector(".vane-chart-gauge-value") as SVGElement).style.stroke).toBe("var(--chart-success)");
    expect(container.querySelector(".vane-chart-gauge-value")).toHaveAttribute("stroke-linecap", "butt");
    expect(screen.getByRole("meter")).toHaveAccessibleName("Value");
  });
});

describe("StatusTracker", () => {
  it("draws a block per period in its state's colour and counts the states in its name", () => {
    const { container } = render(<StatusTracker data={days} />);
    const blocks = Array.from(container.querySelectorAll<HTMLElement>(".vane-chart-block"));
    expect(blocks.map((b) => b.getAttribute("data-status"))).toEqual(["success", "success", "danger", "warning"]);
    expect(blocks[2].style.background).toBe("var(--chart-danger)");
    expect(plotOf(container)).toHaveAccessibleName("2 Operational, 1 Degraded, 1 Outage");
    expect(container.querySelector(".vane-chart-tracker-labels")).toHaveTextContent("Nov 1Nov 4");
  });

  it("reads each period's note or state, and lists them in the table", async () => {
    const user = userEvent.setup();
    const { container } = render(<StatusTracker data={days} />);
    await user.tab();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(live(container)).toHaveTextContent("Nov 3: Outage, 14 minutes");
    expect(tooltip(container)).toHaveTextContent("Outage, 14 minutes");
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Period", "Status"]);
    expect(screen.getAllByRole("row")[4]).toHaveTextContent("Nov 4Degraded");
  });

  it("translates the state names and treats an unknown state as no data", () => {
    const { container } = render(
      <StatusTracker data={[...days, { label: "Nov 5", status: "maybe" as never }]} strings={{ success: "OK", neutral: "Keine Daten", period: "Tag" }} noXAxis />,
    );
    expect(plotOf(container)).toHaveAccessibleName("2 OK, 1 Degraded, 1 Outage, 1 Keine Daten");
    expect(container.querySelectorAll(".vane-chart-block")[4]).toHaveAttribute("data-status", "neutral");
    expect(container.querySelector(".vane-chart-tracker-labels")).toBeNull();
    expect(screen.getAllByRole("columnheader")[0]).toHaveTextContent("Tag");
  });

  it("gives the clicked block and renders a custom card", () => {
    const onValueClick = jest.fn();
    const { container } = render(
      <StatusTracker data={days} onValueClick={onValueClick} renderTooltip={({ row }) => <b>{`${row.label} ${row.status}`}</b>} />,
    );
    sizePlot(plotOf(container));
    fireEvent.pointerMove(plotOf(container), { clientX: 250, clientY: 10 });
    expect(tooltip(container)).toHaveTextContent("Nov 3 danger");
    fireEvent.click(plotOf(container));
    expect(onValueClick).toHaveBeenCalledWith({ index: 2, row: days[2], label: "Nov 3" });
  });

  it("is a static picture with noTooltip and names an empty tracker", () => {
    const { container, rerender } = render(<StatusTracker data={days} noTooltip pill />);
    expect(plotOf(container)).toHaveAttribute("role", "img");
    expect(container.querySelector<HTMLElement>(".vane-chart-block")!.style.borderRadius).toBe("999px");
    rerender(<StatusTracker data={[]} />);
    expect(screen.getByRole("img", { name: "No data" })).toBeInTheDocument();
  });

  it("keeps the gap of a long tracker to 1px", () => {
    const long = Array.from({ length: 90 }, (_, i) => ({ label: `${i}`, status: "success" as const }));
    const { container } = render(<StatusTracker data={long} />);
    expect(plotOf(container).style.columnGap).toBe("1px");
    act(() => {});
  });
});
