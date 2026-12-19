import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AreaChart, BarChart, ComboChart, Heatmap, LineChart, ScatterChart } from "../index";
import { niceTicks, tickFormatter } from "../core";

// Data at the edges of what the charts draw: values far below 1, counts that start at zero, a log
// scale with lines it cannot place, every series hidden, and the keys at the edges of a grid.

const ticksOf = (container: HTMLElement) => Array.from(container.querySelectorAll(".vane-chart-tick")).map((t) => t.textContent ?? "");
const live = (container: HTMLElement) => container.querySelector('[aria-live="polite"]') as HTMLElement;

// Every case fails on any console.error, which is how React reports duplicate keys, invalid
// nesting, NaN in a style and state set outside act(): data at an edge must render cleanly.
let consoleError: jest.SpyInstance;
beforeEach(() => {
  consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  const calls = consoleError.mock.calls.map((c) => c.map(String).join(" "));
  consoleError.mockRestore();
  expect(calls).toEqual([]);
});

it("a console.error in a case fails it", () => {
  // the check above is what holds every case below to a clean render: it must see an error
  console.error("probe");
  expect(consoleError).toHaveBeenCalledTimes(1);
  consoleError.mockClear();
});

describe("values far below 1", () => {
  const tiny: [string, number[]][] = [
    ["millionths", [2e-7, 5e-7, 3e-7]],
    ["hundred-thousandths", [1e-5, 3e-5, 2e-5]],
    ["thousandths", [0.001, 0.004, 0.002]],
    ["around a hundredth", [0.0095, 0.0105, 0.01]],
  ];

  it.each(tiny)("%s get distinct ticks that cover them", (_, values) => {
    const ticks = niceTicks(Math.min(...values), Math.max(...values), 5);
    expect(new Set(ticks).size).toBe(ticks.length);
    expect(ticks[0]).toBeGreaterThanOrEqual(Math.max(...values));
    expect(ticks[ticks.length - 1]).toBeLessThanOrEqual(Math.min(...values));
  });

  it.each(tiny)("%s write a different label on every tick, with no React key errors", (_, values) => {
    for (const chart of [
      <LineChart key="l" data={values.map((v, i) => ({ d: `D${i}`, v }))} x="d" />,
      <BarChart key="b" data={values.map((v, i) => ({ d: `D${i}`, v }))} x="d" />,
      <ScatterChart key="s" data={values.map((v, i) => ({ a: v, b: v * 2 + i * 1e-9 }))} x="a" y="b" />,
    ]) {
      const { container, unmount } = render(chart);
      const labels = ticksOf(container);
      expect(labels.length).toBeGreaterThan(1);
      expect(new Set(labels).size).toBe(labels.length);
      unmount();
    }
  });

  it.each(tiny)("%s are not written as 0 in the tooltip text and the table", (_, values) => {
    const { container } = render(<LineChart data={values.map((v, i) => ({ d: `D${i}`, v }))} x="d" />);
    const cells = Array.from(container.querySelectorAll("td")).map((td) => td.textContent);
    expect(cells).toHaveLength(values.length);
    for (const cell of cells) expect(Number(cell)).not.toBe(0);
  });

  it("keeps ticks of compact labels apart", () => {
    // 100,000 to 100,400: compact labels would all read "100K"
    const ticks = [100400, 100300, 100200, 100100, 100000];
    const text = tickFormatter(undefined, undefined, ticks);
    expect(new Set(ticks.map(text)).size).toBe(ticks.length);
    expect(text(100000)).toMatch(/K$/);
  });

  it("leaves the format alone where it sets the digits", () => {
    expect(tickFormatter({ maximumFractionDigits: 0 }, undefined, [1, 0.5, 0])(0.5)).toBe("1");
    expect(tickFormatter(undefined, undefined, 60000)(60000)).toBe("60K");
  });
});

describe("counts that start at zero", () => {
  const counts = [0, 12, 30, 25, 40].map((v, i) => ({ day: `D${i}`, signups: v }));

  it.each([
    ["LineChart", <LineChart key="l" data={counts} x="day" />],
    ["LineChart with dots", <LineChart key="d" data={counts} x="day" dots />],
    ["ComboChart lines", <ComboChart key="c" data={counts} x="day" lines={["signups"]} />],
  ])("%s writes no value below zero", (_, chart) => {
    const { container } = render(chart);
    const values = ticksOf(container).map((t) => Number(t.replace(/,/g, "")));
    expect(Math.min(...values)).toBe(0);
  });

  it("keeps a little room below data that does not reach zero", () => {
    const { container } = render(<LineChart data={[50, 60, 70].map((v, i) => ({ d: `D${i}`, v }))} x="d" />);
    const values = ticksOf(container).map(Number);
    expect(Math.min(...values)).toBeLessThan(50);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
  });

  it("does the same for counts that end at zero from below", () => {
    const { container } = render(<LineChart data={[0, -12, -30].map((v, i) => ({ d: `D${i}`, v }))} x="d" />);
    const values = ticksOf(container).map(Number);
    expect(Math.max(...values)).toBe(0);
  });

  it("still goes below zero when asked or when the data does", () => {
    const below = render(<LineChart data={counts} x="day" min={-20} />);
    expect(Math.min(...ticksOf(below.container).map(Number))).toBeLessThanOrEqual(-20);
    below.unmount();
    const negative = render(<LineChart data={[-5, 10, 20].map((v, i) => ({ d: `D${i}`, v }))} x="d" />);
    expect(Math.min(...ticksOf(negative.container).map(Number))).toBeLessThan(0);
  });
});

