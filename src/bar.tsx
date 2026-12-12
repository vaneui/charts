"use client";
import { forwardRef } from "react";
import type { CSSProperties, ReactElement, RefAttributes } from "react";
import type { ChartShapeProps } from "./core";
import { SHAPES, domProps, niceTicks, pick, tickFormatter, tint, valueRange, yOf } from "./core";
import type { CartesianProps } from "./cartesian";
import { cartesianBase, categoryLabels } from "./cartesian";
import { Frame, GridLines, Legend, ReferenceLines, Tooltip, describeRows } from "./frame";
import { useExplore } from "./explore";

export type BarChartProps<T extends object = Record<string, unknown>> = CartesianProps<T> &
  ChartShapeProps & {
    /** The series of a row drawn end to end, so each bar is the total; losses go below zero */
    stacked?: boolean;
    /** Bars that run left to right, with the categories down the side */
    horizontal?: boolean;
    /** The index of the one bar the story is about; the others take a lighter tint */
    highlight?: number;
  };

export type BarChartComponent = (<T extends object>(props: BarChartProps<T> & RefAttributes<HTMLElement>) => ReactElement | null) & {
  displayName?: string;
};

/** The space between the bars of a group, and between stacked parts, in px. */
const GAP = 2;

/**
 * Bars that compare amounts: grouped, stacked (with losses below zero) or horizontal.
 *
 * ```tsx
 * <BarChart data={sales} x="month" pill highlight={10} />
 * <BarChart data={plans} x="month" stacked />
 * <BarChart data={pages} x="page" horizontal />
 * ```
 */
