import { render } from "@testing-library/react";
import { BarChart, BarList, FunnelChart, Heatmap, Sparkline, StatusTracker } from "../index";
import { pages, profit, visits } from "./data";

// Every @vaneui/ui corner is multiplied by --br-scale, so an app that squares or softens its corners
// with one variable gets the same corners on its charts. Pill and sharp keep their shape.

const week = [
  { d: "Mon", am: 1, pm: 2 },
  { d: "Tue", am: 3, pm: 4 },
];
const days = [
  { label: "Nov 1", status: "success" as const },
  { label: "Nov 2", status: "danger" as const },
];
const steps = [
  { label: "Visited", value: 100 },
  { label: "Paid", value: 20 },
];

const charts = (shape: { pill?: boolean; sharp?: boolean }) =>
  [
    ["vertical bars", <BarChart key="b" data={visits} x="day" {...shape} />, ".vane-chart-bar"],
    ["horizontal bars", <BarChart key="h" data={visits} x="day" horizontal {...shape} />, ".vane-chart-bar"],
    ["stacked bars", <BarChart key="s" data={profit} x="quarter" stacked {...shape} />, ".vane-chart-bar"],
    ["funnel steps", <FunnelChart key="f" data={steps} {...shape} />, ".vane-chart-bar"],
    ["heatmap cells", <Heatmap key="m" data={week} y="d" {...shape} />, ".vane-chart-cell"],
    ["status blocks", <StatusTracker key="t" data={days} {...shape} />, ".vane-chart-block"],
    ["spark bars", <Sparkline key="p" data={[2, 4, 8]} bars {...shape} />, ".vane-chart-spark-bar"],
    ["bar list bars", <BarList key="l" data={pages} {...shape} />, ".vane-chart-list-bar"],
  ] as const;

/** The corners of a border-radius value, split at the spaces outside brackets. */
function split(value: string) {
  const parts: string[] = [];
  let depth = 0;
  let part = "";
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === " " && depth === 0) {
      if (part) parts.push(part);
      part = "";
    } else part += ch;
  }
  if (part) parts.push(part);
  return parts;
}

const cornersOf = (container: HTMLElement, selector: string) =>
  Array.from(container.querySelectorAll<HTMLElement>(selector)).map((el) => el.style.borderRadius);

describe("rounded corners", () => {
  it.each(charts({}))("%s follow --br-scale", (_, chart, selector) => {
    const { container } = render(chart);
    const corners = cornersOf(container, selector);
    expect(corners.length).toBeGreaterThan(1);
    // every corner that is round at all is scaled; the flat ends of bars stay 0
    for (const value of corners) {
      const round = split(value).filter((c) => c !== "0" && c !== "0px");
      expect(round.length).toBeGreaterThan(0);
      for (const c of round) expect(c).toMatch(/var\(--br-scale, 1\)|var\(--vane-chart-list-radius\)/);
    }
  });

  it.each(charts({ pill: true }))("%s keep a pill a pill", (_, chart, selector) => {
    const { container } = render(chart);
    for (const value of cornersOf(container, selector)) {
      expect(value).toContain("999px");
      expect(value).not.toContain("--br-scale");
    }
  });

  it.each(charts({ sharp: true }))("%s keep sharp corners square", (_, chart, selector) => {
    const { container } = render(chart);
    for (const value of cornersOf(container, selector)) expect(split(value).every((c) => c === "0" || c === "0px")).toBe(true);
  });
});
