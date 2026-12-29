import type { CSSProperties, ComponentPropsWithoutRef } from "react";
import type { ChartAppearance, ChartBaseProps, ChartColor, ChartRangeProps, ChartRenderTooltip, ChartValue, XValue } from "./core";
import { APPEARANCES, GEOMETRY, SIZES, chartStrings, formatter, humanize, listNames, pick, seriesColor, timeAxis, toNumber, toTime } from "./core";
import type { AxisLabel, KeyKind, ReferenceLine, ReferenceRange, TooltipRow } from "./frame";
import { DataTable, Legend } from "./frame";
import { EMOJI_FROM, EMOJI_TO, EMOJI_WIDTH, GLYPH_RUNS, GLYPH_WIDTHS, SYMBOL_FROM, SYMBOL_GROUP, SYMBOL_TO, SYMBOL_WIDTHS, WIDE_RUNS, ZERO_WIDTH } from "./glyphs";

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
    /** Called with the row on a click, a tap or Enter. Not with `noTooltip`, which makes the chart a static picture. */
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

/** The space between two labels, in px: the stylesheet keeps half of it on each side of a label's room. */
const LABEL_GAP = 4;
/** Px a centred label keeps from the ends of the plot; only the first and last labels reach them. */
const EDGE_GAP = 1;
/** The text sizes of the labels, in px. */
const TEXT_PX = { xs: 12, sm: 14 } as const;
/** Names past this many characters end in an ellipsis rather than leave out more of their neighbours. */
const LABEL_CHARS = 10;
/** The widest plot the labels are planned for, in px: a wider one shows the labels of this width. */
const MAX_PLOT = 2400;
/** The stylesheet reads this many plans, and `MAX_NAMED` labels never make more. */
const MAX_PLANS = 16;
/** The most labels an axis writes, across all its plans: a long axis shows evenly spaced ones. */
const MAX_NAMED = 40;
/** Percent of the axis for a label with no neighbour on its side; the stylesheet keeps it inside. */
const NO_LIMIT = 400;

type TextSize = "xs" | "sm";

/** One string of `GLYPH_WIDTHS` read back: a width in hundredths of an em per character. */
function decodeWidths(text: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    out.push(code === 126 ? text.charCodeAt(++i) - 32 + 94 : code - 32);
  }
  return Uint8Array.from(out);
}

/** Reads a base 36 run table: distance from the end of the run before, length - 1 and, with stride 3, width - 100. */
function decodeRuns(text: string, stride: 2 | 3): { ranges: number[]; widths: number[] } {
  const parts = text.split(",");
  const ranges: number[] = [];
  const widths: number[] = [];
  let end = 0;
  for (let i = 0; i + stride <= parts.length; i += stride) {
    const from = end + parseInt(parts[i], 36);
    end = from + parseInt(parts[i + 1], 36);
    ranges.push(from, end);
    if (stride === 3) widths.push(100 + parseInt(parts[i + 2], 36));
  }
  return { ranges, widths };
}

/** The width tables of src/glyphs.ts, read back. */
interface GlyphTables {
  /** `GLYPH_WIDTHS` read back, one table per font */
  fonts: Uint8Array[];
  /** `SYMBOL_WIDTHS` read back */
  symbols: Uint8Array;
  /** `WIDE_RUNS` read back: first and last code point of each run, in order */
  wide: number[];
  /** the width of each run of `wide`, in hundredths of an em */
  wideWidths: number[];
  /** `ZERO_WIDTH` read back: first and last code point of each range, in order */
  zero: number[];
}
let glyphTables: GlyphTables | undefined;

/** Read on the first use, not on load, so an app's bundler can leave the tables out of a scatter chart. */
function tables(): GlyphTables {
  if (glyphTables) return glyphTables;
  const wide = decodeRuns(WIDE_RUNS, 3);
  const zero = decodeRuns(ZERO_WIDTH, 2).ranges;
  glyphTables = { fonts: GLYPH_WIDTHS.map(decodeWidths), symbols: decodeWidths(SYMBOL_WIDTHS), wide: wide.ranges, wideWidths: wide.widths, zero };
  return glyphTables;
}

