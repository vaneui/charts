"use client";
import { forwardRef } from "react";
import type { CSSProperties, ReactElement, Ref, RefAttributes } from "react";
import type { ChartCurveProps, ChartShapeProps, XValue } from "./core";
import { CURVES, SHAPES, corner, domProps, linePath, linearScale, muted, patternOf, pick, runs, tickFormatter, valueRange } from "./core";
import type { CartesianProps } from "./cartesian";
import { cartesianBase, categoryLabels } from "./cartesian";
import { Frame, GridLines, ReferenceLines, ReferenceRanges, Tooltip, describeRows, rangeValues } from "./frame";
import { useExplore, useHidden } from "./explore";

export type BarChartProps<T extends object = Record<string, unknown>> = CartesianProps<T> &
  ChartShapeProps & {
    /** The series of a row drawn end to end, so each bar is the total; losses go below zero */
    stacked?: boolean;
    /** Bars that run left to right, with the categories down the side */
    horizontal?: boolean;
    /** The index of the one bar the story is about; the others take a muted step of the colour, still 3:1 on the card */
    highlight?: number;
  };

export type BarChartComponent = (<T extends object>(props: BarChartProps<T> & RefAttributes<HTMLElement>) => ReactElement | null) & {
  displayName?: string;
};

/** The space between the bars of a group, and between stacked parts, in px. */
const GAP = 2;

type Row = Record<string, unknown>;

/**
 * The bar renderer, shared with ComboChart: `lineKeys` names the series drawn as lines through
 * the middle of each category instead of as bars.
 */
