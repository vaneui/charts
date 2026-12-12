import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AreaChart, BarChart, BarList, ComboChart, DonutChart, Gauge, LineChart, Sparkline } from "../index";
import { logScale, timeAxis, toTime } from "../core";
import { profit, regions, revenue, visits } from "./data";

const plotOf = (container: HTMLElement) => container.querySelector(".vane-chart-plot") as HTMLElement;
const tooltip = (container: HTMLElement) => container.querySelector(".vane-chart-tooltip");
const ticks = (container: HTMLElement) => Array.from(container.querySelectorAll(".vane-chart-tick")).map((t) => t.textContent);
const xLabels = (container: HTMLElement) => Array.from(container.querySelectorAll(".vane-chart-xlabel")).map((t) => t.textContent);
/** Intl writes a narrow no-break space before AM and PM in some releases. */
const plain = (s: string | null | undefined) => (s ?? "").replace(/\s/g, " ");
const utc = (y: number, m: number, d: number, h = 0) => Date.UTC(y, m - 1, d, h);

describe("time axis ticks", () => {
  it("puts days on round weeks and titles them with the year", () => {
    const days = Array.from({ length: 28 }, (_, i) => utc(2026, 3, 2 + i));
    const axis = timeAxis(days, 6);
    expect(axis.ticks.map((t) => t.text)).toEqual(["Mar 2", "Mar 9", "Mar 16", "Mar 23"]);
    expect(axis.title(days[0])).toBe("Mar 2, 2026");
    expect(axis.label(days[0])).toBe("Mar 2");
  });

  it("writes the year on the January tick of a monthly axis", () => {
    const months = Array.from({ length: 12 }, (_, i) => Date.UTC(2025, 6 + i, 1));
    const axis = timeAxis(months, 6);
    expect(axis.ticks.map((t) => t.text)).toEqual(["Jul", "Oct", "2026", "Apr"]);
    expect(axis.title(months[0])).toBe("Jul 2025");
    expect(axis.label(months[6])).toBe("2026");
  });

  it("writes years, and clock times with the date at midnight", () => {
    const years = Array.from({ length: 9 }, (_, i) => Date.UTC(2016 + i, 0, 1));
    expect(timeAxis(years, 6).ticks.map((t) => t.text)).toEqual(["2016", "2018", "2020", "2022", "2024"]);
    const hours = Array.from({ length: 24 }, (_, i) => utc(2026, 3, 1, i));
    expect(timeAxis(hours, 6).ticks.map((t) => plain(t.text))).toEqual(["Mar 1", "6:00 AM", "12:00 PM", "6:00 PM"]);
    expect(plain(timeAxis(hours, 6).title(hours[1]))).toBe("Mar 1, 2026, 1:00 AM");
  });

  it("reads the times in the given time zone", () => {
    // Midnight in New York is 5 AM in UTC in January.
    const days = Array.from({ length: 7 }, (_, i) => utc(2026, 1, 1 + i, 5));
    expect(timeAxis(days, 6, "en-US", "America/New_York").label(days[0])).toBe("Jan 1");
    expect(plain(timeAxis(days, 6).label(days[0]))).toBe("5:00 AM");
  });

  it("gives one tick to a single time and none to no times", () => {
    expect(timeAxis([utc(2026, 3, 1)], 6).ticks.map((t) => t.text)).toEqual(["Mar 1"]);
    expect(timeAxis([], 6).ticks).toEqual([]);
  });

  it("reads dates, and ISO strings and numbers only when asked", () => {
    expect(toTime(new Date(utc(2026, 3, 1)), false)).toBe(utc(2026, 3, 1));
    expect(toTime(new Date(NaN), true)).toBeNull();
    expect(toTime("2026-03-01", false)).toBeNull();
    expect(toTime("2026-03-01", true)).toBe(utc(2026, 3, 1));
    expect(toTime("soon", true)).toBeNull();
    expect(toTime(5, true)).toBe(5);
    expect(toTime(Infinity, true)).toBeNull();
    expect(toTime({}, true)).toBeNull();
  });
});

