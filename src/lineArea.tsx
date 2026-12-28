"use client";
// LineChart and AreaChart share one renderer: an area is a line with a fill under it.
import { useId } from "react";
import type { CSSProperties, Ref } from "react";
import type { ChartCurveProps, Point, XValue } from "./core";
import { CURVES, cssId, domProps, linePath, patternOf, linearScale, logScale, pick, pt, runs, tickFormatter, toTime, valueRange } from "./core";
import type { CartesianProps } from "./cartesian";
import { cartesianBase, categoryLabels, fitLabels } from "./cartesian";
import { Frame, GridLines, ReferenceLines, ReferenceRanges, Tooltip, describeRows, rangeValues } from "./frame";
import { useExplore, useHidden } from "./explore";

export type LineChartProps<T extends object = Record<string, unknown>> = CartesianProps<T> &
  ChartCurveProps & {
    /** A dot on every point */
    dots?: boolean;
    /** A log scale on the value axis, for values that span several powers of ten; values at or below zero are left out */
    logScale?: boolean;
  };

export type AreaChartProps<T extends object = Record<string, unknown>> = Omit<LineChartProps<T>, "logScale"> & {
  /** Each series drawn on top of the ones before it, so the top line is the total */
  stacked?: boolean;
  /** A flat fill instead of one that fades towards the baseline */
  noGradient?: boolean;
};

type Row = Record<string, unknown>;