/** Where a code point is in the tables of `GLYPH_WIDTHS`, or -1. */
function tableIndex(cp: number): number {
  let offset = 0;
  for (const [from, to] of GLYPH_RUNS) {
    if (cp < from) return -1;
    if (cp <= to) return offset + cp - from;
    offset += to - from + 1;
  }
  return -1;
}

/** Which of `ranges` (the first and last code point of each, in order) holds a code point, or -1. */
function rangeOf(cp: number, ranges: readonly number[]): number {
  let lo = 0;
  let hi = ranges.length / 2 - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cp < ranges[mid * 2]) hi = mid - 1;
    else if (cp > ranges[mid * 2 + 1]) lo = mid + 1;
    else return mid;
  }
  return -1;
}

/** The width of a code point outside `GLYPH_WIDTHS`, in hundredths of an em: a full em when nothing else is known. */
function otherWidth(cp: number, t: GlyphTables): number {
  if (rangeOf(cp, t.zero) >= 0) return 0;
  const wide = rangeOf(cp, t.wide);
  if (wide >= 0) return t.wideWidths[wide];
  if (cp >= SYMBOL_FROM && cp <= SYMBOL_TO) return t.symbols[Math.floor((cp - SYMBOL_FROM) / SYMBOL_GROUP)];
  if (cp >= EMOJI_FROM && cp <= EMOJI_TO) return EMOJI_WIDTH;
  return 100;
}

/** A label's width in em, the widest of the three fonts. Read from fixed tables, so server and browsers agree. */
export function textEm(text: string, chars = Infinity): number {
  const t = tables();
  const sums = t.fonts.map(() => 0);
  let counted = 0;
  for (const c of text) {
    if (counted >= chars) break;
    const cp = c.codePointAt(0) as number;
    const at = tableIndex(cp);
    let takes = false;
    for (let f = 0; f < sums.length; f++) {
      const w = at >= 0 ? t.fonts[f][at] : otherWidth(cp, t);
      sums[f] += w;
      if (w > 0) takes = true;
    }
    if (takes) counted++;
  }
  return Math.max(...sums) / 100;
}

/** `start` and `end`: only the first and the last label may move off their point to stay in the plot. */
interface Mark {
  x: number;
  width: number;
  edge?: "start" | "end";
}

/** The labels shown together: indexes into the marks, in order, and the narrowest plot they fit, in px. */
interface Plan {
  members: number[];
  plot: number;
}

/** `need(c1, c0)` asks that `c1 * W / 100 >= c0` for the plot width W, with `c1` zero or more. */
function bounds() {
  let least = 0;
  return {
    need(c1: number, c0: number) {
      if (c0 <= 0) return;
      least = c1 > 0 ? Math.max(least, (c0 * 100) / c1) : Infinity;
    },
    get least() {
      return least;
    },
  };
}

/** An edge of a label on the axis: the largest of these `W * coef / 100 + px`, or for a left edge the smallest. */
type Reach = readonly (readonly [coef: number, px: number])[];
/** The right edge of a label, from its own point: centred, or the first label held at the start of the axis. */
const rightOf = (m: Mark): Reach => (m.edge === "start" ? [[m.x, m.width / 2], [0, m.width]] : [[m.x, m.width / 2]]);
/** The left edge of a label: centred, or the last label held at the end of the axis. */
const leftOf = (m: Mark): Reach => (m.edge === "end" ? [[m.x, -m.width / 2], [100, -m.width]] : [[m.x, -m.width / 2]]);

/** The narrowest plot, in px, on which the labels fit whole, `LABEL_GAP` apart. Infinity when they never fit. */
function narrowest(marks: readonly Mark[], members: readonly number[]): number {
  const b = bounds();
  members.forEach((k, j) => {
    const m = marks[k];
    if (m.edge) b.need(100, m.width);
    else {
      b.need(m.x, m.width / 2 + EDGE_GAP);
      b.need(100 - m.x, m.width / 2 + EDGE_GAP);
    }
    if (j === 0) return;
    const a = marks[members[j - 1]];
    for (const [cr, kr] of rightOf(a)) for (const [cl, kl] of leftOf(m)) b.need(cl - cr, kr - kl + LABEL_GAP);
  });
  return b.least;
}

