import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BarChart, DonutChart, LineChart } from "../index";
import { regions, revenue, visits } from "./data";

const plotOf = (container: HTMLElement) => container.querySelector(".vane-chart-plot") as HTMLElement;
const tooltip = (container: HTMLElement) => container.querySelector(".vane-chart-tooltip");
/** The row that places the tooltip: which side it opens to, and whether it is centred on the point. */
const place = (container: HTMLElement) => container.querySelector(".vane-chart-tip");
const live = (container: HTMLElement) => container.querySelector('[aria-live="polite"]') as HTMLElement;

/** jsdom lays nothing out, so the plot gets a box for the pointer tests. */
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

describe("keyboard", () => {
  it("makes the plot a focusable application named after the chart, with a hint", () => {
    const { container } = render(<LineChart data={revenue} x="month" />);
    const plot = plotOf(container);
    expect(plot).toHaveAttribute("role", "application");
    expect(plot).toHaveAttribute("tabindex", "0");
    expect(plot).toHaveAccessibleName("This year and Last year by month");
    expect(plot).toHaveAccessibleDescription("Arrow keys move between the points, Escape hides the values.");
  });

  it("moves point by point with the arrow keys, jumps with Home and End, hides with Escape", async () => {
    const user = userEvent.setup();
    const { container } = render(<LineChart data={revenue} x="month" />);
    await user.tab();
    expect(plotOf(container)).toHaveFocus();
    expect(tooltip(container)).toHaveTextContent("Jan");
    expect(live(container)).toHaveTextContent("Jan: This year 42,000, Last year 38,000");
    await user.keyboard("{ArrowRight}");
    expect(tooltip(container)).toHaveTextContent("Feb");
    await user.keyboard("{End}");
    expect(tooltip(container)).toHaveTextContent("Jun");
    expect(live(container)).toHaveTextContent("Jun: This year 55,500");
    await user.keyboard("{ArrowRight}");
    expect(tooltip(container)).toHaveTextContent("Jun");
    await user.keyboard("{Home}");
    expect(tooltip(container)).toHaveTextContent("Jan");
    await user.keyboard("{Escape}");
    expect(tooltip(container)).toBeNull();
    await user.keyboard("{ArrowLeft}");
    expect(tooltip(container)).toHaveTextContent("Jan");
    await user.tab();
    expect(tooltip(container)).toBeNull();
  });

  it("shows the crosshair and an active dot per series", async () => {
    const user = userEvent.setup();
    const { container } = render(<LineChart data={revenue} x="month" />);
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(container.querySelector(".vane-chart-crosshair")).toHaveStyle({ left: "20%" });
    expect(container.querySelectorAll(".vane-chart-dot[data-active]")).toHaveLength(2);
  });

  it("moves through bars and shows the band", async () => {
    const user = userEvent.setup();
    const { container } = render(<BarChart data={visits} x="day" format={{ style: "currency", currency: "EUR" }} />);
    await user.tab();
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(container.querySelector(".vane-chart-band")).toHaveStyle({ left: "50%", width: "25%" });
    expect(live(container)).toHaveTextContent("Wed: Visits €150.00");
  });

  it("goes round the parts of a donut", async () => {
    const user = userEvent.setup();
    const { container } = render(<DonutChart data={regions} />);
    await user.tab();
    expect(container.querySelector(".vane-chart-ring")).toHaveFocus();
    expect(live(container)).toHaveTextContent("Europe: 48, 48%");
    await user.keyboard("{ArrowLeft}");
    expect(live(container)).toHaveTextContent("Asia: 16, 16%");
    expect(container.querySelector('.vane-chart-part[data-active]')).toHaveTextContent("Asia");
    expect(container.querySelectorAll(".vane-chart-segment[data-dim]")).toHaveLength(2);
  });

  it("is a static picture with noTooltip: no focus, no tooltip", async () => {
    const user = userEvent.setup();
    const { container } = render(<LineChart data={revenue} x="month" noTooltip />);
    const plot = plotOf(container);
    expect(plot).toHaveAttribute("role", "img");
    expect(plot).not.toHaveAttribute("tabindex");
    await user.tab();
    expect(plot).not.toHaveFocus();
    expect(live(container)).toBeNull();
  });
});