export function useLineArea(p: AreaChartProps<Row> & { logScale?: boolean }, ref: Ref<HTMLElement>, area: boolean) {
  const [hidden, toggle] = useHidden();
  const { size, g, shown, format, label, legend, table, title, category, times, time, xIndex, rowsAt, contentAt, exploreText } = cartesianBase(p, hidden, toggle);
  const curve = pick(p, CURVES, "curveSmooth");
  const id = cssId(useId());
  const n = p.data.length;
  const stacked = area && !!p.stacked;
  const log = !area && !!p.logScale;
  const kind = () => (area ? ("area" as const) : ("line" as const));

  // The x positions: even steps for categories, proportional to the time on a time axis.
  const t0 = times ? Math.min(...times) : 0;
  const tSpan = times ? Math.max(...times) - t0 : 0;
  const timePos = (t: number) => (tSpan > 0 ? ((t - t0) / tSpan) * 100 : 50);
  const xPos = (i: number) => (times ? timePos(times[i]) : n <= 1 ? 50 : (i * 100) / (n - 1));

  // Stacked areas draw each series on top of the ones before it.
  const below = (si: number, i: number) => shown.slice(0, si).reduce((sum, s) => sum + (s.values[i] ?? 0), 0);
  const tops = shown.map((s, si) => s.values.map((v, i) => (v == null || (log && v <= 0) ? null : stacked ? below(si, i) + v : v)));

  const all = tops.flat().filter((v): v is number => v != null);
  const refs = [...(p.referenceLines ?? []).map((r) => r.y), ...rangeValues(p.referenceRanges)].filter((v) => !log || v > 0);
  const values = [...all, ...refs];
  const lo = values.length ? Math.min(...values) : 0;
  const hi = values.length ? Math.max(...values) : 1;
  // Areas start at zero; lines get a little room above and below, unless `min` or `max` is set. The
  // room never crosses zero, as on a scatter chart: counts that start at 0 keep 0 as their lowest tick.
  const pad = area ? 0 : (hi - lo) * 0.05;
  const [vlo, vhi] = valueRange(area ? Math.min(0, lo) : lo, hi, p, pad);
  const scale = log
    ? logScale(...valueRange(lo, hi, p))
    : linearScale(p.min == null && lo >= 0 ? Math.max(0, vlo) : vlo, p.max == null && hi <= 0 ? Math.min(0, vhi) : vhi, g.ticks);
  const ticks = scale.ticks;
  const tickText = tickFormatter(p.format, p.locale, ticks);
  const y = scale.pos;
  const baseline = y(log ? ticks[ticks.length - 1] : Math.min(ticks[0], Math.max(ticks[ticks.length - 1], 0)));

  const positions = Array.from({ length: n }, (_, i) => xPos(i));
  const explore = useExplore({
    count: n,
    positions,
    axis: "x",
    label,
    // with every series hidden there is nothing to read: the plot is a picture, not a tab stop
    enabled: !p.noTooltip && shown.length > 0,
    describe: (i) => describeRows(title(i), rowsAt(i, kind)),
    ...exploreText,
  });
  const a = explore.active;

  // An x band: between two dates on a time axis, else between two categories, half a step wider.
  const half = n > 1 ? 50 / (n - 1) : 50;
  const xspan = (from: XValue, to: XValue): [number, number] | null => {
    if (times) {
      const a = toTime(from, true);
      const b = toTime(to, true);
      return a == null || b == null ? null : [timePos(a), timePos(b)];
    }
    const i = xIndex(from);
    const j = xIndex(to);
    return i < 0 || j < 0 ? null : [Math.min(xPos(i), xPos(j)) - half, Math.max(xPos(i), xPos(j)) + half];
  };

  const svg = (
    <>
      {area && (
        <defs>
          {shown.map((s, si) => (
            <linearGradient key={s.key} id={`${id}-${si}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" style={{ stopColor: s.color, stopOpacity: p.noGradient ? 0.14 : 0.24 }} />
              <stop offset="1" style={{ stopColor: s.color, stopOpacity: p.noGradient ? 0.14 : 0.02 }} />
            </linearGradient>
          ))}
        </defs>
      )}
      {area &&
        shown.map((s, si) =>
          runs(tops[si], xPos, y).map((run, ri) => {
            const top = linePath(run.points, curve);
            const first = run.points[0];
            const last = run.points[run.points.length - 1];
            // A stacked area closes onto the top of the series below it, along the same curve.
            const close =
              stacked && si > 0
                ? " " + linePath(run.indexes.map((i) => [xPos(i), y(below(si, i))] as Point).reverse(), curve).replace(/^M/, "L") + " Z"
                : ` L${pt([last[0], baseline])} L${pt([first[0], baseline])} Z`;
            return <path key={`${s.key}-${ri}`} className="vane-chart-area" d={top + close} fill={`url(#${id}-${si})`} />;
          }),
        )}
      {shown.map((s, si) =>
        runs(tops[si], xPos, y).map((run, ri) => (
          <path
            key={`${s.key}-line-${ri}`}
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
  );

  const dot = (key: string, i: number, v: number, color: string, sizePx: number, active?: boolean) => (
    <span
      key={key}
      className="vane-chart-dot"
      data-active={active ? "" : undefined}
      style={{ left: `${xPos(i)}%`, top: `${y(v)}%`, "--vane-chart-dot": color, "--vane-chart-dot-size": `${sizePx}px` } as CSSProperties}
    />
  );

  const overlay = (
    <>
      <ReferenceRanges ranges={p.referenceRanges ?? []} ypos={y} xspan={xspan} />
      <ReferenceLines lines={p.referenceLines ?? []} pos={y} format={format} />
      {p.dots && shown.map((s, si) => tops[si].map((v, i) => (v == null ? null : dot(`${s.key}-${i}`, i, v, s.color, g.dot))))}
      {a != null && (
        <>
          <span className="vane-chart-crosshair" style={{ left: `${xPos(a)}%` }} />
          {shown.map((s, si) => (tops[si][a] == null ? null : dot(`${s.key}-active`, a, tops[si][a] as number, s.color, g.dot + 2, true)))}
          <Tooltip x={xPos(a)} y={0} title={title(a)} rows={rowsAt(a, kind)} content={contentAt(a)} />
        </>
      )}
      <span {...explore.hintProps} />
    </>
  );

  // On a time axis the labels sit at round times; on a category axis, at every row.
  const xLabels =
    times && time ? fitLabels(time.ticks.map((tick) => ({ text: tick.text, pos: timePos(tick.time) })), g.text) : categoryLabels(n, category, xPos, g.text);

  return (
    <Frame
      figureRef={ref}
      rootProps={domProps(p)}
      className={p.className}
      style={p.style}
      size={size}
      animate={p.animate}
      height={p.height ?? g.height}
      yLabels={ticks.map((t) => ({ text: tickText(t), pos: y(t) }))}
      xLabels={xLabels.labels}
      xPlans={xLabels.plans}
      showY={!p.noYAxis}
      showX={!p.noXAxis}
      grid={p.noGrid ? null : <GridLines ticks={ticks} pos={y} />}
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