export const BarChart = forwardRef<HTMLElement, BarChartProps>(function BarChart(p, ref) {
  const { size, g, series, format, label, showLegend, table, title, rowsAt, exploreText } = cartesianBase(p);
  const shape = pick(p, SHAPES, "rounded");
  const n = p.data.length;
  const k = series.length;
  const horizontal = !!p.horizontal;
  const stacked = !!p.stacked;

  // The value range: stacks add up separately above and below zero.
  const ends = p.data.map((_, i) => {
    let up = 0;
    let down = 0;
    for (const s of series) {
      const v = s.values[i] ?? 0;
      if (v >= 0) up += v;
      else down += v;
    }
    return [up, down];
  });
  const values = stacked ? ends.flat() : series.flatMap((s) => s.values.filter((v): v is number => v != null));
  const refs = (p.referenceLines ?? []).map((r) => r.y);
  // Bars always start at zero; `min` and `max` push the axis further out.
  const ticks = niceTicks(...valueRange(Math.min(0, ...values, ...refs), Math.max(0, ...values, ...refs), p), horizontal ? Math.max(3, g.ticks - 2) : g.ticks);
  const tickText = tickFormatter(p.format, p.locale, Math.max(Math.abs(ticks[0]), Math.abs(ticks[ticks.length - 1])));
  // The value axis: from the top of a vertical plot, from the start of a horizontal one.
  const valuePos = (v: number) => (horizontal ? 100 - yOf(v, ticks) : yOf(v, ticks));
  const slot = n ? 100 / n : 100;
  const center = (i: number) => (i + 0.5) * slot;
  const radius = shape === "pill" ? 999 : shape === "sharp" ? 0 : g.radius;
  const lanes = stacked ? 1 : Math.max(1, k);
  const width = `min(${g.barMax}px, calc(${slot}% * ${horizontal ? 0.7 : 0.6} / ${lanes}))`;

  const positions = Array.from({ length: n }, (_, i) => center(i));
  const explore = useExplore({
    count: n,
    positions,
    axis: horizontal ? "y" : "x",
    label,
    enabled: !p.noTooltip && k > 0,
    describe: (i) => describeRows(title(i), rowsAt(i, "square")),
    ...exploreText,
  });
  const a = explore.active;

  // The far end of row i's longest bar, where its tooltip opens on a horizontal chart.
  const rowEnd = (i: number) => Math.max(valuePos(0), ...(stacked ? [valuePos(ends[i][0])] : series.map((s) => valuePos(s.values[i] ?? 0))));

  const bars = p.data.flatMap((_, i) => {
    let up = 0;
    let down = 0;
    const lastUp = series.reduce((acc, s, si) => ((s.values[i] ?? 0) > 0 ? si : acc), -1);
    const lastDown = series.reduce((acc, s, si) => ((s.values[i] ?? 0) < 0 ? si : acc), -1);
    return series.map((s, si) => {
      const v = s.values[i];
      if (v == null || v === 0) return null;
      const from = stacked ? (v > 0 ? up : down) : 0;
      if (stacked) {
        if (v > 0) up += v;
        else down += v;
      }
      const p1 = valuePos(from);
      const p2 = valuePos(from + v);
      const start = Math.min(p1, p2);
      const length = Math.abs(p2 - p1);
      // Only the data end is round: a stacked bar's outer part, every bar of a group.
      const end = !stacked || (v > 0 ? si === lastUp : si === lastDown) ? radius : 0;
      // A stacked part that does not start at zero leaves a gap to the part below it.
      const gapped = stacked && from !== 0;
      const lane = stacked ? 0 : si - (lanes - 1) / 2;
      const cross = `calc(${center(i)}% + ${lane} * (${width} + ${GAP}px) - ${width} / 2)`;
      const dim = p.highlight != null && p.highlight !== i;
      const positive = v > 0;
      const style: CSSProperties = horizontal
        ? {
            top: cross,
            height: width,
            left: gapped && positive ? `calc(${start}% + ${GAP}px)` : `${start}%`,
            width: gapped ? `max(0px, calc(${length}% - ${GAP}px))` : `${length}%`,
            borderRadius: positive ? `0 ${end}px ${end}px 0` : `${end}px 0 0 ${end}px`,
            background: dim ? tint(s.color, 32) : s.color,
          }
        : {
            left: cross,
            width,
            top: gapped && !positive ? `calc(${start}% + ${GAP}px)` : `${start}%`,
            height: gapped ? `max(0px, calc(${length}% - ${GAP}px))` : `${length}%`,
            borderRadius: positive ? `${end}px ${end}px 0 0` : `0 0 ${end}px ${end}px`,
            background: dim ? tint(s.color, 32) : s.color,
          };
      return <span key={`${i}-${s.key}`} className="vane-chart-bar" data-series={p.onValueClick ? s.key : undefined} data-dim={dim ? "" : undefined} style={style} />;
    });
  });

  const overlay = (
    <>
      {a != null && (
        <span
          className="vane-chart-band"
          data-horizontal={horizontal ? "" : undefined}
          style={horizontal ? { top: `${a * slot}%`, height: `${slot}%` } : { left: `${a * slot}%`, width: `${slot}%` }}
        />
      )}
      {bars}
      <ReferenceLines lines={p.referenceLines ?? []} pos={valuePos} format={format} vertical={horizontal} />
      {a != null && (
        <Tooltip
          x={horizontal ? Math.min(rowEnd(a), 96) : center(a)}
          y={horizontal ? center(a) : 0}
          middle={horizontal}
          title={title(a)}
          rows={rowsAt(a, "square")}
        />
      )}
      <span {...explore.hintProps} />
    </>
  );

  const categories = categoryLabels(p.data, p.x, center);
  const valueLabels = ticks.map((t) => ({ text: tickText(t), pos: valuePos(t) }));
  const height = p.height ?? (horizontal ? Math.max(1, n) * (g.barMax * lanes + GAP * (lanes - 1) + 14) : g.height);

  return (
    <Frame
      figureRef={ref}
      rootProps={domProps(p)}
      className={p.className}
      style={p.style}
      size={size}
      height={height}
      rowLabels={horizontal}
      yLabels={horizontal ? categories.map((l) => ({ ...l, thin: undefined })) : valueLabels}
      xLabels={horizontal ? valueLabels : categories}
      showY={!p.noYAxis}
      showX={!p.noXAxis}
      svg={p.noGrid ? null : <GridLines ticks={ticks} pos={valuePos} vertical={horizontal} />}
      overlay={overlay}
      plotProps={explore.plotProps}
      legend={showLegend ? <Legend items={series.map((s) => ({ label: s.label, color: s.color, kind: "square" }))} /> : undefined}
      after={
        <>
          {table}
          <span {...explore.liveProps} />
        </>
      }
    />
  );
}) as unknown as BarChartComponent;

BarChart.displayName = "BarChart";
