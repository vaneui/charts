import { createRef } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SegmentedBar } from "../index";
import { regions } from "./data";

const parts = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLElement>(".vane-chart-split-part"));
const plotOf = (container: HTMLElement) => container.querySelector(".vane-chart-split-plot") as HTMLElement;
const tooltip = (container: HTMLElement) => container.querySelector(".vane-chart-tooltip");

/** jsdom lays nothing out, so the bar gets a box for the pointer tests. */
function pointAt(container: HTMLElement, x: number, width = 400) {
  const plot = plotOf(container);
  plot.getBoundingClientRect = () => ({ left: 0, top: 0, width, height: 8, right: width, bottom: 8, x: 0, y: 0, toJSON: () => ({}) });
  fireEvent.pointerMove(plot, { clientX: x, clientY: 4 });
  return plot;
}

describe("SegmentedBar", () => {
  it("draws a segment per part, each growing by its value", () => {
    const { container } = render(<SegmentedBar data={regions} />);
    expect(parts(container).map((p) => p.style.flexGrow)).toEqual(["48", "36", "16"]);
    expect(parts(container).every((p) => p.getAttribute("aria-hidden") === "true")).toBe(true);
  });

  it("lists the parts with their values and shares, and a table for screen readers", () => {
    const { container } = render(<SegmentedBar data={regions} format={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }} />);
    const list = container.querySelector(".vane-chart-split-parts") as HTMLElement;
    expect(list).toHaveAttribute("aria-hidden", "true");
    expect(list).toHaveTextContent("Europe");
    expect(list).toHaveTextContent("$48");
    expect(list).toHaveTextContent("48%");
    const table = screen.getByRole("table");
    expect(within(table).getByRole("rowheader", { name: "Asia" })).toBeInTheDocument();
    expect(within(table).getByRole("cell", { name: "16%" })).toBeInTheDocument();
  });

  it("puts the legend on one wrapping line with inlineLegend, and drops it with noLegend", () => {
    const { container, rerender } = render(<SegmentedBar data={regions} inlineLegend />);
    const keys = container.querySelector(".vane-chart-split-keys") as HTMLElement;
    expect(keys).toHaveTextContent("Americas36%");
    expect(container.querySelector(".vane-chart-split-parts")).toBeNull();
    rerender(<SegmentedBar data={regions} noLegend />);
    expect(container.querySelector(".vane-chart-split-keys")).toBeNull();
    expect(container.querySelector(".vane-chart-split-parts")).toBeNull();
  });

  it("names the bar after its parts, or the aria-label", () => {
    const { container, rerender } = render(<SegmentedBar data={regions} />);
    expect(plotOf(container)).toHaveAccessibleName("Europe, Americas and Asia: share of the total");
    rerender(<SegmentedBar data={regions} aria-label="Revenue by region" />);
    expect(plotOf(container)).toHaveAccessibleName("Revenue by region");
    expect(container.querySelector("figure")).not.toHaveAttribute("aria-label");
  });

  it("uses palette slots, set colours and monochrome tints", () => {
    const { container, rerender } = render(<SegmentedBar data={[...regions.slice(0, 2), { label: "Asia", value: 16, color: 7 }]} />);
    expect(parts(container).map((p) => p.style.background)).toEqual(["var(--chart-1)", "var(--chart-2)", "var(--chart-7)"]);
    rerender(<SegmentedBar data={regions} monochrome success />);
    expect(parts(container)[0].style.background).toContain("var(--chart-success)");
  });

  it("skips parts with no value and leaves an empty track for no data", () => {
    const { container, rerender } = render(<SegmentedBar data={[...regions, { label: "Mars", value: 0 }, { label: "Moon", value: -3 }]} />);
    expect(parts(container)).toHaveLength(3);
    expect(container.querySelector(".vane-chart-split-parts")).not.toHaveTextContent("Mars");
    rerender(<SegmentedBar data={[]} />);
    expect(parts(container)).toHaveLength(0);
    expect(container.querySelector(".vane-chart-split-track")).toBeEmptyDOMElement();
    expect(plotOf(container)).toHaveAccessibleName("No data");
  });

  it("follows the size and shape props and passes the ref", () => {
    const ref = createRef<HTMLElement>();
    const { container } = render(<SegmentedBar ref={ref} data={regions} xl pill className="mine" />);
    const figure = container.querySelector("figure") as HTMLElement;
    expect(figure).toHaveAttribute("data-size", "xl");
    expect(figure).toHaveAttribute("data-shape", "pill");
    expect(figure).toHaveClass("vane-chart", "vane-chart-split", "mine");
    expect(ref.current).toBe(figure);
  });

  it("finds the part under the pointer from its place along the bar", () => {
    const { container } = render(<SegmentedBar data={regions} noLegend />);
    // Europe takes the first 48%, Americas the next 36%, Asia the last 16%.
    pointAt(container, 100);
    expect(tooltip(container)).toHaveTextContent("Europe");
    expect(tooltip(container)).toHaveTextContent("48%");
    pointAt(container, 200);
    expect(tooltip(container)).toHaveTextContent("Americas");
    pointAt(container, 399);
    expect(tooltip(container)).toHaveTextContent("Asia");
    expect(container.querySelector(".vane-chart-split-part[data-active]")).toBe(parts(container)[2]);
    expect(parts(container)[0]).toHaveAttribute("data-dim");
  });

  it("highlights a part from its row and shows no tooltip while the list shows the values", () => {
    const { container } = render(<SegmentedBar data={regions} />);
    pointAt(container, 100);
    expect(tooltip(container)).toBeNull();
    expect(container.querySelector(".vane-chart-part[data-active]")).toHaveTextContent("Europe");
    fireEvent.pointerEnter(container.querySelectorAll(".vane-chart-part")[2]);
    expect(parts(container)[2]).toHaveAttribute("data-active");
    fireEvent.pointerLeave(container.querySelector(".vane-chart-split-parts") as HTMLElement);
    expect(container.querySelector("[data-active]")).toBeNull();
  });

  it("moves between the parts with the arrow keys and reads each one out", async () => {
    const user = userEvent.setup();
    const { container } = render(<SegmentedBar data={regions} noLegend />);
    await user.tab();
    expect(plotOf(container)).toHaveFocus();
    expect(plotOf(container)).toHaveAttribute("role", "application");
    await user.keyboard("{ArrowRight}");
    expect(container.querySelector('[aria-live="polite"]')).toHaveTextContent("Americas: 36, 36%");
  });

  it("is a static picture with noTooltip", () => {
    const { container } = render(<SegmentedBar data={regions} noTooltip noLegend />);
    expect(plotOf(container)).toHaveAttribute("role", "img");
    expect(plotOf(container)).not.toHaveAttribute("tabindex");
    pointAt(container, 100);
    expect(tooltip(container)).toBeNull();
  });

  it("gives a part from the bar or its row, with its index in data", () => {
    const onValueClick = jest.fn();
    const data = [{ label: "None", value: 0 }, ...regions];
    const { container } = render(<SegmentedBar data={data} onValueClick={onValueClick} />);
    const plot = pointAt(container, 200);
    fireEvent.click(plot);
    expect(onValueClick).toHaveBeenLastCalledWith({ index: 2, row: regions[1], label: "Americas" });
    fireEvent.click(container.querySelectorAll(".vane-chart-part")[2]);
    expect(onValueClick).toHaveBeenLastCalledWith({ index: 3, row: regions[2], label: "Asia" });
    expect(container.querySelectorAll(".vane-chart-part")[0]).toHaveAttribute("data-selectable");
  });

  it("draws a custom tooltip", () => {
    const { container } = render(<SegmentedBar data={regions} noLegend renderTooltip={({ label, items }) => `${label} is ${items[0].text}`} />);
    pointAt(container, 100);
    expect(tooltip(container)).toHaveTextContent("Europe is 48");
  });
});
