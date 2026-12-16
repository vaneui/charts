// What LineChart, AreaChart, BarChart and ComboChart share: their props, the series list, the x
// axis (categories or dates), the legend, the tooltip content and the data table.
import type { CSSProperties, ComponentPropsWithoutRef } from "react";
import type { ChartAppearance, ChartBaseProps, ChartColor, ChartRangeProps, ChartRenderTooltip, ChartValue, XValue } from "./core";
import { APPEARANCES, GEOMETRY, SIZES, chartStrings, formatter, humanize, listNames, pick, seriesColor, timeAxis, toNumber, toTime } from "./core";
import type { AxisLabel, KeyKind, ReferenceLine, ReferenceRange, TooltipRow } from "./frame";
import { DataTable, Legend } from "./frame";

/** The keys of a row whose values are strings: the ones that can label the x axis. */
export type DataKey<T> = Extract<keyof T, string>;

/** A series to draw: a data key, or a key with its own label, colour and dash. */
export type ChartSeries<T = Record<string, unknown>> =
  | DataKey<T>
  | {
      /** The data key the series reads */
      key: DataKey<T>;
      /** The name in the legend, tooltip and data table; by default the key in words */
      label?: string;
      /** An appearance name, a palette slot from 1 to 8, or any CSS colour */
      color?: ChartColor;
      /** A dashed line: a forecast, a target, last year */
      dashed?: boolean;
    };

export interface CartesianToggles {
  /** No grid lines */
  noGrid?: boolean;
  /** No category labels under the plot */
  noXAxis?: boolean;
  /** No value labels beside the plot */
  noYAxis?: boolean;
  /** A legend for a one-series chart too (two or more series get one by default) */
  legend?: boolean;
  /** No legend */
  noLegend?: boolean;
  /** Each legend name is a button that hides or shows its series; the value axis follows */
  legendToggle?: boolean;
  /** No tooltip, crosshair or keyboard exploring: a static picture */
  noTooltip?: boolean;
  /** Steps of the chart's appearance instead of palette colours, strongest first, each at 3:1 or more on the card */
  monochrome?: boolean;
  /** Read ISO date strings and millisecond numbers in `x` as dates. `Date` values make a time axis without it. */
  timeAxis?: boolean;
}

export type CartesianProps<T extends object> = ChartBaseProps &
  ChartRangeProps &
  CartesianToggles & {
    /** Called with the row under the pointer on a click or tap, or the active row on Enter (not with `noTooltip`, which makes the chart a static picture) */
    onValueClick?: (value: ChartValue<T>) => void;
    /** Rows of data: one row per position on the x axis, oldest first on a time axis */
    data: readonly T[];
    /** The key of each row's label on the x axis: text, or a `Date` for a time axis */
    x: DataKey<T>;
    /** The keys to draw, in order; by default every key with a number in the first row, except `x` */
    series?: readonly ChartSeries<T>[];
    /** Plot height in px; by default it follows the size */
    height?: number;
    /** Dashed lines across the plot at a value: a target, a limit, an average */
    referenceLines?: readonly ReferenceLine[];
    /** Shaded bands: between two values (`y`), or between two x values (`x`) such as a weekend */
    referenceRanges?: readonly ReferenceRange[];
    /** The content of the hover card, in place of the title and values; the card, its place and the keyboard stay */
    renderTooltip?: ChartRenderTooltip<T>;
    /** The time zone dates are written in; `UTC` by default, so server and browser write the same text */
    timeZone?: string;
    className?: string;
    style?: CSSProperties;
  } & Omit<ComponentPropsWithoutRef<"figure">, "children" | "color">;

export interface NormalSeries {
  key: string;
  label: string;
  color: string;
  dashed: boolean;
  /** The series' place among all series, hidden ones included, for its forced-colours pattern */
  index: number;
  values: (number | null)[];
}

type Row = Record<string, unknown>;

/** The series with their labels, colours and values, missing values as null. */
export function normalizeSeries(data: readonly Row[], x: string, series: readonly ChartSeries<Row>[] | undefined, base: ChartAppearance, monochrome: boolean): NormalSeries[] {
  const first = data[0] ?? {};
  const keys = series ?? Object.keys(first).filter((key) => key !== x && typeof first[key] === "number");
  return keys.map((s, i) => {
    const o = typeof s === "string" ? { key: s } : s;
    return {
      key: o.key,
      label: o.label ?? humanize(o.key),
      dashed: !!o.dashed,
      index: i,
      color: seriesColor(o.color, i, keys.length, base, monochrome),
      values: data.map((row) => toNumber(row[o.key])),
    };
  });
}

/** Which of every 2nd or 4th label a narrow chart hides: 2 below 520px, 4 below 240px. */
export const thinOf = (i: number, n: number): 2 | 4 | undefined => (n > 6 && i % 4 !== 0 ? (i % 2 !== 0 ? 2 : 4) : undefined);