/** In thousandths of a percent of the axis. Two neighbours share the space between them by what each needs. */
function roomsAt(marks: readonly Mark[], members: readonly number[], plot: number): number[] {
  const X = (m: Mark) => (m.x * plot) / 100;
  const right = (m: Mark) => (m.edge === "start" ? Math.max(m.width, Math.min(X(m) + m.width / 2, plot)) : X(m) + m.width / 2);
  const left = (m: Mark) => (m.edge === "end" ? Math.max(0, Math.min(X(m) - m.width / 2, plot - m.width)) : X(m) - m.width / 2);
  const meets: number[] = [];
  for (let j = 1; j < members.length; j++) {
    const a = marks[members[j - 1]];
    const b = marks[members[j]];
    const fa = right(a) - X(a) + LABEL_GAP / 2;
    const fb = X(b) - left(b) + LABEL_GAP / 2;
    meets.push(X(a) + ((X(b) - X(a)) * fa) / (fa + fb));
  }
  return members.map((k, j) => {
    const m = marks[k];
    const before = j > 0 && m.edge !== "start" ? X(m) - meets[j - 1] : Infinity;
    const after = j < members.length - 1 && m.edge !== "end" ? meets[j] - X(m) : Infinity;
    const room = 2 * Math.min(before, after);
    return Math.floor((Number.isFinite(room) ? Math.min(NO_LIMIT, (room * 100) / plot) : NO_LIMIT) * 1000);
  });
}

/** The narrowest plot, in px, on which every label fits the room the stylesheet gets, which is rounded down. */
function narrowestWithRooms(marks: readonly Mark[], members: readonly number[], rooms: readonly number[]): number {
  const b = bounds();
  members.forEach((k, j) => {
    const m = marks[k];
    const room = rooms[j] / 1000;
    b.need(room, m.width + LABEL_GAP);
    if (!m.edge) {
      b.need(2 * m.x, m.width + 2 * EDGE_GAP);
      b.need(2 * (100 - m.x), m.width + 2 * EDGE_GAP);
      return;
    }
    b.need(100, m.width);
    if (m.edge !== "end") b.need(m.x + room / 2, m.width + LABEL_GAP / 2);
    if (m.edge !== "start") b.need(100 - m.x + room / 2, m.width + LABEL_GAP / 2);
  });
  return b.least;
}

/** The labels an axis writes and the plans that show them; see `fitMarks`. */
export interface FittedLabels {
  labels: AxisLabel[];
  /** The narrowest plot each plan shows on, in px, densest first; the last is 0 */
  plans: number[];
}

/** Past `MAX_NAMED`, every k-th category, for the smallest k with at most one too many, left out at the end. */
function densestOf(n: number): number[] {
  // every k-th from the first names floor((n - 1) / k) + 1 categories, and one fewer without its last
  let k = 1;
  while (Math.floor((n - 1) / k) > MAX_NAMED) k++;
  const count = Math.min(Math.floor((n - 1) / k) + 1, MAX_NAMED);
  return Array.from({ length: count }, (_, i) => i * k);
}