export function useBars(p: BarChartProps<Row> & ChartCurveProps & { dots?: boolean }, ref: Ref<HTMLElement>, lineKeys?: ReadonlySet<string>) {
  const [hidden, toggle] = useHidden();
  const { size, g, shown, format, label, legend, table, title, category, xIndex, rowsAt, contentAt, exploreText } = cartesianBase(p, hidden, toggle);
  const shape = pick(p, SHAPES, "rounded");
  const curve = pick(p, CURVES, "curveSmooth");
  const isLine = (key: string) => !!lineKeys?.has(key);
  const barSeries = shown.filter((s) => !isLine(s.key));
  const lineSeries = shown.filter((s) => isLine(s.key));
  const kind = (s: { key: string }) => (isLine(s.key) ? ("line" as const) : ("square" as const));
  const n = p.data.length;
  const k = barSeries.length;
  const horizontal = !!p.horizontal && !lineKeys;
  const stacked = !!p.stacked;

  // The value range: stacks add up separately above and below zero.
  const ends = p.data.map((_, i) => {
    let up = 0;
    let down = 0;
    for (const s of barSeries) {
      const v = s.values[i] ?? 0;
      if (v >= 0) up += v;
      else down += v;
    }
    return [up, down];
  });
  const values = [
    ...(stacked ? ends.flat() : barSeries.flatMap((s) => s.values.filter((v): v is number => v != null))),
    ...lineSeries.flatMap((s) => s.values.filter((v): v is number => v != null)),
  ];
  const refs = [...(p.referenceLines ?? []).map((r) => r.y), ...rangeValues(p.referenceRanges)];
  // Bars always start at zero; `min` and `max` push the axis further out.
  const scale = linearScale(...valueRange(Math.min(0, ...values, ...refs), Math.max(0, ...values, ...refs), p), horizontal ? Math.max(3, g.ticks - 2) : g.ticks);
  const ticks = scale.ticks;
  const tickText = tickFormatter(p.format, p.locale, ticks);
  // The value axis: from the top of a vertical plot, from the start of a horizontal one.
  const valuePos = (v: number) => (horizontal ? 100 - scale.pos(v) : scale.pos(v));
  const slot = n ? 100 / n : 100;
  const center = (i: number) => (i + 0.5) * slot;
  const radius = g.radius;
  const lanes = stacked ? 1 : Math.max(1, k);
  const width = `min(${g.barMax}px, calc(${slot}% * ${horizontal ? 0.7 : 0.6} / ${lanes}))`;

  const positions = Array.from({ length: n }, (_, i) => center(i));
  const explore = useExplore({
    count: n,
    positions,
    axis: horizontal ? "y" : "x",
    label,
    // with every series hidden there is nothing to read: the plot is a picture, not a tab stop
    enabled: !p.noTooltip && shown.length > 0,
    describe: (i) => describeRows(title(i), rowsAt(i, kind)),
    ...exploreText,
  });
  const a = explore.active;

  // The far end of row i's longest bar, where its tooltip opens on a horizontal chart.
  const rowEnd = (i: number) => Math.max(valuePos(0), ...(stacked ? [valuePos(ends[i][0])] : barSeries.map((s) => valuePos(s.values[i] ?? 0))));

  const bars = p.data.flatMap((_, i) => {
    let up = 0;
    let down = 0;
    const lastUp = barSeries.reduce((acc, s, si) => ((s.values[i] ?? 0) > 0 ? si : acc), -1);
    const lastDown = barSeries.reduce((acc, s, si) => ((s.values[i] ?? 0) < 0 ? si : acc), -1);
    return barSeries.map((s, si) => {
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
            borderRadius: positive ? `0 ${corner(shape, end)} ${corner(shape, end)} 0` : `${corner(shape, end)} 0 0 ${corner(shape, end)}`,
            background: dim ? muted(s.color, 30) : s.color,
          }
        : {
            left: cross,
            width,
            top: gapped && !positive ? `calc(${start}% + ${GAP}px)` : `${start}%`,
            height: gapped ? `max(0px, calc(${length}% - ${GAP}px))` : `${length}%`,
            borderRadius: positive ? `${corner(shape, end)} ${corner(shape, end)} 0 0` : `0 0 ${corner(shape, end)} ${corner(shape, end)}`,
            background: dim ? muted(s.color, 30) : s.color,
          };
      // The way a bar grows when the chart animates in: away from the zero line.
      const grow = p.animate ? (horizontal ? (positive ? "right" : "left") : positive ? "up" : "down") : undefined;
      // A stacked part grows from the zero line too, so the stack rises as one bar.
      if (grow && stacked && length > 0) {
        const origin = `${Math.round(((valuePos(0) - start) / length) * 1000) / 10}%`;
        style.transformOrigin = horizontal ? `${origin} 50%` : `50% ${origin}`;
      }
      return (
        <span
          key={`${i}-${s.key}`}
          className="vane-chart-bar"
          data-series={p.onValueClick ? s.key : undefined}
          data-pattern={patternOf(s.index)}
          data-dim={dim ? "" : undefined}
          data-grow={grow}
          style={style}
        />
      );
    });
  });

  // Lines of a combo chart pass through the middle of each category.
  const svg = lineSeries.length ? (
    <>
      {lineSeries.map((s) =>
        runs(s.values, center, valuePos).map((run, ri) => (
          <path
            key={`${s.key}-${ri}`}
            className="vane-chart-line"
            data-pattern={s.dashed ? undefined : patternOf(s.index)}
            d={linePath(run.points, curve)}
            fill="none"
            style={{ stroke: s.color }}
            strokeWidth={g.stroke}
            strokeDasharray={s.dashed ? "4 4" : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        )),
      )}
    </>
  ) : null;
  const dot = (key: string, i: number, v: number, color: string, sizePx: number, active?: boolean) => (
    <span
      key={key}
      className="vane-chart-dot"
      data-active={active ? "" : undefined}
      style={{ left: `${center(i)}%`, top: `${valuePos(v)}%`, "--vane-chart-dot": color, "--vane-chart-dot-size": `${sizePx}px` } as CSSProperties}
    />
  );

  // An x band covers whole categories.
  const xspan = (from: XValue, to: XValue): [number, number] | null => {
    const i = xIndex(from);
    const j = xIndex(to);
    return i < 0 || j < 0 ? null : [Math.min(i, j) * slot, (Math.max(i, j) + 1) * slot];
  };

  const overlay = (
    <>
      <ReferenceRanges ranges={p.referenceRanges ?? []} ypos={valuePos} xspan={xspan} vertical={horizontal} />
      {a != null && (
        <span
          className="vane-chart-band"
          data-horizontal={horizontal ? "" : undefined}
          style={horizontal ? { top: `${a * slot}%`, height: `${slot}%` } : { left: `${a * slot}%`, width: `${slot}%` }}
        />
      )}
      {bars}
      <ReferenceLines lines={p.referenceLines ?? []} pos={valuePos} format={format} vertical={horizontal} />
      {p.dots && lineSeries.map((s) => s.values.map((v, i) => (v == null ? null : dot(`${s.key}-${i}`, i, v, s.color, g.dot))))}
      {a != null && lineSeries.map((s) => (s.values[a] == null ? null : dot(`${s.key}-active`, a, s.values[a] as number, s.color, g.dot + 2, true)))}
      {a != null && (
        <Tooltip
          x={horizontal ? Math.min(rowEnd(a), 96) : center(a)}
          y={horizontal ? center(a) : 0}
          middle={horizontal}
          gap={horizontal ? `${(g.barMax * lanes + GAP * (lanes - 1)) / 2 + 6}px` : undefined}
          title={title(a)}
          rows={rowsAt(a, kind)}
          content={contentAt(a)}
        />
      )}
      <span {...explore.hintProps} />
    </>
  );

  // Horizontal bars name every row: each sits beside its own bar, so they never run into each other.
  const fitted = horizontal ? undefined : categoryLabels(n, category, center, g.text);
  const categories = fitted ? fitted.labels : Array.from({ length: n }, (_, i) => ({ text: category(i), pos: center(i) }));
  const valueLabels = ticks.map((t) => ({ text: tickText(t), pos: valuePos(t) }));
  const height = p.height ?? (horizontal ? Math.max(1, n) * (g.barMax * lanes + GAP * (lanes - 1) + 14) : g.height);

  return (
    <Frame
      figureRef={ref}
      rootProps={domProps(p)}
      className={p.className}
      style={p.style}
      size={size}
      animate={p.animate}
      height={height}
      rowLabels={horizontal}
      yLabels={horizontal ? categories : valueLabels}
      xLabels={horizontal ? valueLabels : categories}
      xPlans={fitted?.plans}
      showY={!p.noYAxis}
      showX={!p.noXAxis}
      grid={p.noGrid ? null : <GridLines ticks={ticks} pos={valuePos} vertical={horizontal} />}
      svg={svg}
      overlay={overlay}
      plotProps={explore.plotProps}
      legend={legend(kind)}
      after={
        <>
          {table}
          <span {...explore.liveProps} />
        </>
      }
    />
  );
}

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
  return useBars(p, ref);
}) as unknown as BarChartComponent;

BarChart.displayName = "BarChart";