describe("pointer", () => {
  it("shows the point nearest the pointer and hides it when the pointer leaves", () => {
    const { container } = render(<LineChart data={revenue} x="month" />);
    const plot = plotOf(container);
    sizePlot(plot);
    fireEvent.pointerMove(plot, { clientX: 230, clientY: 50 });
    expect(tooltip(container)).toHaveTextContent("Apr");
    expect(place(container)).toHaveAttribute("data-flip");
    fireEvent.pointerMove(plot, { clientX: 10, clientY: 50 });
    expect(tooltip(container)).toHaveTextContent("Jan");
    expect(place(container)).not.toHaveAttribute("data-flip");
    fireEvent.pointerLeave(plot, { pointerType: "mouse" });
    expect(tooltip(container)).toBeNull();
    // The pointer never speaks: the live region is for keys.
    expect(live(container)).toHaveTextContent("");
  });

  it("keeps a tapped point on a touch screen until focus leaves", () => {
    const { container } = render(<BarChart data={visits} x="day" />);
    const plot = plotOf(container);
    sizePlot(plot);
    fireEvent.pointerDown(plot, { clientX: 350, clientY: 50, pointerType: "touch" });
    fireEvent.pointerLeave(plot, { pointerType: "touch" });
    expect(tooltip(container)).toHaveTextContent("Thu");
    act(() => plot.focus());
    act(() => plot.blur());
    expect(tooltip(container)).toBeNull();
  });

  it("picks rows of a horizontal bar chart along y", () => {
    const { container } = render(<BarChart data={visits} x="day" horizontal />);
    const plot = plotOf(container);
    sizePlot(plot, 400, 200);
    fireEvent.pointerMove(plot, { clientX: 20, clientY: 160 });
    expect(tooltip(container)).toHaveTextContent("Thu");
    expect(place(container)).toHaveAttribute("data-middle");
  });

  it("highlights a donut part from the ring or its row", () => {
    const { container } = render(<DonutChart data={regions} />);
    pointRing(container, 0.6);
    expect(container.querySelector(".vane-chart-part[data-active]")).toHaveTextContent("Americas");
    expect(container.querySelector(".vane-chart-segment[data-active]")).toBe(container.querySelectorAll(".vane-chart-segment")[1]);
    const row = container.querySelectorAll(".vane-chart-part")[2];
    fireEvent.pointerEnter(row);
    expect(container.querySelector(".vane-chart-part[data-active]")).toHaveTextContent("Asia");
    fireEvent.pointerLeave(container.querySelector(".vane-chart-parts") as HTMLElement);
    expect(container.querySelector(".vane-chart-part[data-active]")).toBeNull();
  });

  it("finds the donut part by angle, also in the gap after it, and none in the hole or outside", () => {
    const { container } = render(<DonutChart data={regions} noLegend />);
    const active = () => container.querySelector(".vane-chart-tooltip")?.textContent ?? null;
    // Europe is 48%, Americas the next 36%, Asia the last 16%.
    pointRing(container, 0.47);
    expect(active()).toContain("Europe");
    pointRing(container, 0.4799);
    expect(active()).toContain("Europe");
    pointRing(container, 0.5);
    expect(active()).toContain("Americas");
    pointRing(container, 0.95);
    expect(active()).toContain("Asia");
    // Just inside and outside the 20px stroke still count; the hole and the corners do not.
    pointRing(container, 0.95, 55);
    expect(active()).toContain("Asia");
    pointRing(container, 0.1, 79);
    expect(active()).toContain("Europe");
    pointRing(container, 0.1, 40);
    expect(active()).toBeNull();
    pointRing(container, 0.125, 100);
    expect(active()).toBeNull();
  });

  it("shows a donut tooltip only when the list of parts is hidden", () => {
    const { container, rerender } = render(<DonutChart data={regions} />);
    pointRing(container, 0.1);
    expect(container.querySelector(".vane-chart-part[data-active]")).toHaveTextContent("Europe");
    expect(tooltip(container)).toBeNull();
    rerender(<DonutChart data={regions} noLegend />);
    pointRing(container, 0.1);
    expect(tooltip(container)).toHaveTextContent("Europe");
    expect(screen.queryByRole("list")).toBeNull();
  });
});