/** Plans which labels show at each plot width, from their letters alone; the stylesheet picks the densest that fits. */
function fitMarks(marks: readonly Mark[], texts: readonly string[], positions: readonly number[]): FittedLabels {
  const n = marks.length;
  if (!n) return { labels: [], plans: [] };
  const first: Plan = { members: [0], plot: 0 };
  const candidates: Plan[] = [];
  // k labels side by side take at least k - 1 times the narrowest label and its gap
  const least = marks.reduce((w, m) => Math.min(w, m.width), Infinity) + LABEL_GAP;
  const fits = (count: number) => (count - 1) * least <= MAX_PLOT;
  const consider = (members: number[]) => {
    const plot = narrowest(marks, members);
    if (plot <= MAX_PLOT) candidates.push({ members, plot });
  };
  // Every plan takes its labels from this one set, so the markup holds few of them.
  const densest = densestOf(n);
  const base = densest.length > 1 ? densest[1] : 1;
  for (let step = base; step < n; step += base) {
    const members = densest.filter((k) => k % step === 0);
    const count = members.length;
    if (count < 2) break;
    if (!fits(count - 1)) continue;
    if (fits(count)) consider(members);
    if (count > 2) consider(members.slice(0, -1));
  }
  // the plans that show more labels than every plan that fits a narrower plot
  candidates.sort((a, b) => a.plot - b.plot || b.members.length - a.members.length);
  const front: Plan[] = [];
  for (const plan of candidates) if (plan.members.length > (front.length ? front[front.length - 1].members.length : 1)) front.push(plan);
  // the densest first: every plan's labels are among the densest plan's, at most MAX_NAMED
  let chosen: Plan[] = [...front.reverse(), first];
  // past MAX_PLANS, leave out the plans that show the fewest labels more than the next sparser one
  while (chosen.length > MAX_PLANS) {
    let drop = 0;
    for (let i = 1; i < chosen.length - 1; i++) {
      const ratio = (p: number) => chosen[p].members.length / chosen[p + 1].members.length;
      if (ratio(i) < ratio(drop)) drop = i;
    }
    chosen = chosen.filter((_, i) => i !== drop);
  }

  // each plan's rooms on the narrowest plot it fits, and the width it shows from with those rooms
  const rooms = chosen.map((plan) => roomsAt(marks, plan.members, plan.plot || 1));
  const plans = chosen.map((plan, p) => (plan === first ? 0 : Math.max(plan.plot, narrowestWithRooms(marks, plan.members, rooms[p]))));
  // a denser plan shows from a wider plot than every sparser one: 0.01px on, rounded up
  for (let p = plans.length - 2; p >= 0; p--) plans[p] = Math.ceil(Math.max(plans[p], plans[p + 1]) * 100 + 1) / 100;

  const shown = Array.from(new Set(chosen.flatMap((plan) => plan.members))).sort((a, b) => a - b);
  const labels = shown.map((k): AxisLabel => {
    const label: AxisLabel = { text: texts[k], pos: positions[k], rooms: chosen.map((plan, p) => rooms[p][plan.members.indexOf(k)] ?? 0) };
    if (marks[k].edge) label.edge = marks[k].edge;
    return label;
  });
  return { labels, plans };
}

/** An axis's only label is held to the end nearer its point; at the far end it would sit over the wrong place. */
function marksOf(texts: readonly string[], positions: readonly number[], size: TextSize): Mark[] {
  const n = texts.length;
  return texts.map((text, k) => {
    const mark: Mark = { x: positions[k], width: textEm(text, LABEL_CHARS) * TEXT_PX[size] };
    if (k === 0 && (n > 1 || positions[k] <= 50)) mark.edge = "start";
    else if (k === n - 1) mark.edge = "end";
    return mark;
  });
}

/** Fits axis labels to any plot width without measuring: as many as fit whole, evenly spaced from the first. */
export function fitLabels(all: readonly AxisLabel[], text: TextSize = "xs"): FittedLabels {
  const texts = all.map((l) => l.text);
  const positions = all.map((l) => l.pos);
  return fitMarks(marksOf(texts, positions, text), texts, positions);
}

/** For a scatter chart: every 2nd label is hidden below 360px, and all but every 4th below 220px. */
export function valueLabels(ticks: readonly number[], text: (v: number) => string, pos: (v: number) => number): AxisLabel[] {
  return ticks.map((t, i) => ({ text: text(t), pos: pos(t), thin: i % 4 !== 0 ? (i % 2 !== 0 ? 2 : 4) : undefined, value: true }));
}

/** As many as fit, each over its own category; the tooltip, the live region and the table name every one. */
export function categoryLabels(n: number, text: (i: number) => string, pos: (i: number) => number, size: TextSize = "xs"): FittedLabels {
  const texts = Array.from({ length: n }, (_, i) => text(i));
  const positions = Array.from({ length: n }, (_, i) => pos(i));
  return fitMarks(marksOf(texts, positions, size), texts, positions);
}

/** `hidden` holds the series the legend switched off, and `toggle` switches one (both from `useHidden`). */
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