describe("log scale", () => {
  it("steps by powers of ten, with 2 and 5 between them over a short range", () => {
    const s = logScale(12, 95);
    expect(s.ticks).toEqual([100, 50, 20, 10]);
    expect(s.pos(100)).toBe(0);
    expect(s.pos(10)).toBe(100);
    expect(s.shows(0)).toBe(false);
    expect(logScale(3, 41000).ticks).toEqual([100000, 10000, 1000, 100, 10, 1]);
  });

  it("survives values at or below zero", () => {
    expect(logScale(0, 50).ticks.length).toBeGreaterThan(1);
    expect(logScale(-5, -1).ticks.length).toBeGreaterThan(1);
  });

  it("labels a log line chart and leaves out values at or below zero", () => {
    const data = [
      { m: "A", v: 12 },
      { m: "B", v: 0 },
      { m: "C", v: 95 },
    ];
    const { container } = render(<LineChart data={data} x="m" logScale />);
    expect(ticks(container)).toEqual(["100", "50", "20", "10"]);
    // The zero splits the line: two runs of one point each.
    expect(container.querySelectorAll(".vane-chart-line")).toHaveLength(2);
  });
});

describe("time axis on the charts", () => {
  const daily = [0, 1, 10].map((d) => ({ date: new Date(utc(2026, 3, 1 + d)), visits: 10 + d }));

  it("places line points by their time and labels round dates", async () => {
    const user = userEvent.setup();
    const { container } = render(<LineChart data={daily} x="date" dots />);
    const dots = Array.from(container.querySelectorAll<HTMLElement>(".vane-chart-dot")).map((d) => parseFloat(d.style.left));
    expect(dots).toEqual([0, 10, 100]);
    const labels = xLabels(container);
    expect(labels[0]).toBe("Mar 1");
    for (const label of labels) expect(label).toMatch(/^Mar \d+$/);
    expect(screen.getAllByRole("rowheader").map((c) => c.textContent)).toEqual(["Mar 1, 2026", "Mar 2, 2026", "Mar 11, 2026"]);
    await user.tab();
    expect(container.querySelector(".vane-chart-tooltip-title")).toHaveTextContent("Mar 1, 2026");
  });

  it("reads ISO strings as dates with timeAxis", () => {
    const data = [
      { day: "2026-03-01", n: 1 },
      { day: "2026-03-04", n: 2 },
    ];
    const { container, rerender } = render(<AreaChart data={data} x="day" />);
    expect(xLabels(container)).toEqual(["2026-03-01", "2026-03-04"]);
    rerender(<AreaChart data={data} x="day" timeAxis />);
    expect(xLabels(container)[0]).toBe("Mar 1");
  });

  it("keeps categories when one row has no date", () => {
    const data = [
      { day: new Date(utc(2026, 3, 1)), n: 1 },
      { day: "later", n: 2 },
    ];
    const { container } = render(<LineChart data={data} x="day" />);
    expect(xLabels(container)[1]).toBe("later");
  });

  it("labels bars by date, in the time zone", () => {
    const { container, rerender } = render(<BarChart data={daily} x="date" />);
    expect(xLabels(container)).toEqual(["Mar 1", "Mar 2", "Mar 11"]);
    rerender(<BarChart data={daily} x="date" timeZone="America/New_York" />);
    expect(screen.getAllByRole("rowheader")[0]).toHaveTextContent("Feb 28, 2026");
  });

  it("places an x range between two dates", () => {
    const { container } = render(<LineChart data={daily} x="date" referenceRanges={[{ x: [daily[1].date, new Date(utc(2026, 3, 6))] }]} />);
    const range = container.querySelector(".vane-chart-range") as HTMLElement;
    expect(parseFloat(range.style.left)).toBeCloseTo(10);
    expect(parseFloat(range.style.width)).toBeCloseTo(40);
  });
});

