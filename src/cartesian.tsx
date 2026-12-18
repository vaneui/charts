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

/**
 * About how many characters of category labels fit side by side across a plot, with a gap of two
 * between labels, at each width the stylesheet thins at: a plot of 480px and wider, one below 480px
 * (a phone's card, or a card whose row names take room) and one below 220px. For 12px text; 14px
 * text fits 6/7 as many.
 */
const LABEL_ROOM = { 1: 84, 2: 34, 4: 22 } as const;
/** About how narrow a plot gets at each of those widths, in px: what a percent of room is worth there. */
const PLOT_WIDTH = { 1: 480, 2: 220, 4: 150 } as const;
/** Names past this many characters end in an ellipsis rather than leave out more of their neighbours. */
const LABEL_CHARS = 10;
/** About how wide a character of 12px text is, in px. */
const CHAR_PX = 7.2;

/**
 * How many labels of `chars` characters fit at a width tier. A label at an end of the axis (a line
 * chart's first point) starts there and takes a whole label's width beside its point, so one fewer
 * fits.
 */
const fitting = (tier: 1 | 2 | 4, chars: number, text: "xs" | "sm", atEnd = false) =>
  Math.max(1, Math.floor((LABEL_ROOM[tier] * (text === "sm" ? 6 / 7 : 1)) / (Math.min(chars, LABEL_CHARS) + 2)) - (atEnd ? 1 : 0));

type Align = "start" | "centre" | "end";
/** How much of a label's room lies before and after its point, by its alignment. */
const BEFORE: Record<Align, number> = { start: 0, centre: 0.5, end: 1 };
const AFTER: Record<Align, number> = { start: 1, centre: 0.5, end: 0 };
type Placed = { x: number; align: Align };

/** Where the room of two neighbouring labels meets: they get the same room, however each is aligned. */
const meeting = (a: Placed, b: Placed) => {
  const fa = AFTER[a.align];
  const fb = BEFORE[b.align];
  return fa + fb > 0 ? a.x + ((b.x - a.x) * fa) / (fa + fb) : (a.x + b.x) / 2;
};

/** The room of each label between the axis ends and where it meets its neighbours, in percent (rounded down, so neighbours never overlap). */
function roomsOf(placed: readonly Placed[]): number[] {
  return placed.map((l, j) => {
    const before = j > 0 ? meeting(placed[j - 1], l) : 0;
    const after = j < placed.length - 1 ? meeting(l, placed[j + 1]) : 100;
    let room = Infinity;
    if (BEFORE[l.align] > 0) room = Math.min(room, (l.x - before) / BEFORE[l.align]);
    if (AFTER[l.align] > 0) room = Math.min(room, (after - l.x) / AFTER[l.align]);
    return Math.max(0, Math.floor(room * 1000) / 1000);
  });
}

/**
 * Fits axis labels, in their order along the axis, to the width of the plot without measuring it:
 * every label shows on a wide plot, and narrower ones show every 2nd, 3rd or 4th as their length
 * needs (`thin`: hidden under a plot narrower than 480px or 220px). Each label gets the room
 * between it and the labels shown beside it at each of those widths, in percent of the axis, so a
 * label longer than its room ends in an ellipsis instead of running into its neighbour or out of
 * the chart. A label
 * is centred on its point; one at an end of the axis starts or ends there. The first and the last
 * stay centred where they fit and otherwise start or end at their point, or with `slots` at the
 * end of the axis (a bar's or a cell's label belongs to its whole slot), at each of those widths.
 */
