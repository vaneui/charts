// What LineChart, AreaChart and BarChart share: their props, the series list and the data table.
import type { CSSProperties, ComponentPropsWithoutRef } from "react";
import type { ChartAppearance, ChartBaseProps, ChartColor, ChartRangeProps, ChartValue } from "./core";
import { APPEARANCES, GEOMETRY, SIZES, chartStrings, formatter, humanize, listNames, pick, seriesColor, toNumber } from "./core";
import type { AxisLabel, KeyKind, ReferenceLine } from "./frame";
import { DataTable } from "./frame";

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
  /** No tooltip, crosshair or keyboard exploring: a static picture */
  noTooltip?: boolean;
  /** Tints of the chart's appearance instead of palette colours, darkest first */
  monochrome?: boolean;
}

export type CartesianProps<T extends object> = ChartBaseProps &
  ChartRangeProps &
  CartesianToggles & {
    /** Called with the row under the pointer on a click or tap, or the active row on Enter (not with `noTooltip`, which makes the chart a static picture) */
    onValueClick?: (value: ChartValue<T>) => void;
    /** Rows of data: one row per position on the x axis */
    data: readonly T[];
    /** The key of each row's label on the x axis */
    x: DataKey<T>;
    /** The keys to draw, in order; by default every key with a number in the first row, except `x` */
    series?: readonly ChartSeries<T>[];
    /** Plot height in px; by default it follows the size */
    height?: number;
    /** Dashed lines across the plot at a value: a target, a limit, an average */
    referenceLines?: readonly ReferenceLine[];
    className?: string;
    style?: CSSProperties;
  } & Omit<ComponentPropsWithoutRef<"figure">, "children" | "color">;

export interface NormalSeries {
  key: string;
  label: string;
  color: string;
  dashed: boolean;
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
      color: seriesColor(o.color, i, keys.length, base, monochrome),
      values: data.map((row) => toNumber(row[o.key])),
    };
  });
}

/** The category labels, every 2nd hidden below 520px and all but every 4th below 240px. */
export function categoryLabels(data: readonly Row[], x: string, pos: (i: number) => number): AxisLabel[] {
  const n = data.length;
  return data.map((row, i) => ({
    text: String(row[x] ?? ""),
    pos: pos(i),
    thin: n > 6 && i % 4 !== 0 ? (i % 2 !== 0 ? 2 : 4) : undefined,
  }));
}

/** What every x/y chart works out first: size, series, number format, name, legend, table. */
export function cartesianBase(p: CartesianProps<Row>) {
  const size = pick(p, SIZES, "md");
  const appearance = pick(p, APPEARANCES, "accent");
  const g = GEOMETRY[size];
  const series = normalizeSeries(p.data, p.x, p.series as readonly ChartSeries<Row>[] | undefined, appearance, !!p.monochrome);
  const format = formatter(p.format, p.locale);
  const strings = chartStrings(p.strings);
  const label = p["aria-label"] ?? (series.length ? `${listNames(series.map((s) => s.label))} by ${humanize(p.x).toLowerCase()}` : strings.noData);
  const showLegend = !p.noLegend && series.length > 0 && (!!p.legend || series.length > 1);
  const title = (i: number) => String(p.data[i]?.[p.x] ?? "");
  const rowsAt = (i: number, kind: KeyKind) =>
    series
      .filter((s) => s.values[i] != null)
      .map((s) => ({ label: s.label, value: format(s.values[i] as number), color: s.color, kind: s.dashed ? ("dash" as const) : kind }));
  const table = (
    <DataTable
      caption={label}
      head={[humanize(p.x), ...series.map((s) => s.label)]}
      rows={p.data.map((row, i) => [String(row[p.x] ?? ""), ...series.map((s) => (s.values[i] == null ? strings.noData : format(s.values[i] as number)))])}
    />
  );
  // The click handler for the explore layer: the row at `i`, and the series of a clicked bar.
  const onValueClick = p.onValueClick;
  const select = onValueClick
    ? (i: number, target: Element | null) => {
        const series = target?.closest("[data-series]")?.getAttribute("data-series") ?? undefined;
        onValueClick({ index: i, row: p.data[i], label: title(i), ...(series != null && { series }) });
      }
    : undefined;
  const exploreText = { hint: strings.hint, selectHint: strings.select, onSelect: select };
  return { size, g, series, format, label, showLegend, table, title, rowsAt, strings, exploreText };
}
