"use client";
import { forwardRef } from "react";
import type { ReactElement, RefAttributes } from "react";
import type { AreaChartProps } from "./lineArea";
import { useLineArea } from "./lineArea";

export type { AreaChartProps } from "./lineArea";

export type AreaChartComponent = (<T extends object>(props: AreaChartProps<T> & RefAttributes<HTMLElement>) => ReactElement | null) & {
  displayName?: string;
};

/**
 * A filled line: one total over time, or parts stacked into a total.
 *
 * ```tsx
 * <AreaChart data={traffic} x="day" />
 * <AreaChart data={plans} x="month" stacked noGradient />
 * ```
 */
export const AreaChart = forwardRef<HTMLElement, AreaChartProps>(function AreaChart(props, ref) {
  return useLineArea(props, ref, true);
}) as unknown as AreaChartComponent;

AreaChart.displayName = "AreaChart";
