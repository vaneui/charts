"use client";
import { forwardRef } from "react";
import type { CSSProperties, ComponentPropsWithoutRef, ReactElement, RefAttributes } from "react";
import type { ChartBaseProps, ChartFormat, ChartRangeProps, ChartRenderTooltip, ChartValue, XValue } from "./core";
import {
  APPEARANCES,
  GEOMETRY,
  SIZES,
  chartStrings,
  domProps,
  formatter,
  humanize,
  linearScale,
  logScale,
  patternOf,
  pick,
  seriesColor,
  tickFormatter,
  tint,
  toNumber,
  valueRange,
} from "./core";
import type { DataKey } from "./cartesian";
import { valueLabels } from "./cartesian";
import type { ReferenceLine, ReferenceRange, TooltipRow } from "./frame";
import { DataTable, Frame, GridLines, Legend, ReferenceLines, ReferenceRanges, Tooltip, describeRows, rangeValues } from "./frame";
import { useExplore, useHidden } from "./explore";

/** A number to read from each row: a data key, or a key with its own name. */
export type ScatterChartKey<T = Record<string, unknown>> =
  | DataKey<T>
  | {
      /** The data key */
      key: DataKey<T>;
      /** The name in the tooltip, the data table and the chart's accessible name; by default the key in words */
      label?: string;
    };

export type ScatterChartProps<T extends object = Record<string, unknown>> = ChartBaseProps &
  ChartRangeProps & {
    /** One row per point */
    data: readonly T[];
    /** The key of each point's value along the x axis (a number), or `{ key, label }` to name it */
    x: ScatterChartKey<T>;
    /** The key of each point's value up the y axis (a number), or `{ key, label }` to name it */
    y: ScatterChartKey<T>;
    /** The key of a third number that sizes each point: a bubble chart. `{ key, label }` names it */
    size?: ScatterChartKey<T>;
    /** The key of each point's group; every group is a series with its own colour */
    group?: DataKey<T>;
    /** The key of each point's name, the title of its tooltip */
    label?: DataKey<T>;
    /** How x values are written; `format` writes the y values */
    xFormat?: ChartFormat;
    /** How the `size` values are written; plain numbers by default, never the y format */
    sizeFormat?: ChartFormat;
    /** A log scale on the y axis; values at or below zero are left out */
    logScale?: boolean;
    /** Plot height in px; by default it follows the size */
    height?: number;
    /** Dashed lines across the plot at a y value */
    referenceLines?: readonly ReferenceLine[];
    /** Shaded bands between two y values (`y`) or two x values (`x`) */
    referenceRanges?: readonly ReferenceRange[];
    /** No grid lines */
    noGrid?: boolean;
    /** No value labels under the plot */
    noXAxis?: boolean;
    /** No value labels beside the plot */
    noYAxis?: boolean;
    /** A legend for one group too (two or more groups get one by default) */
    legend?: boolean;
    /** No legend */
    noLegend?: boolean;
    /** Each legend name is a button that hides or shows its group */
    legendToggle?: boolean;
    /** No tooltip or keyboard exploring: a static picture */
    noTooltip?: boolean;
    /** Steps of the chart's appearance instead of palette colours, strongest first, each at 3:1 or more on the card */
    monochrome?: boolean;
    /** The content of the hover card, in place of the point's values */
    renderTooltip?: ChartRenderTooltip<T>;
    /** Called with the point under the pointer on a click or tap, or the active point on Enter */
    onValueClick?: (value: ChartValue<T>) => void;
    className?: string;
    style?: CSSProperties;
  } & Omit<ComponentPropsWithoutRef<"figure">, "children" | "color">;

export type ScatterChartComponent = (<T extends object>(props: ScatterChartProps<T> & RefAttributes<HTMLElement>) => ReactElement | null) & {
  displayName?: string;
};

type Row = Record<string, unknown>;

const keyOf = (k: ScatterChartKey<Row>): string => (typeof k === "string" ? k : k.key);
const nameOf = (k: ScatterChartKey<Row>): string | undefined => (typeof k === "string" ? undefined : k.label);

/**
 * Points on two value axes: how two measures relate. A `size` key makes it a bubble chart, a
 * `group` key colours the points by group.
 *
 * ```tsx
 * <ScatterChart data={cities} x="income" y="rent" label="city" />
 * <ScatterChart data={countries} x="gdp" y="lifeExpectancy" size="population" group="continent" />
 * ```
 */
