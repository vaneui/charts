import { createRef } from "react";
import { render, screen, within } from "@testing-library/react";
import { Text } from "@vaneui/ui";
import { BarList, DonutChart, Sparkline } from "../index";
import { pages, regions } from "./data";

describe("DonutChart", () => {
  const segments = (container: HTMLElement) => Array.from(container.querySelectorAll<SVGCircleElement>("circle.vane-chart-segment"));

  it("draws a segment per part, sized to its share, with a gap between parts", () => {
    const { container } = render(<DonutChart data={regions} />);
    const [europe, americas] = segments(container);
    const circumference = 2 * Math.PI * ((152 - Math.round(152 * 0.13)) / 2);
    const length = (el: SVGCircleElement) => Number(el.getAttribute("stroke-dasharray")!.split(" ")[0]);
    expect(length(europe)).toBeCloseTo(circumference * 0.48 - 2.5, 3);
    expect(length(americas)).toBeCloseTo(circumference * 0.36 - 2.5, 3);
    expect(Number(americas.getAttribute("stroke-dashoffset"))).toBeCloseTo(-circumference * 0.48, 3);
  });

  it("lists the parts with their values and shares", () => {
    const { container } = render(<DonutChart data={regions} format={{ style: "percent" }} />);
    const parts = container.querySelector(".vane-chart-parts") as HTMLElement;
    expect(parts).toHaveTextContent("Europe");
    expect(parts).toHaveTextContent("48%");
    expect(parts).toHaveAttribute("aria-hidden", "true");
    const table = screen.getByRole("table");
    expect(within(table).getByRole("rowheader", { name: "Asia" })).toBeInTheDocument();
    expect(within(table).getAllByRole("cell", { name: "16%" }).length).toBeGreaterThan(0);
  });

  it("puts children in the middle of the ring", () => {
    render(
      <DonutChart data={regions}>
        <Text>$128k</Text>
      </DonutChart>,
    );
    expect(screen.getByText("$128k").closest(".vane-chart-ring-center")).not.toBeNull();
  });

  it("names the ring after its parts, or the aria-label", () => {
    const { container, rerender } = render(<DonutChart data={regions} />);
    expect(container.querySelector(".vane-chart-ring")).toHaveAttribute("aria-label", "Europe, Americas and Asia: share of the total");
    rerender(<DonutChart data={regions} aria-label="Revenue by region" />);
    expect(container.querySelector(".vane-chart-ring")).toHaveAttribute("aria-label", "Revenue by region");
  });

  it("uses palette slots, set colours and monochrome tints", () => {
    const { container, rerender } = render(<DonutChart data={[...regions.slice(0, 2), { label: "Asia", value: 16, color: 7 }]} />);
    expect(segments(container).map((s) => s.style.stroke)).toEqual(["var(--chart-1)", "var(--chart-2)", "var(--chart-7)"]);
    rerender(<DonutChart data={regions} monochrome success />);
    expect(segments(container)[0].style.stroke).toContain("var(--chart-success)");
  });

  it("skips parts with no value and survives an empty total", () => {
    const { container, rerender } = render(<DonutChart data={[...regions, { label: "Mars", value: 0 }]} />);
    expect(segments(container)).toHaveLength(3);
    rerender(<DonutChart data={[]} />);
    expect(segments(container)).toHaveLength(0);
    expect(container.querySelector(".vane-chart-ring-track")).not.toBeNull();
  });

  it("follows the size props and passes the ref", () => {
    const ref = createRef<HTMLElement>();
    const { container } = render(<DonutChart ref={ref} data={regions} xl />);
    expect(container.querySelector(".vane-chart-ring")).toHaveStyle({ width: "220px", height: "220px" });
    expect(ref.current).toBe(container.querySelector("figure"));
  });
});

