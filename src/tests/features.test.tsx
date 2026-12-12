import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AreaChart, BarChart, BarList, DonutChart, LineChart, Sparkline } from "../index";
import { DEFAULT_STRINGS, chartStrings, fillIn, valueRange } from "../core";
import { pages, profit, regions, revenue, visits } from "./data";

const plotOf = (container: HTMLElement) => container.querySelector(".vane-chart-plot") as HTMLElement;
const ticks = (container: HTMLElement) => Array.from(container.querySelectorAll(".vane-chart-tick")).map((t) => t.textContent);

function sizePlot(el: HTMLElement, width = 400, height = 200) {
  el.getBoundingClientRect = () => ({ left: 0, top: 0, width, height, right: width, bottom: height, x: 0, y: 0, toJSON: () => ({}) });
}

/** Moves the pointer onto the ring of a md donut (152px, ring radius 66px) at `turn` of a full
 *  circle clockwise from 12 o'clock, `radius` px from the centre. */
function pointRing(container: HTMLElement, turn: number, radius = 66) {
  const ring = container.querySelector(".vane-chart-ring") as HTMLElement;
  sizePlot(ring, 152, 152);
  const angle = turn * 2 * Math.PI;
  fireEvent.pointerMove(ring, { clientX: 76 + radius * Math.sin(angle), clientY: 76 - radius * Math.cos(angle) });
  return ring;
}