/**
 * Value labels along x (a scatter chart's), from the left: every 2nd hidden below 400px and all
 * but every 4th below 240px, whatever their count, so wide labels never run into each other.
 */
export function valueLabels(ticks: readonly number[], text: (v: number) => string, pos: (v: number) => number): AxisLabel[] {
  return ticks.map((t, i) => ({ text: text(t), pos: pos(t), thin: i % 4 !== 0 ? (i % 2 !== 0 ? 2 : 4) : undefined, value: true }));
}

/** The category labels, every 2nd hidden below 520px and all but every 4th below 240px. */
export function categoryLabels(n: number, text: (i: number) => string, pos: (i: number) => number): AxisLabel[] {
  return Array.from({ length: n }, (_, i) => ({ text: text(i), pos: pos(i), thin: thinOf(i, n) }));
}

/**
 * What every x/y chart works out first: size, series, number format, the x axis, name, legend,
 * tooltip content and table. `hidden` holds the series a toggling legend switched off, and
 * `toggle` switches one (both from `useHidden`, in the client renderer).
 */
export function cartesianBase(p: CartesianProps<Row>, hidden: ReadonlySet<string>, toggle: (key: string) => void) {
  const size = pick(p, SIZES, "md");
  const appearance = pick(p, APPEARANCES, "accent");
  const g = GEOMETRY[size];
  const series = normalizeSeries(p.data, p.x, p.series as readonly ChartSeries<Row>[] | undefined, appearance, !!p.monochrome);
  const shown = series.filter((s) => !hidden.has(s.key));
  const format = formatter(p.format, p.locale);
  const strings = chartStrings(p.strings);
  const label = p["aria-label"] ?? (series.length ? `${listNames(series.map((s) => s.label))} by ${humanize(p.x).toLowerCase()}` : strings.noData);
  const n = p.data.length;

  // The x axis: dates when every row has one (a Date, or a string or number with `timeAxis`).
  const parsed = p.data.map((row) => toTime(row[p.x], !!p.timeAxis));
  const isTime = n > 0 && parsed.every((t) => t != null);
  const times = isTime ? (parsed as number[]) : null;
  const time = times ? timeAxis(times, g.ticks + 1, p.locale, p.timeZone ?? "UTC") : null;
  const title = (i: number) => (times && time ? time.title(times[i]) : String(p.data[i]?.[p.x] ?? ""));
  const category = (i: number) => (times && time ? time.label(times[i]) : String(p.data[i]?.[p.x] ?? ""));
  /** The row whose x value is `v`, or -1. */
  const xIndex = (v: XValue) => {
    if (times) {
      const t = toTime(v, true);
      return t == null ? -1 : times.indexOf(t);
    }
    return p.data.findIndex((row) => String(row[p.x]) === String(v));
  };

  const showLegend = !p.noLegend && series.length > 0 && (!!p.legend || !!p.legendToggle || series.length > 1);
  const legend = (kind: (s: NormalSeries) => KeyKind) =>
    showLegend ? (
      <Legend
        items={series.map((s) => ({ key: s.key, label: s.label, color: s.color, kind: s.dashed ? "dash" : kind(s), pattern: s.index, hidden: hidden.has(s.key) }))}
        onToggle={p.legendToggle ? toggle : undefined}
        label={strings.series}
      />
    ) : undefined;

  const rowsAt = (i: number, kind: (s: NormalSeries) => KeyKind): TooltipRow[] =>
    shown
      .filter((s) => s.values[i] != null)
      .map((s) => ({ label: s.label, value: format(s.values[i] as number), color: s.color, kind: s.dashed ? "dash" : kind(s), pattern: s.index }));
  const contentAt = (i: number) =>
    p.renderTooltip
      ? p.renderTooltip({
          index: i,
          row: p.data[i],
          label: title(i),
          items: shown
            .filter((s) => s.values[i] != null)
            .map((s) => ({ key: s.key, label: s.label, value: s.values[i] as number, text: format(s.values[i] as number), color: s.color })),
        })
      : undefined;

  const table = (
    <DataTable
      caption={label}
      head={[humanize(p.x), ...series.map((s) => s.label)]}
      rows={p.data.map((_, i) => [title(i), ...series.map((s) => (s.values[i] == null ? strings.noData : format(s.values[i] as number)))])}
    />
  );
  // The click handler for the explore layer: the row at `i`, and the series of a clicked bar.
  const onValueClick = p.onValueClick;
  const select = onValueClick
    ? (i: number, target: Element | null) => {
        const key = target?.closest("[data-series]")?.getAttribute("data-series") ?? undefined;
        onValueClick({ index: i, row: p.data[i], label: title(i), ...(key != null && { series: key }) });
      }
    : undefined;
  const exploreText = { hint: strings.hint, selectHint: strings.select, onSelect: select };
  return { size, g, series, shown, format, label, legend, table, title, category, times, time, xIndex, rowsAt, contentAt, strings, exploreText };
}
