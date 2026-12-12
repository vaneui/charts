"use client";
import { forwardRef } from "react";
import type { ReactElement, RefAttributes } from "react";
import type { ChartCurveProps } from "./core";
import type { BarChartProps } from "./bar";
import type { ChartSeries } from "./cartesian";
import { useBars } from "./bar";

export type ComboChartProps<T extends object = Record<string, unknown>> = Omit<BarChartProps<T>, "series" | "horizontal"> &
  ChartCurveProps & {
    /** The series drawn as bars; by default every number key of the first row but the last */
    bars?: readonly ChartSeries<T>[];
    /** The series drawn as lines through the middle of each category; by default the last number key */
    lines?: readonly ChartSeries<T>[];
    /** A dot on every point of the lines */
    dots?: boolean;
  };

export type ComboChartComponent = (<T extends object>(props: ComboChartProps<T> & RefAttributes<HTMLElement>) => ReactElement | null) & {
  displayName?: string;
};

type Row = Record<string, unknown>;
const keyOf = (s: ChartSeries<Row>) => (typeof s === "string" ? s : s.key);

/**
 * Bars and lines on one value axis: amounts with a target, an average or a forecast over them.
 * Both share the axis, so give them the same unit.
 *
 * ```tsx
 * <ComboChart data={sales} x="month" bars={["revenue"]} lines={[{ key: "target", dashed: true }]} />
 * ```
 */
export const ComboChart = forwardRef<HTMLElement, ComboChartProps>(function ComboChart(p, ref) {
  const first = (p.data[0] ?? {}) as Row;
  const numeric = Object.keys(first).filter((key) => key !== p.x && typeof first[key] === "number");
  const bars = (p.bars ?? (p.lines ? numeric.filter((key) => !p.lines!.some((l) => keyOf(l as ChartSeries<Row>) === key)) : numeric.slice(0, -1))) as ChartSeries<Row>[];
  const lines = (p.lines ?? (p.bars ? numeric.filter((key) => !p.bars!.some((b) => keyOf(b as ChartSeries<Row>) === key)) : numeric.slice(-1))) as ChartSeries<Row>[];
  const lineKeys = new Set(lines.map(keyOf));
  return useBars({ ...p, series: [...bars, ...lines] } as Parameters<typeof useBars>[0], ref, lineKeys);
}) as unknown as ComboChartComponent;

ComboChart.displayName = "ComboChart";