export function fitLabels(labels: readonly AxisLabel[], text: "xs" | "sm" = "xs", slots = false): AxisLabel[] {
  const n = labels.length;
  const chars = Math.max(1, ...labels.map((l) => l.text.length));
  const atEnd = n > 0 && labels[0].pos <= 0;
  const step2 = Math.ceil(n / fitting(2, chars, text, atEnd));
  const step4 = step2 * Math.ceil(Math.ceil(n / step2) / fitting(4, chars, text, atEnd));
  const thin = (k: number): 2 | 4 | undefined => (k % step4 === 0 ? undefined : k % step2 === 0 ? 4 : 2);
  const own: Placed[] = labels.map((l) => ({ x: l.pos, align: l.pos <= 0 ? "start" : l.pos >= 100 ? "end" : "centre" }));
  const need = (j: number) => (labels[j].text.length + 1) * CHAR_PX * (text === "sm" ? 7 / 6 : 1);
  const out: AxisLabel[] = labels.map((l, k) => ({ ...l, thin: thin(k) }));
  let before: { place: Placed; room: number }[] = [];
  for (const tier of [1, 2, 4] as const) {
    const shown = labels.map((_, k) => k).filter((k) => !thin(k) || tier < (thin(k) as number));
    const placed = own.slice();
    // The first and the last label shown: centred on their point when they fit there, else the
    // place that leaves them the most room.
    for (const j of shown.length > 1 ? [shown[0], shown[shown.length - 1]] : shown) {
      if (placed[j].align !== "centre") continue;
      const p = labels[j].pos;
      const options: Placed[] = [{ x: p, align: "centre" }];
      if (j === shown[0]) options.push(slots ? { x: 0, align: "start" } : { x: p, align: "start" });
      if (j === shown[shown.length - 1] && shown.length > 1) options.push(slots ? { x: 100, align: "end" } : { x: p, align: "end" });
      let most = -1;
      for (const option of options) {
        const trial = placed.map((q, i) => (i === j ? option : q));
        const room = (roomsOf(shown.map((k) => trial[k]))[shown.indexOf(j)] * PLOT_WIDTH[tier]) / 100;
        if (room > most + 1e-6) {
          placed[j] = option;
          most = room;
        }
        if (room >= need(j)) break;
      }
    }
    const rooms = roomsOf(shown.map((k) => placed[k]));
    const now = labels.map((_, k) => ({ place: placed[k], room: shown.includes(k) ? rooms[shown.indexOf(k)] : NaN }));
    shown.forEach((k) => {
      const { place, room } = now[k];
      if (tier === 1) {
        out[k].pos = place.x;
        out[k].edge = place.align === "centre" ? undefined : place.align;
        out[k].room = room;
        return;
      }
      // Below 480px and 220px only what changes from the wider width.
      const was = before[k];
      if (!was || was.place.x !== place.x || was.place.align !== place.align || was.room !== room) {
        out[k][tier === 2 ? "at2" : "at4"] = { pos: place.x, align: place.align, room };
      } else now[k] = was;
    });
    before = now.map((v, k) => (shown.includes(k) ? v : before[k] ?? v));
  }
  return out;
}

/**
 * Value labels along x (a scatter chart's), from the left: every 2nd hidden under a plot narrower
 * than 360px and all but every 4th below 220px, whatever their count, so wide labels never run into
 * each other.
 */
export function valueLabels(ticks: readonly number[], text: (v: number) => string, pos: (v: number) => number): AxisLabel[] {
  return ticks.map((t, i) => ({ text: text(t), pos: pos(t), thin: i % 4 !== 0 ? (i % 2 !== 0 ? 2 : 4) : undefined, value: true }));
}

/**
 * The category labels: as many as fit a wide plot, evenly spaced from the first (every 3rd of 30
 * daily bars, every 25th of 200 points on a line), and fewer on narrow plots (see `fitLabels`). The
 * tooltip, the live region and the data table name every category.
 */
export function categoryLabels(n: number, text: (i: number) => string, pos: (i: number) => number, size: "xs" | "sm" = "xs"): AxisLabel[] {
  let chars = 1;
  for (let i = 0; i < n; i++) chars = Math.max(chars, text(i).length);
  const every = Math.max(1, Math.ceil(n / fitting(1, chars, size, n > 0 && pos(0) <= 0)));
  const kept: AxisLabel[] = [];
  for (let i = 0; i < n; i += every) kept.push({ text: text(i), pos: pos(i) });
  return fitLabels(kept, size, true);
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
