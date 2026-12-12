"use client";
// LineChart and AreaChart share one renderer: an area is a line with a fill under it.
import { useId } from "react";
import type { CSSProperties, Ref } from "react";
import type { ChartCurveProps, Point } from "./core";
import { CURVES, cssId, domProps, linePath, niceTicks, pick, pt, runs, tickFormatter, valueRange, yOf } from "./core";
import type { CartesianProps } from "./cartesian";
import { cartesianBase, categoryLabels } from "./cartesian";
import { Frame, GridLines, Legend, ReferenceLines, Tooltip, describeRows } from "./frame";
import { useExplore } from "./explore";

export type LineChartProps<T extends object = Record<string, unknown>> = CartesianProps<T> &
  ChartCurveProps & {
    /** A dot on every point */
    dots?: boolean;
  };

export type AreaChartProps<T extends object = Record<string, unknown>> = LineChartProps<T> & {
  /** Each series drawn on top of the ones before it, so the top line is the total */
  stacked?: boolean;
  /** A flat fill instead of one that fades towards the baseline */
  noGradient?: boolean;
};

type Row = Record<string, unknown>;

export function useLineArea(p: AreaChartProps<Row>, ref: Ref<HTMLElement>, area: boolean) {
  const { size, g, series, format, label, showLegend, table, title, rowsAt, exploreText } = cartesianBase(p);
  const curve = pick(p, CURVES, "curveSmooth");
  const id = cssId(useId());
  const n = p.data.length;
  const xPos = (i: number) => (n <= 1 ? 50 : (i * 100) / (n - 1));
  const stacked = area && !!p.stacked;
  const kind = area ? ("square" as const) : ("line" as const);

  // Stacked areas draw each series on top of the ones before it.
  const below = (si: number, i: number) => series.slice(0, si).reduce((sum, s) => sum + (s.values[i] ?? 0), 0);
  const tops = series.map((s, si) => s.values.map((v, i) => (v == null ? null : stacked ? below(si, i) + v : v)));

  const all = tops.flat().filter((v): v is number => v != null);
  const refs = (p.referenceLines ?? []).map((r) => r.y);
  const values = [...all, ...refs];
  const lo = values.length ? Math.min(...values) : 0;
  const hi = values.length ? Math.max(...values) : 1;
  // Areas start at zero; lines get a little room above and below, unless `min` or `max` is set.
  const pad = area ? 0 : (hi - lo) * 0.05;
  const ticks = niceTicks(...valueRange(area ? Math.min(0, lo) : lo, hi, p, pad), g.ticks);
  const tickText = tickFormatter(p.format, p.locale, Math.max(Math.abs(ticks[0]), Math.abs(ticks[ticks.length - 1])));
  const y = (v: number) => yOf(v, ticks);
  const baseline = y(Math.min(ticks[0], Math.max(ticks[ticks.length - 1], 0)));

  const positions = Array.from({ length: n }, (_, i) => xPos(i));
  const explore = useExplore({
    count: n,
    positions,
    axis: "x",
    label,
    enabled: !p.noTooltip && series.length > 0,
    describe: (i) => describeRows(title(i), rowsAt(i, kind)),
    ...exploreText,
  });
  const a = explore.active;

  const svg = (
    <>
      {!p.noGrid && <GridLines ticks={ticks} pos={y} />}
      {area && (
        <defs>
          {series.map((s, si) => (
            <linearGradient key={si} id={`${id}-${si}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" style={{ stopColor: s.color, stopOpacity: p.noGradient ? 0.14 : 0.24 }} />
              <stop offset="1" style={{ stopColor: s.color, stopOpacity: p.noGradient ? 0.14 : 0.02 }} />
            </linearGradient>
          ))}
        </defs>
      )}
      {area &&
        series.map((s, si) =>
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
      {series.map((s, si) =>
        runs(tops[si], xPos, y).map((run, ri) => (
          <path
            key={`${s.key}-line-${ri}`}
            className="vane-chart-line"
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
      <ReferenceLines lines={p.referenceLines ?? []} pos={y} format={format} />
      {p.dots && series.map((s, si) => tops[si].map((v, i) => (v == null ? null : dot(`${s.key}-${i}`, i, v, s.color, g.dot))))}
      {a != null && (
        <>
          <span className="vane-chart-crosshair" style={{ left: `${xPos(a)}%` }} />
          {series.map((s, si) => (tops[si][a] == null ? null : dot(`${s.key}-active`, a, tops[si][a] as number, s.color, g.dot + 2, true)))}
          <Tooltip x={xPos(a)} y={0} title={title(a)} rows={rowsAt(a, kind)} />
        </>
      )}
      <span {...explore.hintProps} />
    </>
  );

  return (
    <Frame
      figureRef={ref}
      rootProps={domProps(p)}
      className={p.className}
      style={p.style}
      size={size}
      height={p.height ?? g.height}
      yLabels={ticks.map((t) => ({ text: tickText(t), pos: y(t) }))}
      xLabels={categoryLabels(p.data, p.x, xPos)}
      showY={!p.noYAxis}
      showX={!p.noXAxis}
      svg={svg}
      overlay={overlay}
      plotProps={explore.plotProps}
      legend={showLegend ? <Legend items={series.map((s) => ({ label: s.label, color: s.color, kind: s.dashed ? "dash" : kind }))} /> : undefined}
      after={
        <>
          {table}
          <span {...explore.liveProps} />
        </>
      }
    />
  );
}
