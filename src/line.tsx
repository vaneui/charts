"use client";
import { forwardRef } from "react";
import type { ReactElement, RefAttributes } from "react";
import type { LineChartProps } from "./lineArea";
import { useLineArea } from "./lineArea";

export type { LineChartProps } from "./lineArea";

export type LineChartComponent = (<T extends object>(props: LineChartProps<T> & RefAttributes<HTMLElement>) => ReactElement | null) & {
  displayName?: string;
};

/**
 * Lines over time: trends and comparisons of a few series.
 *
 * ```tsx
 * <LineChart data={revenue} x="month" />
 * <LineChart data={revenue} x="month" series={["thisYear", { key: "lastYear", dashed: true }]} curveLinear dots />
 * ```
 */
export const LineChart = forwardRef<HTMLElement, LineChartProps>(function LineChart(props, ref) {
  return useLineArea(props, ref, false);
}) as unknown as LineChartComponent;

LineChart.displayName = "LineChart";