export const ScatterChart = forwardRef<HTMLElement, ScatterChartProps>(function ScatterChart(p, ref) {
  const size = pick(p, SIZES, "md");
  const base = pick(p, APPEARANCES, "accent");
  const g = GEOMETRY[size];
  const format = formatter(p.format, p.locale);
  const xFormat = formatter(p.xFormat, p.locale);
  const sizeFormat = formatter(p.sizeFormat, p.locale);
  const strings = chartStrings(p.strings);
  const log = !!p.logScale;
  const [hidden, toggle] = useHidden();
  const rows = p.data as readonly Row[];

  // Every point with both values, with its group; the groups in the order they first appear.
  const xKey = keyOf(p.x);
  const yKey = keyOf(p.y);
  const sizeKey = p.size ? keyOf(p.size) : "";
  const all = rows.flatMap((row, index) => {
    const x = toNumber(row[xKey]);
    const y = toNumber(row[yKey]);
    if (x == null || y == null || (log && y <= 0)) return [];
    return [{ index, x, y, s: p.size ? toNumber(row[sizeKey]) : null, group: p.group ? String(row[p.group] ?? "") : "" }];
  });
  const groupNames = p.group ? [...new Set(all.map((d) => d.group))] : [""];
  const colorOf = new Map(groupNames.map((name, i) => [name, seriesColor(undefined, i, groupNames.length, base, !!p.monochrome)]));
  const patternOfGroup = new Map(groupNames.map((name, i) => [name, patternOf(i)]));
  const points = all.filter((d) => !hidden.has(d.group)).sort((a, b) => a.x - b.x || a.y - b.y);

  const yName = nameOf(p.y) ?? humanize(yKey);
  const xName = nameOf(p.x) ?? humanize(xKey);
  const sizeName = p.size ? (nameOf(p.size) ?? humanize(sizeKey)) : "";
  const titleOf = (d: { index: number; group: string }) => (p.label ? String(rows[d.index][p.label] ?? "") : d.group || yName);

  // The axes: room of 5% around the points, unless `min` or `max` is set on y.
  const xs = [...points.map((d) => d.x), ...(p.referenceRanges ?? []).flatMap((r) => (r.x ? r.x.filter((v): v is number => typeof v === "number") : []))];
  const ys = [...points.map((d) => d.y), ...(p.referenceLines ?? []).map((r) => r.y), ...rangeValues(p.referenceRanges)].filter((v) => !log || v > 0);
  const xLo = xs.length ? Math.min(...xs) : 0;
  const xHi = xs.length ? Math.max(...xs) : 1;
  const yLo = ys.length ? Math.min(...ys) : 0;
  const yHi = ys.length ? Math.max(...ys) : 1;
  // Room of 5% beyond the points, but never across zero: positive data keeps a positive axis.
  const room = (lo: number, hi: number): [number, number] => {
    const pad = (hi - lo) * 0.05;
    return [lo >= 0 ? Math.max(0, lo - pad) : lo - pad, hi <= 0 ? Math.min(0, hi + pad) : hi + pad];
  };
  const xScale = linearScale(...room(xLo, xHi), g.ticks + 1);
  const yScale = log ? logScale(...valueRange(yLo, yHi, p)) : linearScale(...valueRange(...room(yLo, yHi), p), g.ticks);
  const xPos = (v: number) => 100 - xScale.pos(v);
  const yPos = yScale.pos;
  const xTicks = [...xScale.ticks].reverse();
  const xTickText = tickFormatter(p.xFormat, p.locale, Math.max(Math.abs(xTicks[0]), Math.abs(xTicks[xTicks.length - 1])));
  const yTickText = tickFormatter(p.format, p.locale, Math.max(Math.abs(yScale.ticks[0]), Math.abs(yScale.ticks[yScale.ticks.length - 1])));

  // A point is g.dot wide; a bubble's area follows its size value, up to five times that.
  const sMax = Math.max(0, ...all.map((d) => d.s ?? 0));
  const diameter = (d: { s: number | null }) => (p.size ? Math.max(g.dot, sMax > 0 && d.s != null && d.s > 0 ? Math.sqrt(d.s / sMax) * g.dot * 5 : g.dot) : g.dot);

  const rowsOf = (d: (typeof points)[number]): TooltipRow[] => {
    const color = colorOf.get(d.group) ?? "";
    const pattern = patternOfGroup.get(d.group);
    const out: TooltipRow[] = [
      { label: xName, value: xFormat(d.x), color, kind: "point", pattern },
      { label: yName, value: format(d.y), color, kind: "point", pattern },
    ];
    if (p.size && d.s != null) out.push({ label: sizeName, value: sizeFormat(d.s), color, kind: "point", pattern });
    return out;
  };
  // A name of the chart's own stays as written ("MRR by usage"); a key in words is lower-cased after "by".
  const label = p["aria-label"] ?? (all.length ? `${yName} by ${nameOf(p.x) ?? xName.toLowerCase()}` : strings.noData);

  const explore = useExplore({
    count: points.length,
    label,
    enabled: !p.noTooltip && points.length > 0,
    describe: (i) => describeRows(titleOf(points[i]), rowsOf(points[i])),
    // The nearest point to the pointer, if it is within reach of the mark.
    locate: (x, y, width, height) => {
      let best: number | null = null;
      let bestDistance = Infinity;
      points.forEach((d, i) => {
        const distance = Math.hypot((xPos(d.x) / 100) * width - x, (yPos(d.y) / 100) * height - y);
        if (distance <= Math.max(12, diameter(d) / 2 + 6) && distance < bestDistance) {
          best = i;
          bestDistance = distance;
        }
      });
      return best;
    },
    hint: strings.hint,
    selectHint: strings.select,
    onSelect: p.onValueClick
      ? (i) => {
          const d = points[i];
          p.onValueClick?.({ index: d.index, row: p.data[d.index], label: titleOf(d) });
        }
      : undefined,
  });
  const a = explore.active;
  const active = a != null ? points[a] : null;

  const xspan = (from: XValue, to: XValue): [number, number] | null =>
    typeof from === "number" && typeof to === "number" ? [xPos(from), xPos(to)] : null;

  // Larger bubbles first, so the small ones stay on top.
  const drawn = [...points].sort((m, n) => diameter(n) - diameter(m));
  const overlay = (
    <>
      <ReferenceRanges ranges={p.referenceRanges ?? []} ypos={yPos} xspan={xspan} />
      <ReferenceLines lines={p.referenceLines ?? []} pos={yPos} format={format} />
      {drawn.map((d) => {
        const color = colorOf.get(d.group) ?? "";
        const dia = diameter(d);
        return (
          <span
            key={d.index}
            className="vane-chart-point"
            data-pattern={patternOfGroup.get(d.group)}
            data-active={active === d ? "" : undefined}
            data-dim={active != null && active !== d ? "" : undefined}
            style={
              {
                left: `${xPos(d.x)}%`,
                top: `${yPos(d.y)}%`,
                width: dia,
                height: dia,
                background: p.size ? tint(color, 72) : color,
              } as CSSProperties
            }
          />
        );
      })}
      {active && (
        <Tooltip
          x={xPos(active.x)}
          y={yPos(active.y)}
          middle
          gap={`${Math.round(diameter(active) / 2) + 6}px`}
          title={titleOf(active)}
          rows={rowsOf(active)}
          content={
            p.renderTooltip
              ? p.renderTooltip({
                  index: active.index,
                  row: p.data[active.index],
                  label: titleOf(active),
                  items: [
                    { key: xKey, label: xName, value: active.x, text: xFormat(active.x), color: colorOf.get(active.group) ?? "" },
                    { key: yKey, label: yName, value: active.y, text: format(active.y), color: colorOf.get(active.group) ?? "" },
                    ...(p.size && active.s != null ? [{ key: sizeKey, label: sizeName, value: active.s, text: sizeFormat(active.s), color: colorOf.get(active.group) ?? "" }] : []),
                  ],
                })
              : undefined
          }
        />
      )}
      <span {...explore.hintProps} />
    </>
  );

  const showLegend = !p.noLegend && !!p.group && groupNames.length > 0 && (!!p.legend || !!p.legendToggle || groupNames.length > 1);
  const head = [...(p.label ? [humanize(p.label)] : []), ...(p.group ? [humanize(p.group)] : []), xName, yName, ...(p.size ? [sizeName] : [])];
  const table = (
    <DataTable
      caption={label}
      head={head}
      rows={all.map((d) => [
        ...(p.label ? [String(rows[d.index][p.label] ?? "")] : []),
        ...(p.group ? [d.group] : []),
        xFormat(d.x),
        format(d.y),
        ...(p.size ? [d.s == null ? strings.noData : sizeFormat(d.s)] : []),
      ])}
    />
  );

  return (
    <Frame
      figureRef={ref}
      rootProps={domProps(p)}
      className={p.className ? `vane-chart-scatter ${p.className}` : "vane-chart-scatter"}
      style={p.style}
      size={size}
      animate={p.animate}
      height={p.height ?? g.height}
      yLabels={yScale.ticks.map((t) => ({ text: yTickText(t), pos: yPos(t) }))}
      xLabels={valueLabels(xTicks, xTickText, xPos)}
      showY={!p.noYAxis}
      showX={!p.noXAxis}
      grid={
        p.noGrid ? null : (
          <>
            <GridLines ticks={yScale.ticks} pos={yPos} />
            <GridLines ticks={xTicks} pos={xPos} vertical />
          </>
        )
      }
      svg={null}
      overlay={overlay}
      plotProps={explore.plotProps}
      legend={
        showLegend ? (
          <Legend
            items={groupNames.map((name) => ({ key: name, label: name, color: colorOf.get(name) ?? "", kind: "point", pattern: patternOfGroup.get(name), hidden: hidden.has(name) }))}
            onToggle={p.legendToggle ? toggle : undefined}
            label={strings.series}
          />
        ) : undefined
      }
      after={
        <>
          {table}
          <span {...explore.liveProps} />
        </>
      }
    />
  );
}) as unknown as ScatterChartComponent;

ScatterChart.displayName = "ScatterChart";