describe("referenceRanges", () => {
  it("shades a value band with a label, and the axis reaches it", () => {
    const { container } = render(<LineChart data={visits} x="day" referenceRanges={[{ y: [40, 60], label: "Low" }]} />);
    const range = container.querySelector(".vane-chart-range") as HTMLElement;
    expect(range).toHaveTextContent("Low");
    expect(parseFloat(range.style.height)).toBeGreaterThan(0);
    expect(range.style.left).toBe("0px");
    expect(Number(ticks(container).at(-1))).toBeLessThanOrEqual(40);
  });

  it("shades categories: half a step wider on lines, whole categories on bars", () => {
    const { container, rerender } = render(<LineChart data={visits} x="day" referenceRanges={[{ x: ["Tue", "Wed"] }]} />);
    const range = () => container.querySelector(".vane-chart-range") as HTMLElement;
    expect(parseFloat(range().style.left)).toBeCloseTo(100 / 6);
    expect(parseFloat(range().style.width)).toBeCloseTo(200 / 3);
    rerender(<BarChart data={visits} x="day" referenceRanges={[{ x: ["Wed", "Tue"] }]} />);
    expect(parseFloat(range().style.left)).toBeCloseTo(25);
    expect(parseFloat(range().style.width)).toBeCloseTo(50);
    rerender(<BarChart data={visits} x="day" referenceRanges={[{ x: ["Tue", "Sun"] }, {}]} />);
    expect(range()).toBeNull();
  });

  it("colours a band and turns it on a horizontal bar chart", () => {
    const { container } = render(<BarChart data={visits} x="day" horizontal referenceRanges={[{ y: [100, 150], color: "success" }]} />);
    const range = container.querySelector(".vane-chart-range") as HTMLElement;
    expect(range.style.background).toContain("var(--chart-success)");
    expect(parseFloat(range.style.width)).toBeGreaterThan(0);
    expect(range.style.top).toBe("0px");
  });
});

describe("legendToggle", () => {
  it("turns the legend into buttons that hide and show a series, and the axis follows", async () => {
    const user = userEvent.setup();
    const { container } = render(<LineChart data={revenue} x="month" legendToggle />);
    expect(screen.getByRole("group", { name: "Series" })).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "This year" });
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(button).toHaveAttribute("type", "button");
    const top = ticks(container)[0];
    await user.click(button);
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelectorAll(".vane-chart-line")).toHaveLength(1);
    expect(ticks(container)[0]).not.toBe(top);
    // The table keeps every series.
    expect(screen.getAllByRole("columnheader")).toHaveLength(3);
    await user.click(button);
    expect(container.querySelectorAll(".vane-chart-line")).toHaveLength(2);
  });

  it("shows a toggling legend for one series, and keeps a plain legend hidden from screen readers", () => {
    const { container, rerender } = render(<BarChart data={visits} x="day" legendToggle />);
    expect(screen.getByRole("button", { name: "Visits" })).toBeInTheDocument();
    rerender(<BarChart data={profit} x="quarter" />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(container.querySelector(".vane-chart-legend")).toHaveAttribute("aria-hidden", "true");
  });

  it("names the group in the given language", () => {
    render(<AreaChart data={revenue} x="month" legendToggle strings={{ series: "Reihen" }} />);
    expect(screen.getByRole("group", { name: "Reihen" })).toBeInTheDocument();
  });
});

