// What LineChart, AreaChart, BarChart and ComboChart share: their props, the series list, the x
// axis (categories or dates), the legend, the tooltip content and the data table.
import type { CSSProperties, ComponentPropsWithoutRef } from "react";
import type { ChartAppearance, ChartBaseProps, ChartColor, ChartRangeProps, ChartRenderTooltip, ChartValue, XValue } from "./core";
import { APPEARANCES, GEOMETRY, SIZES, chartStrings, formatter, humanize, listNames, pick, seriesColor, timeAxis, toNumber, toTime } from "./core";
import type { AxisLabel, KeyKind, LabelPlace, ReferenceLine, ReferenceRange, TooltipRow } from "./frame";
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
 * The narrowest plot each width tier of the stylesheet lays its labels out for, in px: wider than
 * 480px, 220 to 480px, and below 220px (down to a phone's card whose row names take 40% of it). A
 * label that fits there fits every wider plot of its tier.
 */
const PLOT_PX = { 1: 480, 2: 220, 4: 126 } as const;
/** The space between two labels, in px: the stylesheet takes it off each label's room. */
const LABEL_GAP = 4;
/** The text sizes of the labels, in px. */
const TEXT_PX = { xs: 12, sm: 14 } as const;
/** Names past this many characters end in an ellipsis rather than leave out more of their neighbours. */
const LABEL_CHARS = 10;

type Tier = 1 | 2 | 4;
type TextSize = "xs" | "sm";

/**
 * About how wide each character is, in em: its width in Inter with the tabular digits the charts
 * set (wider than the common system fonts and Arial in nearly every glyph), rounded up with at
 * least 0.01em to spare. Capitals, `m`, `w` and tabular digits are wide and `i`, `l` and the stops
 * narrow, so the width of a label is the sum of its characters, not their count: "WEDNESDAY" is
 * wider than "Wednesday", and "2026" than "June".
 */
const GLYPHS: readonly (readonly [number, string])[] = [
  [0.26, "ijl"],
  [0.31, " .,:;!'I"],
  [0.35, "ft|\\`"],
  [0.41, "r()[]{}/"],
  [0.49, '"^_°'],
  [0.56, "?skx"],
  [0.6, "acevyzFJL"],
  [0.63, "bdghnopquE"],
  [0.66, "0123456789#$&*+-<=>~PRSTZ"],
  [0.72, "ABKVXY€"],
  [0.78, "CDGHNOQU"],
  [0.92, "mwM…"],
  [1.02, "%@W—æœÆŒ"],
];
const GLYPH_EM = new Map(GLYPHS.flatMap(([em, chars]) => Array.from(chars, (c) => [c, em] as const)));
/** Characters that take no room of their own: combining marks, joiners, variation selectors. */
const ZERO_WIDTH = /^[\p{M}\p{Cf}]$/u;
/** Characters a full em wide: CJK, kana, Hangul, full-width forms. */
const FULL_WIDTH = /^[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6\u{20000}-\u{3fffd}]$/u;
/** Symbols and emoji, wider than a letter: by block, so the server and every browser agree on new ones. */
const SYMBOL = /^[\u2190-\u23ff\u2460-\u27bf\u2900-\u2bff\u{1f000}-\u{1faff}]$/u;

/** About how wide one character is, in em (see `GLYPHS`); a letter with an accent as its letter. */
function glyphEm(c: string): number {
  const known = GLYPH_EM.get(c) ?? GLYPH_EM.get(c.normalize("NFD")[0]);
  if (known !== undefined) return known;
  if (ZERO_WIDTH.test(c)) return 0;
  if (FULL_WIDTH.test(c)) return 1;
  if (SYMBOL.test(c)) return 1.25;
  return c !== c.toLowerCase() ? 0.78 : 0.66;
}

/** About how wide a label is, in em: its characters' widths, of the first `LABEL_CHARS` when it is longer (it ends in an ellipsis). */
function textEm(text: string): number {
  let em = 0;
  for (const c of Array.from(text).slice(0, LABEL_CHARS)) em += glyphEm(c);
  return em;
}

/** What a label needs along the axis, in px: its width at its text size and the gap beside it. */
const lengthOf = (text: string, size: TextSize) => textEm(text) * TEXT_PX[size] + LABEL_GAP;

/** How much of the axis a label of that length needs at a width tier, in percent: its share of the narrowest plot there. */
const needOf = (length: number, tier: Tier) => (length * 100) / PLOT_PX[tier];

/**
 * How many labels of `length` (see `lengthOf`) fit at a width tier. A label at an end of the axis
 * (a line chart's first point) starts there and takes a whole label's width beside its point, so
 * one fewer fits.
 */
const fitting = (tier: Tier, length: number, atEnd = false) => Math.max(1, Math.floor(PLOT_PX[tier] / length) - (atEnd ? 1 : 0));

type Align = "start" | "centre" | "end";
/** How much of a label's room lies before and after its point, by its alignment. */
const BEFORE: Record<Align, number> = { start: 0, centre: 0.5, end: 1 };
const AFTER: Record<Align, number> = { start: 1, centre: 0.5, end: 0 };
/** A label's point, how it is aligned there, and its length (see `lengthOf`). */
type Placed = { x: number; align: Align; length: number };

/**
 * Where the room of two neighbouring labels meets: each gets room in proportion to its length,
 * however each is aligned, so a short label at the start of the axis leaves a longer neighbour its
 * share.
 */
const meeting = (a: Placed, b: Placed) => {
  const fa = AFTER[a.align] * a.length;
  const fb = BEFORE[b.align] * b.length;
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

/** How much less room than it needs a label may get: what `roomsOf` rounds away. */
const ROUNDING = 0.01;

/**
 * Where the first and the last label shown may go when centred on its point leaves it too little
 * room. Without it (a time axis) they start or end at their point. With it the labels name
 * categories and each stays over its own: with `start` the first label names the first slot and may
 * start at the start of the axis, and with `end` the last label names the last slot and may end at
 * its end. A label on a line's first or last point starts or ends there anyway; no other label
 * moves off its category.
 */
export interface LabelEnds {
  start: boolean;
  end: boolean;
}

/**
 * The labels `shown` (indexes into `labels`, in order) at a width tier: each centred on its point,
 * or starting or ending there at an end of the axis. The first and the last stay centred where they
 * get the room they need and otherwise take the place `ends` allows that leaves them the most room.
 */
function layout(labels: readonly AxisLabel[], shown: readonly number[], tier: Tier, text: TextSize, ends: LabelEnds | undefined) {
  const placed: Placed[] = shown.map((k) => {
    const { pos, text: name } = labels[k];
    return { x: pos, align: pos <= 0 ? "start" : pos >= 100 ? "end" : "centre", length: lengthOf(name, text) };
  });
  const last = shown.length - 1;
  for (const i of last > 0 ? [0, last] : last === 0 ? [0] : []) {
    const own = placed[i];
    if (own.align !== "centre") continue;
    const options: Placed[] = [own];
    if (i === 0) {
      if (!ends) options.push({ ...own, align: "start" });
      else if (ends.start && shown[i] === 0) options.push({ ...own, x: 0, align: "start" });
    }
    if (i === last && last > 0) {
      if (!ends) options.push({ ...own, align: "end" });
      else if (ends.end && shown[i] === labels.length - 1) options.push({ ...own, x: 100, align: "end" });
    }
    let best = own;
    let most = -1;
    for (const option of options) {
      placed[i] = option;
      const room = roomsOf(placed)[i];
      if (room > most + 1e-6) {
        best = option;
        most = room;
      }
      if (room + ROUNDING >= needOf(option.length, tier)) break;
    }
    placed[i] = best;
  }
  return { placed, rooms: roomsOf(placed) };
}

/**
 * `layout`, leaving out the last label shown while it gets less room than it needs (its whole name,
 * or `LABEL_CHARS` characters of a longer one): at that width it is left out rather than cut short or
 * moved off its point. Also says whether another label still gets less room than it needs.
 */
function settle(labels: readonly AxisLabel[], shown: readonly number[], tier: Tier, text: TextSize, ends: LabelEnds | undefined) {
  const kept = shown.slice();
  for (;;) {
    const { placed, rooms } = layout(labels, kept, tier, text, ends);
    const short = rooms.map((room, i) => room + ROUNDING < needOf(placed[i].length, tier));
    if (kept.length > 1 && short[kept.length - 1]) {
      kept.pop();
      continue;
    }
    return { shown: kept, placed, rooms, crowded: short.some(Boolean) };
  }
}

/**
 * Fits axis labels, in their order along the axis, to the width of the plot without measuring it:
 * every label shows on a wide plot, and narrower ones show every 2nd, 3rd or 4th as their widths
 * need (`thin`: hidden under a plot narrower than 480px or 220px). Each label gets the room
 * between it and the labels shown beside it at each of those widths, in percent of the axis and in
 * proportion to their lengths (see `lengthOf`), so no label runs into its neighbour or out of the
 * chart: a name of up to `LABEL_CHARS` characters gets the room its width needs or is left out at
 * that width, and a longer one ends in an ellipsis. A label is centred on its point; one at an end of
 * the axis starts or ends there. The first and the last stay centred where they fit and otherwise
 * move as `ends` allows (see `LabelEnds`). Where the first label shown still leaves a label too
 * little room, a narrow plot shows fewer; a last label without the room it needs is left out at that
 * width, and at every width when a wide plot leaves it too little.
 */
export function fitLabels(all: readonly AxisLabel[], text: TextSize = "xs", ends?: LabelEnds): AxisLabel[] {
  if (!all.length) return [];
  const wide = settle(all, all.map((_, k) => k), 1, text, ends);
  const labels = all.slice(0, wide.shown.length);
  // the last label left out names the last slot: the one shown before it does not
  const narrowEnds = ends && labels.length < all.length ? { ...ends, end: false } : ends;
  const n = labels.length;
  const widest = Math.max(...labels.map((l) => lengthOf(l.text, text)));
  const atEnd = labels[0].pos <= 0;
  const every = (step: number, out: readonly number[] = []) => labels.map((_, k) => k).filter((k) => k % step === 0 && !out.includes(k));
  // below 480px every step2-th label, below 220px every step4-th, further apart while one gets too little room
  let step2 = Math.ceil(n / fitting(2, widest, atEnd));
  let mid = settle(labels, every(step2), 2, text, narrowEnds);
  while (mid.crowded && step2 < n) mid = settle(labels, every(++step2), 2, text, narrowEnds);
  const hidden2 = every(step2).filter((k) => !mid.shown.includes(k));
  let step4 = step2 * Math.ceil(Math.ceil(n / step2) / fitting(4, widest, atEnd));
  let narrow = settle(labels, every(step4, hidden2), 4, text, narrowEnds);
  while (narrow.crowded && step4 < n) narrow = settle(labels, every((step4 += step2), hidden2), 4, text, narrowEnds);
  const thin = (k: number): 2 | 4 | undefined => (narrow.shown.includes(k) ? undefined : mid.shown.includes(k) ? 4 : 2);
  const out: AxisLabel[] = labels.map((l, k) => ({ ...l, thin: thin(k) }));
  // each label's place and room under a wide plot, and below 480px and 220px only what changes from the wider width
  const was = new Map<number, LabelPlace>();
  for (const [tier, { shown, placed, rooms }] of [[1, wide], [2, mid], [4, narrow]] as const) {
    shown.forEach((k, i) => {
      const at: LabelPlace = { pos: placed[i].x, align: placed[i].align, room: rooms[i] };
      const before = was.get(k);
      if (tier === 1) {
        out[k].pos = at.pos;
        out[k].edge = at.align === "centre" ? undefined : at.align;
        out[k].room = at.room;
      } else if (!before || before.pos !== at.pos || before.align !== at.align || before.room !== at.room) {
        out[k][tier === 2 ? "at2" : "at4"] = at;
      }
      was.set(k, at);
    });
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
 * The category labels: as many as fit a wide plot, evenly spaced from the first (every 4th of 30
 * daily bars, every 27th of 200 points on a line), and fewer on narrow plots (see `fitLabels`). Each
 * sits over its own category, centred on its bar, its column or its point: only the first and the
 * last category's labels may start or end at an end of the axis. The tooltip, the live region and
 * the data table name every category.
 */
export function categoryLabels(n: number, text: (i: number) => string, pos: (i: number) => number, size: TextSize = "xs"): AxisLabel[] {
  let widest = 0;
  for (let i = 0; i < n; i++) widest = Math.max(widest, lengthOf(text(i), size));
  // a line's points run from one end of the axis to the other; bars and a heatmap's columns fill slots
  const points = n > 1 && pos(0) <= 0;
  const keep = (every: number) => {
    const kept: AxisLabel[] = [];
    for (let i = 0; i < n; i += every) kept.push({ text: text(i), pos: pos(i) });
    return kept;
  };
  const ends = (every: number): LabelEnds => ({ start: !points, end: !points && (n - 1) % every === 0 });
  let every = Math.max(1, Math.ceil(n / fitting(1, widest, points)));
  // further apart while a label under a wide plot gets too little room: the first, at the start of
  // the axis, shares its room with the second
  while (every < n) {
    const kept = keep(every);
    if (!settle(kept, kept.map((_, k) => k), 1, size, ends(every)).crowded) break;
    every++;
  }
  return fitLabels(keep(every), size, ends(every));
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