describe("onValueClick", () => {
  it("gives the row under the pointer on a line chart", () => {
    const onValueClick = jest.fn();
    const { container } = render(<LineChart data={revenue} x="month" onValueClick={onValueClick} />);
    const plot = plotOf(container);
    sizePlot(plot);
    expect(plot).toHaveAttribute("data-selectable");
    fireEvent.pointerMove(plot, { clientX: 160, clientY: 50 });
    fireEvent.click(plot);
    expect(onValueClick).toHaveBeenCalledWith({ index: 2, row: revenue[2], label: "Mar" });
  });

  it("selects the active point with Enter and Space, and says so in the hint", async () => {
    const user = userEvent.setup();
    const onValueClick = jest.fn();
    const { container } = render(<AreaChart data={revenue} x="month" onValueClick={onValueClick} />);
    expect(plotOf(container)).toHaveAccessibleDescription(`${DEFAULT_STRINGS.hint} ${DEFAULT_STRINGS.select}`);
    await user.tab();
    await user.keyboard("{ArrowRight}{Enter}");
    expect(onValueClick).toHaveBeenLastCalledWith({ index: 1, row: revenue[1], label: "Feb" });
    await user.keyboard("{End}[Space]");
    expect(onValueClick).toHaveBeenLastCalledWith({ index: 5, row: revenue[5], label: "Jun" });
    // Enter with no active point does nothing.
    await user.keyboard("{Escape}{Enter}");
    expect(onValueClick).toHaveBeenCalledTimes(2);
  });

  it("names the series of a clicked bar", () => {
    const onValueClick = jest.fn();
    const { container } = render(<BarChart data={profit} x="quarter" onValueClick={onValueClick} />);
    const plot = plotOf(container);
    sizePlot(plot);
    fireEvent.pointerMove(plot, { clientX: 330, clientY: 50 });
    const bars = container.querySelectorAll(".vane-chart-bar");
    fireEvent.click(bars[5]);
    expect(onValueClick).toHaveBeenCalledWith({ index: 2, row: profit[2], label: "Q3", series: "loss" });
    // A click on the plot beside the bars gives the row alone.
    fireEvent.click(plot);
    expect(onValueClick).toHaveBeenLastCalledWith({ index: 2, row: profit[2], label: "Q3" });
  });

  it("marks no bar with its series without onValueClick", () => {
    const { container } = render(<BarChart data={profit} x="quarter" />);
    expect(container.querySelector("[data-series]")).toBeNull();
    expect(plotOf(container)).not.toHaveAttribute("data-selectable");
    expect(plotOf(container)).toHaveAccessibleDescription(DEFAULT_STRINGS.hint);
  });

  it("gives a donut part from the ring or its row, with its index in data", () => {
    const onValueClick = jest.fn();
    const data = [{ label: "None", value: 0 }, ...regions];
    const { container } = render(<DonutChart data={data} onValueClick={onValueClick} />);
    const ring = pointRing(container, 0.6);
    fireEvent.click(container.querySelectorAll(".vane-chart-segment")[1]);
    expect(onValueClick).toHaveBeenLastCalledWith({ index: 2, row: regions[1], label: "Americas" });
    fireEvent.click(container.querySelectorAll(".vane-chart-part")[2]);
    expect(onValueClick).toHaveBeenLastCalledWith({ index: 3, row: regions[2], label: "Asia" });
    // The hole of the ring is not a part.
    pointRing(container, 0, 0);
    fireEvent.click(ring);
    expect(onValueClick).toHaveBeenCalledTimes(2);
  });

  it("turns bar list rows into buttons", async () => {
    const user = userEvent.setup();
    const onValueClick = jest.fn();
    render(<BarList data={pages} onValueClick={onValueClick} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(pages.length);
    expect(buttons[0]).toHaveAttribute("type", "button");
    expect(buttons[0]).toHaveTextContent(pages[0].label);
    await user.click(buttons[1]);
    expect(onValueClick).toHaveBeenCalledWith({ index: 1, row: pages[1], label: pages[1].label });
  });

  it("leaves a bar list without buttons by default", () => {
    render(<BarList data={pages} />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});

describe("strings", () => {
  const de = { hint: "Pfeiltasten wechseln den Punkt.", select: "Enter wählt.", noData: "Keine Daten", part: "Teil", value: "Wert", share: "Anteil", values: "{count} Werte, {first} bis {last}" };

  it("fills a template and keeps unknown placeholders", () => {
    expect(fillIn("{count} values, {nope}", { count: 3 })).toBe("3 values, {nope}");
    expect(chartStrings(undefined)).toBe(DEFAULT_STRINGS);
    expect(chartStrings({ noData: "–" })).toEqual({ ...DEFAULT_STRINGS, noData: "–" });
  });

  it("translates the hint and the missing values of an x/y chart", () => {
    const data = [{ month: "Jan", value: 1 }, { month: "Feb", value: null }];
    const { container } = render(<LineChart data={data} x="month" series={["value"]} strings={de} onValueClick={() => {}} />);
    expect(plotOf(container)).toHaveAccessibleDescription("Pfeiltasten wechseln den Punkt. Enter wählt.");
    expect(screen.getByRole("table")).toHaveTextContent("Keine Daten");
  });

  it("translates the donut table headings and an empty chart's name", () => {
    const { container, rerender } = render(<DonutChart data={regions} strings={de} />);
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Teil", "Wert", "Anteil"]);
    rerender(<DonutChart data={[]} strings={de} />);
    expect(container.querySelector(".vane-chart-ring")).toHaveAttribute("aria-label", "Keine Daten");
  });

  it("translates a sparkline's name", () => {
    const { rerender } = render(<Sparkline data={[3, 5, 8]} strings={de} />);
    expect(screen.getByRole("img")).toHaveAccessibleName("3 Werte, 3 bis 8");
    rerender(<Sparkline data={[]} strings={de} />);
    expect(screen.getByRole("img")).toHaveAccessibleName("Keine Daten");
  });
});

describe("min and max", () => {
  it("pushes the range out and never cuts data", () => {
    expect(valueRange(10, 50, {})).toEqual([10, 50]);
    expect(valueRange(10, 50, {}, 2)).toEqual([8, 52]);
    expect(valueRange(10, 50, { min: 0, max: 100 }, 2)).toEqual([0, 100]);
    expect(valueRange(-5, 150, { min: 0, max: 100 }, 2)).toEqual([-5, 150]);
    expect(valueRange(10, 50, { min: NaN }, 2)).toEqual([8, 52]);
  });

  it("starts a line chart at min and ends it at max", () => {
    const { container } = render(<LineChart data={visits} x="day" min={0} max={300} />);
    const t = ticks(container);
    expect(t[0]).toBe("300");
    expect(t[t.length - 1]).toBe("0");
  });

  it("lets a line chart's axis follow the data without them", () => {
    const { container } = render(<LineChart data={visits} x="day" />);
    expect(ticks(container)).not.toContain("0");
  });

  it("raises the top of a bar chart", () => {
    const { container } = render(<BarChart data={visits} x="day" max={400} />);
    expect(ticks(container)[0]).toBe("400");
  });

  it("gives sparklines one scale", () => {
    const { container } = render(
      <>
        <Sparkline data={[2, 4]} bars min={0} max={8} />
        <Sparkline data={[2, 4]} bars />
      </>,
    );
    const [scaled, own] = Array.from(container.querySelectorAll(".vane-chart-spark-bars")).map((s) =>
      Array.from(s.querySelectorAll<HTMLElement>(".vane-chart-spark-bar")).map((b) => b.style.height),
    );
    expect(scaled).toEqual(["25%", "50%"]);
    expect(own).toEqual(["50%", "100%"]);
  });
});