describe("renderTooltip", () => {
  it("replaces the card's content and gets the visible series", async () => {
    const user = userEvent.setup();
    const renderTooltip = jest.fn(({ label, items }) => <span data-testid="tip">{`${label} ${items.length}`}</span>);
    const { container } = render(<BarChart data={profit} x="quarter" legendToggle renderTooltip={renderTooltip} />);
    await user.tab();
    expect(screen.getByTestId("tip")).toHaveTextContent("Q1 2");
    expect(container.querySelector(".vane-chart-tooltip-title")).toBeNull();
    expect(renderTooltip).toHaveBeenLastCalledWith({
      index: 0,
      row: profit[0],
      label: "Q1",
      items: [
        { key: "gain", label: "Gain", value: 30, text: "30", color: "var(--chart-1)" },
        { key: "loss", label: "Loss", value: -10, text: "-10", color: "var(--chart-2)" },
      ],
    });
    await user.click(screen.getByRole("button", { name: "Gain" }));
    act(() => plotOf(container).focus());
    await user.keyboard("{ArrowRight}");
    expect(renderTooltip.mock.lastCall?.[0].items.map((i: { key: string }) => i.key)).toEqual(["loss"]);
  });

  it("works on line charts and on the donut, whose card shows with noLegend", async () => {
    const user = userEvent.setup();
    const { container } = render(<LineChart data={visits} x="day" renderTooltip={({ row }) => <b>{row.visits} people</b>} />);
    await user.tab();
    expect(tooltip(container)).toHaveTextContent("120 people");
    const donut = render(<DonutChart data={regions} noLegend renderTooltip={({ label, items }) => <i>{`${label}: ${items[0].text}`}</i>} />);
    const ring = donut.container.querySelector(".vane-chart-ring") as HTMLElement;
    act(() => ring.focus());
    expect(donut.container.querySelector(".vane-chart-tooltip")).toHaveTextContent("Europe: 48");
    await user.keyboard("{ArrowRight}");
    expect(donut.container.querySelector(".vane-chart-tooltip")).toHaveTextContent("Americas: 36");
  });
});

describe("animate", () => {
  it("marks the chart and the way each bar grows", () => {
    const { container, rerender } = render(<BarChart data={profit} x="quarter" animate />);
    expect(container.querySelector("figure")).toHaveAttribute("data-animate");
    const grow = () => Array.from(container.querySelectorAll(".vane-chart-bar")).map((b) => b.getAttribute("data-grow"));
    expect(grow().slice(0, 2)).toEqual(["up", "down"]);
    rerender(<BarChart data={profit} x="quarter" animate horizontal />);
    expect(grow().slice(0, 2)).toEqual(["right", "left"]);
    rerender(<BarChart data={profit} x="quarter" />);
    expect(container.querySelector("figure")).not.toHaveAttribute("data-animate");
    expect(grow()).toEqual(grow().map(() => null));
  });

  it("grows the parts of a stack from the zero line", () => {
    const data = [{ q: "Q1", a: 10, b: 10 }];
    const { container } = render(<BarChart data={data} x="q" stacked animate max={20} />);
    const bars = Array.from(container.querySelectorAll<HTMLElement>(".vane-chart-bar"));
    expect(bars[0].style.transformOrigin).toBe("50% 100%");
    expect(bars[1].style.transformOrigin).toBe("50% 200%");
  });

  it("marks every other chart", () => {
    const { container } = render(
      <>
        <LineChart data={visits} x="day" animate />
        <ComboChart data={revenue} x="month" animate />
        <DonutChart data={regions} animate />
        <BarList data={regions} animate />
        <Sparkline data={[1, 2]} animate />
        <Gauge value={4} animate />
      </>,
    );
    expect(container.querySelectorAll("[data-animate]")).toHaveLength(6);
  });
});

describe("pointer on charts with dates", () => {
  it("finds the nearest date, not the nearest row number", () => {
    const daily = [0, 1, 10].map((d) => ({ date: new Date(utc(2026, 3, 1 + d)), visits: 10 + d }));
    const { container } = render(<LineChart data={daily} x="date" />);
    const plot = plotOf(container);
    plot.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 200, right: 400, bottom: 200, x: 0, y: 0, toJSON: () => ({}) });
    // 30% of the way is nearer Mar 2 (10%) than Mar 11 (100%).
    fireEvent.pointerMove(plot, { clientX: 120, clientY: 50 });
    expect(container.querySelector(".vane-chart-tooltip-title")).toHaveTextContent("Mar 2, 2026");
  });
});