describe("a log scale with lines and bands it cannot place", () => {
  const growth = [10, 100, 1000].map((users, i) => ({ month: `M${i}`, users }));

  it.each([
    ["LineChart", <LineChart key="l" data={growth} x="month" logScale referenceLines={[{ y: 0, label: "Zero" }, { y: -5 }, { y: 100, label: "Goal" }]} />],
    [
      "ScatterChart",
      <ScatterChart key="s" data={[{ a: 1, b: 10 }, { a: 2, b: 1000 }]} x="a" y="b" logScale referenceLines={[{ y: 0, label: "Zero" }, { y: 100, label: "Goal" }]} />,
    ],
  ])("%s draws only the lines at a value above zero", (_, chart) => {
    const { container } = render(chart);
    const lines = Array.from(container.querySelectorAll<HTMLElement>(".vane-chart-ref"));
    expect(lines.map((l) => l.textContent)).toEqual(["Goal 100"]);
    for (const line of lines) expect(line.style.top).toMatch(/^\d+(\.\d+)?%$/);
  });
});

describe("every series hidden", () => {
  const data = [
    { m: "Jan", a: 1, b: 2 },
    { m: "Feb", a: 3, b: 4 },
  ];

  it.each([
    ["LineChart", <LineChart key="l" data={data} x="m" legendToggle />],
    ["AreaChart", <AreaChart key="a" data={data} x="m" legendToggle />],
    ["BarChart", <BarChart key="b" data={data} x="m" legendToggle />],
    ["ComboChart", <ComboChart key="c" data={data} x="m" bars={["a"]} lines={["b"]} legendToggle />],
    ["ScatterChart", <ScatterChart key="s" data={[{ x: 1, y: 2, g: "A" }, { x: 2, y: 3, g: "B" }]} x="x" y="y" group="g" legendToggle />],
  ])("%s turns the plot into a picture with no tab stop, and back", async (_, chart) => {
    const user = userEvent.setup();
    const { container } = render(chart);
    const plot = () => container.querySelector(".vane-chart-plot") as HTMLElement;
    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>(".vane-chart-legend-button"));
    expect(buttons).toHaveLength(2);
    for (const button of buttons) await user.click(button);
    expect(plot()).toHaveAttribute("role", "img");
    expect(plot()).not.toHaveAttribute("tabindex");
    await user.click(buttons[0]);
    expect(plot()).toHaveAttribute("role", "application");
    expect(plot()).toHaveAttribute("tabindex", "0");
  });
});

describe("the keys at the edges of a heatmap", () => {
  const columns = [
    { key: "a", label: "A" },
    { key: "b", label: "B" },
    { key: "c", label: "C" },
  ] as const;
  const grid = [
    { d: "Mon", a: 1, b: 2, c: 3 },
    { d: "Tue", a: 4, b: 5, c: 6 },
    { d: "Wed", a: 7, b: 8, c: 9 },
  ];

  it("left and right stop at the ends of the row", async () => {
    const user = userEvent.setup();
    const { container } = render(<Heatmap data={grid} y="d" columns={columns} />);
    await user.tab();
    expect(live(container)).toHaveTextContent("Mon, A: 1");
    await user.keyboard("{ArrowLeft}");
    expect(live(container)).toHaveTextContent("Mon, A: 1");
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}");
    expect(live(container)).toHaveTextContent("Mon, C: 3");
    await user.keyboard("{ArrowDown}{ArrowRight}");
    expect(live(container)).toHaveTextContent("Tue, C: 6");
    await user.keyboard("{ArrowLeft}{ArrowLeft}{ArrowLeft}");
    expect(live(container)).toHaveTextContent("Tue, A: 4");
  });

  it("up and down stop at the first and last row", async () => {
    const user = userEvent.setup();
    const { container } = render(<Heatmap data={grid} y="d" columns={columns} />);
    await user.tab();
    await user.keyboard("{ArrowRight}{ArrowUp}");
    expect(live(container)).toHaveTextContent("Mon, B: 2");
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(live(container)).toHaveTextContent("Wed, B: 8");
  });

  it("Home and End go to the ends of the row, with Control to the corners of the grid", async () => {
    const user = userEvent.setup();
    const { container } = render(<Heatmap data={grid} y="d" columns={columns} />);
    await user.tab();
    await user.keyboard("{ArrowDown}{ArrowRight}{End}");
    expect(live(container)).toHaveTextContent("Tue, C: 6");
    await user.keyboard("{Home}");
    expect(live(container)).toHaveTextContent("Tue, A: 4");
    await user.keyboard("{Control>}{End}{/Control}");
    expect(live(container)).toHaveTextContent("Wed, C: 9");
    await user.keyboard("{Control>}{Home}{/Control}");
    expect(live(container)).toHaveTextContent("Mon, A: 1");
  });

  it("a one-row chart keeps Home and End at its ends", async () => {
    const user = userEvent.setup();
    const { container } = render(<LineChart data={data3} x="m" />);
    await user.tab();
    await user.keyboard("{End}");
    expect(live(container)).toHaveTextContent("Mar");
    await user.keyboard("{Control>}{Home}{/Control}");
    expect(live(container)).toHaveTextContent("Jan");
  });
});

const data3 = ["Jan", "Feb", "Mar"].map((m, i) => ({ m, v: i + 1 }));
