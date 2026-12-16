import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { AreaChart, BarChart, BarList, ComboChart, DonutChart, FunnelChart, Gauge, Heatmap, LineChart, ScatterChart, SegmentedBar, Sparkline, StatusTracker } from "../index";
import { CHART_PROP_KEYS } from "../core";
import { pages, profit, regions, revenue } from "./data";

/** Every boolean prop of every chart at once. */
const ALL = {
  xs: true, sm: true, md: true, lg: true, xl: true,
  primary: true, accent: true, secondary: true, tertiary: true, success: true, danger: true, warning: true, info: true,
  rounded: true, pill: true, sharp: true,
  curveSmooth: true, curveLinear: true, curveStep: true,
  stacked: true, horizontal: true, noGrid: true, noXAxis: true, noYAxis: true, legend: true, noLegend: true,
  noTooltip: true, dots: true, noGradient: true, monochrome: true, area: true, bars: true,
  legendToggle: true, logScale: true, timeAxis: true, animate: true, noLabels: true,
};

/** The value props, set too. */
const strings = { hint: "Pfeiltasten", noData: "Keine Daten" };
const click = () => {};
const range = { min: -50, max: 100 };
const tip = () => "tip";
const extra = { renderTooltip: tip, referenceRanges: [{ y: [10, 20] as const, label: "Band" }, { x: ["Q1", "Q2"] as const }], timeZone: "UTC" };
const cities = [
  { city: "Lisbon", income: 21, rent: 1100, people: 2, region: "Europe" },
  { city: "Lima", income: 9, rent: 450, people: 10, region: "Americas" },
];
const days = [
  { label: "Nov 1", status: "success" as const },
  { label: "Nov 2", status: "danger" as const, note: "Down" },
];

const charts: [string, ReactElement][] = [
  ["LineChart", <LineChart key="l" data={revenue} x="month" {...ALL} {...range} strings={strings} onValueClick={click} />],
  ["AreaChart", <AreaChart key="a" data={revenue} x="month" {...ALL} {...range} strings={strings} onValueClick={click} />],
  ["BarChart", <BarChart key="b" data={profit} x="quarter" {...ALL} {...range} strings={strings} onValueClick={click} highlight={1} />],
  ["DonutChart", <DonutChart key="d" data={regions} {...ALL} strings={strings} onValueClick={click} />],
  ["Sparkline", <Sparkline key="s" data={[1, 3, 2]} {...ALL} {...range} strings={strings} />],
  ["BarList", <BarList key="bl" data={pages} {...ALL} strings={strings} onValueClick={click} />],
  ["ComboChart", <ComboChart key="c" data={revenue} x="month" {...ALL} bars={undefined} {...range} {...extra} strings={strings} onValueClick={click} lines={["lastYear"]} />],
  ["ScatterChart", <ScatterChart key="sc" data={cities} x="income" y="rent" size="people" group="region" label="city" xFormat={{ style: "percent" }} sizeFormat={{ style: "percent" }} {...ALL} {...range} {...extra} strings={strings} onValueClick={click} />],
  ["FunnelChart", <FunnelChart key="f" data={pages} {...ALL} strings={strings} onValueClick={click} renderTooltip={tip} />],
  ["Heatmap", <Heatmap key="h" data={profit} y="quarter" columns={["gain", { key: "loss", label: "Loss" }]} {...ALL} {...range} strings={strings} onValueClick={click} renderTooltip={tip} />],
  ["Gauge", <Gauge key="g" value={40} {...ALL} {...range} strings={strings} />],
  ["StatusTracker", <StatusTracker key="st" data={days} {...ALL} strings={strings} onValueClick={click} renderTooltip={tip} />],
  ["SegmentedBar", <SegmentedBar key="sb" data={regions} {...ALL} inlineLegend strings={strings} onValueClick={click} renderTooltip={tip} />],
  ["SegmentedBar with its list", <SegmentedBar key="sb2" data={regions} sm accent pill format={{ style: "percent" }} locale="de-DE" onValueClick={click} />],
  ["LineChart with every value prop", <LineChart key="l2" data={profit} x="quarter" {...ALL} {...range} {...extra} strings={strings} onValueClick={click} />],
];

describe.each(charts)("%s", (_, element) => {
  it("lets no chart prop reach the DOM", () => {
    const { container } = render(element);
    const leaked = Array.from(container.querySelectorAll("*")).flatMap((el) =>
      el
        .getAttributeNames()
        // aria-label is the chart's name; width and height are the SVG's own size.
        .filter((name) => name !== "aria-label" && !(el instanceof SVGElement && name === "height") && CHART_PROP_KEYS.has(name)),
    );
    expect(leaked).toEqual([]);
  });

  it("puts only vane-chart classes on its own elements; VaneUI components bring their theme", () => {
    const { container } = render(element);
    const own = Array.from(container.querySelectorAll("*"))
      .filter((el) => !el.closest("[data-vane-type]"))
      .flatMap((el) => Array.from(el.classList))
      .filter((c) => !c.startsWith("vane-chart"));
    expect(own).toEqual([]);
  });
});
