import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { AreaChart, BarChart, BarList, DonutChart, LineChart, Sparkline } from "../index";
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
};

/** The value props, set too. */
const strings = { hint: "Pfeiltasten", noData: "Keine Daten" };
const click = () => {};
const range = { min: -50, max: 100 };

const charts: [string, ReactElement][] = [
  ["LineChart", <LineChart key="l" data={revenue} x="month" {...ALL} {...range} strings={strings} onValueClick={click} />],
  ["AreaChart", <AreaChart key="a" data={revenue} x="month" {...ALL} {...range} strings={strings} onValueClick={click} />],
  ["BarChart", <BarChart key="b" data={profit} x="quarter" {...ALL} {...range} strings={strings} onValueClick={click} highlight={1} />],
  ["DonutChart", <DonutChart key="d" data={regions} {...ALL} strings={strings} onValueClick={click} />],
  ["Sparkline", <Sparkline key="s" data={[1, 3, 2]} {...ALL} {...range} strings={strings} />],
  ["BarList", <BarList key="bl" data={pages} {...ALL} strings={strings} onValueClick={click} />],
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