describe("Sparkline", () => {
  it("draws a line with a dot at the last value", () => {
    const { container } = render(<Sparkline data={[3, 5, 4, 8]} />);
    expect(container.querySelector("path.vane-chart-line")).toHaveStyle({ stroke: "var(--chart-1)" });
    const dot = container.querySelector(".vane-chart-dot") as HTMLElement;
    expect(dot.style.left).toBe("100%");
    expect(dot.style.top).toBe("8%");
  });

  it("is an image named after its range", () => {
    render(<Sparkline data={[3, 5, 4, 8]} />);
    expect(screen.getByRole("img", { name: "4 values, from 3 to 8" })).toBeInTheDocument();
  });

  it("fills under the line with area and colours it by appearance", () => {
    const { container } = render(<Sparkline data={[3, 5, 4, 8]} area danger />);
    expect(container.querySelector("path.vane-chart-area")).not.toBeNull();
    expect(container.querySelector("path.vane-chart-line")).toHaveStyle({ stroke: "var(--chart-danger)" });
  });

  it("draws bars, the last one in full colour", () => {
    const { container } = render(<Sparkline data={[2, 4, 8]} bars />);
    const bars = Array.from(container.querySelectorAll<HTMLElement>(".vane-chart-spark-bar"));
    expect(bars).toHaveLength(3);
    expect(bars[2].style.height).toBe("100%");
    expect(bars[0].style.height).toBe("25%");
    expect(bars[2].style.background).toBe("var(--chart-1)");
    expect(bars[0].style.background).toContain("30%");
  });

  it("highlights another bar and follows the shape", () => {
    const { container } = render(<Sparkline data={[2, 4, 8]} bars highlight={0} pill />);
    const bars = Array.from(container.querySelectorAll<HTMLElement>(".vane-chart-spark-bar"));
    expect(bars[0].style.background).toBe("var(--chart-1)");
    expect(bars[0].style.borderRadius).toContain("999px");
  });

  it("follows the size and height props", () => {
    const { container, rerender } = render(<Sparkline data={[1, 2]} />);
    expect(container.firstChild).toHaveStyle({ height: "36px" });
    rerender(<Sparkline data={[1, 2]} xs />);
    expect(container.firstChild).toHaveStyle({ height: "20px" });
    rerender(<Sparkline data={[1, 2]} height={60} />);
    expect(container.firstChild).toHaveStyle({ height: "60px" });
  });

  it("leaves gaps at missing values and draws nothing for no data", () => {
    const { container, rerender } = render(<Sparkline data={[1, 2, null, 3, 4]} />);
    expect(container.querySelectorAll("path.vane-chart-line")).toHaveLength(2);
    rerender(<Sparkline data={[]} />);
    expect(container.querySelectorAll("path")).toHaveLength(0);
    expect(screen.getByRole("img", { name: "No data" })).toBeInTheDocument();
  });
});

describe("BarList", () => {
  it("lists the rows with a bar sized to the largest row", () => {
    const { container } = render(<BarList data={pages} />);
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("/pricing");
    expect(rows[0]).toHaveTextContent("1,840");
    const bars = Array.from(container.querySelectorAll<HTMLElement>(".vane-chart-list-bar"));
    expect(bars.map((b) => b.style.width)).toEqual(["100%", "50%", "25%"]);
  });

  it("tints the bars with the appearance and follows the shape", () => {
    const { container, rerender } = render(<BarList data={pages} success />);
    const bar = () => container.querySelector(".vane-chart-list-bar") as HTMLElement;
    expect(bar().style.background).toContain("var(--chart-success)");
    rerender(<BarList data={pages} pill />);
    expect(bar().style.borderRadius).toBe("999px");
    rerender(<BarList data={pages} sharp />);
    expect(bar().style.borderRadius).toBe("0");
  });

  it("captions the list with the aria-label", () => {
    render(<BarList data={pages} aria-label="Top pages" format={{ notation: "compact" }} />);
    expect(screen.getByRole("figure", { name: "Top pages" })).toBeInTheDocument();
    expect(screen.getByText("1.8K")).toBeInTheDocument();
  });

  it("draws no bar when every value is zero", () => {
    const { container } = render(<BarList data={[{ label: "a", value: 0 }]} />);
    expect((container.querySelector(".vane-chart-list-bar") as HTMLElement).style.width).toBe("0%");
  });
});
