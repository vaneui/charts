// Shared, framework-free parts of every chart: the boolean prop categories, per-size geometry,
// colours, number formats, scales and paths. Nothing here touches React or the DOM, so it runs
// the same on the server and in the browser.
import type { ReactNode } from "react";

export const SIZES = ["xs", "sm", "md", "lg", "xl"] as const;
export const APPEARANCES = ["primary", "accent", "secondary", "tertiary", "success", "danger", "warning", "info"] as const;
export const SHAPES = ["rounded", "pill", "sharp"] as const;
export const CURVES = ["curveSmooth", "curveLinear", "curveStep"] as const;

export type ChartSize = (typeof SIZES)[number];
export type ChartAppearance = (typeof APPEARANCES)[number];
export type ChartShape = (typeof SHAPES)[number];

/**
 * A mark's corner of `px` at its shape: a rounded corner follows `--br-scale`, as every @vaneui/ui
 * corner does, so one variable squares or softens the charts with the rest of the app; a pill stays
 * a pill and a sharp corner square.
 */
export function corner(shape: ChartShape, px: number): string {
  if (px === 0 || shape === "sharp") return "0";
  return shape === "pill" ? "999px" : `calc(${px}px * var(--br-scale, 1))`;
}
export type ChartCurve = (typeof CURVES)[number];

/** A series or part colour: an appearance name, a palette slot from 1 to 8, or any CSS colour. */
export type ChartColor = ChartAppearance | number | (string & {});

/** `Intl.NumberFormat` options (they also work from a Server Component) or a function. */
export type ChartFormat = Intl.NumberFormatOptions | ((value: number) => string);

export interface ChartSizeProps {
  /** Extra small: a 96px plot, 1.5px lines, three value labels */
  xs?: boolean;
  /** Small: a 144px plot */
  sm?: boolean;
  /** Medium (default): a 192px plot */
  md?: boolean;
  /** Large: a 256px plot, 14px labels */
  lg?: boolean;
  /** Extra large: a 320px plot, 14px labels, 3px lines */
  xl?: boolean;
}

export interface ChartAppearanceProps {
  /** Ink: the primary text colour */
  primary?: boolean;
  /** The accent colour, palette slot 1 (default) */
  accent?: boolean;
  /** The secondary text colour */
  secondary?: boolean;
  /** The tertiary text colour */
  tertiary?: boolean;
  /** The success colour (follows `--seed-success`) */
  success?: boolean;
  /** The danger colour (follows `--seed-danger`) */
  danger?: boolean;
  /** The warning colour (follows `--seed-warning`) */
  warning?: boolean;
  /** The info colour (follows `--seed-info`) */
  info?: boolean;
}

export interface ChartShapeProps {
  /** Round data ends, 4px at `md` (default) */
  rounded?: boolean;
  /** Fully round data ends */
  pill?: boolean;
  /** Square data ends */
  sharp?: boolean;
}

export interface ChartCurveProps {
  /** A smooth curve that never overshoots a peak or dips below a valley (default) */
  curveSmooth?: boolean;
  /** Straight segments between the points */
  curveLinear?: boolean;
  /** Steps that change halfway between the points */
  curveStep?: boolean;
}

/**
 * The text a chart writes for screen readers, to translate it. The chart's name comes from
 * `aria-label`; without one it is made from the series names in English.
 */
export interface ChartStrings {
  /** Read after the name of a chart that can be explored with the keys */
  hint: string;
  /** Added to the hint when the chart has `onValueClick` */
  select: string;
  /** A missing value in the data table, and the name of a chart with no data */
  noData: string;
  /** The column headings of a donut's data table */
  part: string;
  value: string;
  share: string;
  /** The name of a sparkline; `{count}`, `{first}` and `{last}` are filled in */
  values: string;
  /** The label of the toggling legend's group */
  series: string;
  /** The heading of a funnel's step column in its data table */
  step: string;
  /** A funnel step's share of the step before it, in its tooltip and table */
  conversion: string;
  /** The heading of a status tracker's period column in its data table */
  period: string;
  /** The heading of a status tracker's status column in its data table */
  status: string;
  /** The status names of a status tracker, unless a block has its own `note` */
  success: string;
  warning: string;
  danger: string;
  neutral: string;
}

export const DEFAULT_STRINGS: ChartStrings = {
  hint: "Arrow keys move between the points, Escape hides the values.",
  select: "Enter selects the value.",
  noData: "No data",
  part: "Part",
  value: "Value",
  share: "Share",
  values: "{count} values, from {first} to {last}",
  series: "Series",
  step: "Step",
  conversion: "From the step before",
  period: "Period",
  status: "Status",
  success: "Operational",
  warning: "Degraded",
  danger: "Outage",
  neutral: "No data",
};

/** The chart's text: the defaults with the `strings` prop over them. */
export const chartStrings = (strings: Partial<ChartStrings> | undefined): ChartStrings => (strings ? { ...DEFAULT_STRINGS, ...strings } : DEFAULT_STRINGS);

/** A template with `{name}` placeholders filled in. */
export const fillIn = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (all, name: string) => (Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : all));

/** The value a click or the Enter key picked. */
export interface ChartValue<T> {
  /** The row's position in `data` */
  index: number;
  /** The row of `data` */
  row: T;
  /** The row's category label (a donut part's or a bar list row's label) */
  label: string;
  /** The series of the bar that was clicked, on a bar chart */
  series?: string;
}

/** Bounds the value axis reaches. Data beyond them still shows: the axis grows to fit it. */
export interface ChartRangeProps {
  /** The value axis starts at this value or lower, for example 0 for a line chart */
  min?: number;
  /** The value axis ends at this value or higher, for example 100 for percentages */
  max?: number;
}

/**
 * The low and high end of the value axis: the data's range with `pad` of room on each side, or
 * out to `min` and `max` where they are set (no room is added on that side then).
 */
export function valueRange(lo: number, hi: number, p: ChartRangeProps, pad = 0): [number, number] {
  const min = typeof p.min === "number" && Number.isFinite(p.min) ? p.min : undefined;
  const max = typeof p.max === "number" && Number.isFinite(p.max) ? p.max : undefined;
  return [min == null ? lo - pad : Math.min(lo, min), max == null ? hi + pad : Math.max(hi, max)];
}

/** The props every chart takes. */
export interface ChartBaseProps extends ChartSizeProps, ChartAppearanceProps {
  /** The chart's accessible name, also the caption of its data table. By default it is made from the series names. */
  "aria-label"?: string;
  /** The text for screen readers in another language: the keyboard hint, "No data", table headings */
  strings?: Partial<ChartStrings>;
  /** How values are written: `Intl.NumberFormat` options or a function. Axis labels turn compact from 10,000. */
  format?: ChartFormat;
  /** The locale of the number format. Default `en-US`, so server and browser write the same text. */
  locale?: string;
  /** The marks grow or draw in when the chart first shows (CSS only; none with reduced motion) */
  animate?: boolean;
}

/** One series at the point a custom tooltip shows. */
export interface ChartTooltipItem {
  /** The series key (a bar or line key, a scatter group, a heatmap column) */
  key: string;
  /** The series name */
  label: string;
  /** The value */
  value: number;
  /** The value as the chart writes it, with `format` */
  text: string;
  /** The series colour, a CSS colour */
  color: string;
}

/** What a `renderTooltip` function gets: the row under the pointer and its values. */
export interface ChartTooltipContext<T> {
  /** The row's position in `data` */
  index: number;
  /** The row of `data` */
  row: T;
  /** The row's label, as the tooltip title shows it */
  label: string;
  /** The values at this point, one per visible series */
  items: ChartTooltipItem[];
}

/** Replaces the content of the hover card; the card itself, its place and the keyboard stay. */
export type ChartRenderTooltip<T> = (context: ChartTooltipContext<T>) => ReactNode;

/** Every prop name the charts read. None of them reaches the DOM. */
export const CHART_PROP_KEYS: ReadonlySet<string> = new Set<string>([
  ...SIZES,
  ...APPEARANCES,
  ...SHAPES,
  ...CURVES,
  "data",
  "x",
  "series",
  "format",
  "locale",
  "height",
  "highlight",
  "referenceLines",
  "stacked",
  "horizontal",
  "noGrid",
  "noXAxis",
  "noYAxis",
  "legend",
  "noLegend",
  "noTooltip",
  "dots",
  "noGradient",
  "monochrome",
  "area",
  "bars",
  "aria-label",
  "children",
  "strings",
  "min",
  "max",
  "onValueClick",
  "animate",
  "renderTooltip",
  "referenceRanges",
  "legendToggle",
  "logScale",
  "timeAxis",
  "timeZone",
  "lines",
  "y",
  "size",
  "group",
  "label",
  "xFormat",
  "sizeFormat",
  "columns",
  "value",
  "noLabels",
  "inlineLegend",
]);

/** The props a chart passes on to its root element: everything that is not a chart prop. */
export function domProps(props: object): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) if (!CHART_PROP_KEYS.has(key)) out[key] = value;
  return out;
}

/** The first key of a category that is set, else the default: the same rule as @vaneui/ui. */
export function pick<K extends string>(props: object, keys: readonly K[], fallback: K): K {
  const p = props as Record<string, unknown>;
  for (const key of keys) if (p[key]) return key;
  return fallback;
}

export interface Geometry {
  /** Plot height in px */
  height: number;
  /** Label text size */
  text: "xs" | "sm";
  /** Line width in px */
  stroke: number;
  /** Dot diameter in px */
  dot: number;
  /** Bar corner radius in px */
  radius: number;
  /** About how many value labels the axis shows */
  ticks: number;
  /** The widest a bar gets, in px */
  barMax: number;
  /** Donut diameter in px */
  ring: number;
  /** Sparkline height in px */
  spark: number;
}

/** Per-size geometry: plot height, label text, strokes, bar corners, ticks. */
export const GEOMETRY: Record<ChartSize, Geometry> = {
  xs: { height: 96, text: "xs", stroke: 1.5, dot: 6, radius: 2, ticks: 3, barMax: 12, ring: 96, spark: 20 },
  sm: { height: 144, text: "xs", stroke: 2, dot: 8, radius: 3, ticks: 5, barMax: 18, ring: 120, spark: 28 },
  md: { height: 192, text: "xs", stroke: 2, dot: 8, radius: 4, ticks: 5, barMax: 24, ring: 152, spark: 36 },
  lg: { height: 256, text: "sm", stroke: 2.5, dot: 10, radius: 5, ticks: 5, barMax: 32, ring: 184, spark: 44 },
  xl: { height: 320, text: "sm", stroke: 3, dot: 10, radius: 6, ticks: 6, barMax: 40, ring: 220, spark: 52 },
};

/**
 * The colour of an appearance as a mark (a fill or a stroke), from the chart tokens. Primary,
 * secondary and tertiary are the surface's text colours (`--vane-chart-ink`, `-2`, `-3`), which a
 * filled surface sets to its own text colour.
 */
export function appearanceColor(appearance: ChartAppearance): string {
  switch (appearance) {
    case "accent":
      return "var(--chart-1)";
    case "primary":
      return "var(--vane-chart-ink)";
    case "secondary":
      return "var(--vane-chart-ink-2)";
    case "tertiary":
      return "var(--vane-chart-ink-3)";
    default:
      return `var(--chart-${appearance})`;
  }
}

const isAppearance = (value: string): value is ChartAppearance => (APPEARANCES as readonly string[]).includes(value);

/** A tint of a colour: `percent` of it over transparent. */
export const tint = (color: string, percent: number) => `color-mix(in oklab, ${color} ${percent}%, transparent)`;

/**
 * A muted step of a colour for a mark that carries data: `percent` of it mixed with
 * `--chart-muted`, a gray at 3:1 on the card, so the step keeps 3:1 as well. A tint over
 * transparent fades towards the card and fell to 1.5:1.
 */
export const muted = (color: string, percent: number) => `color-mix(in oklab, ${color} ${percent}%, var(--chart-muted))`;

/**
 * The colour of series `index` of `count`. A set colour wins. One series takes the chart's
 * appearance. More series take palette slots in a fixed order, or with `monochrome` steps of the
 * appearance, strongest first: from the appearance towards the text colour to a muted step, each
 * at 3:1 or more on the card.
 */
export function seriesColor(color: ChartColor | undefined, index: number, count: number, base: ChartAppearance, monochrome: boolean): string {
  if (typeof color === "number") return `var(--chart-${color})`;
  if (color) return isAppearance(color) ? appearanceColor(color) : color;
  if (count === 1) return appearanceColor(base);
  if (monochrome) {
    const color = appearanceColor(base);
    const strong = `color-mix(in oklab, ${color} 60%, var(--vane-chart-ink))`;
    return `color-mix(in oklab, ${strong} ${Math.round(100 - (index * 100) / Math.max(1, count - 1))}%, ${muted(color, 35)})`;
  }
  return `var(--chart-${(index % 8) + 1})`;
}

/**
 * The forced-colours pattern of series `index`: one of 8, like the palette slots. Forced colours
 * draw every mark in the same ink, so series are told apart by a dash (lines), a hatch (bars,
 * parts, donut segments) or a shape (points), set in `charts.css` per `data-pattern`.
 */
export const patternOf = (index: number | undefined): number | undefined => (index == null ? undefined : index % 8);

/** A function that writes a value with the chart's format and locale. */
export function formatter(format: ChartFormat | undefined, locale = "en-US"): (value: number) => string {
  if (typeof format === "function") return format;
  const nf = new Intl.NumberFormat(locale, format ?? { maximumFractionDigits: 2 });
  if (format) return (value) => nf.format(value);
  // Two decimals by default; a value too small for them keeps two significant digits, not "0".
  const small = new Intl.NumberFormat(locale, { maximumSignificantDigits: 2 });
  return (value) => (value !== 0 && Math.abs(value) < 0.01 ? small.format(value) : nf.format(value));
}

const DIGIT_OPTIONS = ["minimumFractionDigits", "maximumFractionDigits", "minimumSignificantDigits", "maximumSignificantDigits"] as const;

/**
 * Axis labels: compact from 10,000 up, unless the format says otherwise. Two ticks never read the
 * same: when the format rounds them together (0.0000004 and 0.0000005 to "0", 100,100 and 100,200
 * to "100K") and sets no digits of its own, the labels get as many decimals as they need.
 * `ticks` is every tick, or the largest one.
 */
export function tickFormatter(format: ChartFormat | undefined, locale: string | undefined, ticks: number | readonly number[]): (value: number) => string {
  if (typeof format === "function") return format;
  const values = typeof ticks === "number" ? [ticks] : ticks;
  const largest = Math.max(0, ...values.map((v) => Math.abs(v)));
  const options: Intl.NumberFormatOptions | undefined = largest >= 10000 && !format?.notation ? { ...format, notation: "compact" } : format;
  const first = formatter(options, locale);
  const apart = (f: (value: number) => string) => new Set(values.map(f)).size === new Set(values).size;
  if (values.length < 2 || apart(first) || DIGIT_OPTIONS.some((key) => format?.[key] != null)) return first;
  for (let digits = 0; digits <= 20; digits++) {
    let f: (value: number) => string;
    try {
      f = formatter({ ...options, maximumFractionDigits: digits }, locale);
    } catch {
      // fewer than the style's own minimum (a currency's cents)
      continue;
    }
    if (apart(f)) return f;
  }
  return first;
}

/** Round axis values from the top down that cover `min` to `max`, about `count` of them. */
export function niceTicks(min: number, max: number, count: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    min = 0;
    max = 1;
  }
  if (min === max) {
    max = max === 0 ? 1 : max + Math.abs(max) * 0.1;
    min = Math.min(0, min);
    if (min === max) min = max - 1;
  }
  const raw = (max - min) / Math.max(1, count - 1);
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw - 1e-12) ?? 10 * pow;
  const lo = Math.floor(min / step + 1e-9) * step;
  const hi = Math.ceil(max / step - 1e-9) * step;
  const ticks: number[] = [];
  // 12 significant digits drop the float error of the steps at any scale, millionths included
  for (let v = hi; v >= lo - step / 2; v -= step) ticks.push(Number(v.toPrecision(12)) || 0);
  return ticks.length > 1 ? ticks : [hi + step, lo];
}

/** A value's position from the top of the plot (from the start, on a horizontal value axis), 0 to 100. */
export const yOf = (value: number, ticks: readonly number[]) =>
  ((ticks[0] - value) / (ticks[0] - ticks[ticks.length - 1] || 1)) * 100;

export type Point = [number, number];

const round = (n: number) => Math.round(n * 1000) / 1000;
/** A point as path text, rounded to 3 decimals. */
export const pt = (p: Point) => `${round(p[0])},${round(p[1])}`;

/** A monotone cubic curve through the points: it never overshoots a peak or dips below a valley. */
function monotone(points: Point[]): string {
  const n = points.length;
  if (n < 3) return `M${points.map(pt).join(" L")}`;
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = points[i + 1][0] - points[i][0];
    m[i] = (points[i + 1][1] - points[i][1]) / (dx[i] || 1);
  }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  t[n - 1] = m[n - 2];
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const s = a * a + b * b;
    if (s > 9) {
      const k = 3 / Math.sqrt(s);
      t[i] = k * a * m[i];
      t[i + 1] = k * b * m[i];
    }
  }
  let d = `M${pt(points[0])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${pt([points[i][0] + h, points[i][1] + t[i] * h])} ${pt([points[i + 1][0] - h, points[i + 1][1] - t[i + 1] * h])} ${pt(points[i + 1])}`;
  }
  return d;
}

function step(points: Point[]): string {
  let d = `M${pt(points[0])}`;
  for (let i = 1; i < points.length; i++) {
    const mid = round((points[i - 1][0] + points[i][0]) / 2);
    d += ` H${mid} V${round(points[i][1])} H${round(points[i][0])}`;
  }
  return d;
}

/** The path of one run of points (no gaps) in the chosen curve. */
export function linePath(points: Point[], curve: ChartCurve): string {
  if (points.length === 1) return `M${pt(points[0])} L${pt(points[0])}`;
  if (curve === "curveLinear") return `M${points.map(pt).join(" L")}`;
  if (curve === "curveStep") return step(points);
  return monotone(points);
}

/** Splits the points at missing values, so a gap in the data is a gap in the line. */
export function runs(values: readonly (number | null)[], x: (i: number) => number, y: (v: number) => number): { points: Point[]; indexes: number[] }[] {
  const out: { points: Point[]; indexes: number[] }[] = [];
  let points: Point[] = [];
  let indexes: number[] = [];
  values.forEach((v, i) => {
    if (v == null || Number.isNaN(v)) {
      if (points.length) out.push({ points, indexes });
      points = [];
      indexes = [];
      return;
    }
    points.push([x(i), y(v)]);
    indexes.push(i);
  });
  if (points.length) out.push({ points, indexes });
  return out;
}

/** "newCustomers" -> "New customers", "net_revenue" -> "Net revenue". */
export function humanize(key: string): string {
  const s = key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** A number from a data value: numbers stay, anything else is a missing value. */
export const toNumber = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** A string id from React's `useId`, safe in a `url(#...)` reference. */
export const cssId = (id: string) => `vc${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;

/** "A", "A and B", "A, B and C": the names in a chart's default accessible name. */
export function listNames(names: readonly string[]): string {
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** A position on the value axis of a chart, 0 at the top (the high end) to 100 at the bottom. */
export interface Scale {
  /** The axis values, from the top down */
  ticks: number[];
  /** A value's position, 0 to 100 */
  pos: (value: number) => number;
  /** A value the scale can show (a log scale shows none at or below zero) */
  shows: (value: number) => boolean;
}

/** An even scale with round values from `lo` to `hi`, about `count` of them. */
export function linearScale(lo: number, hi: number, count: number): Scale {
  const ticks = niceTicks(lo, hi, count);
  return { ticks, pos: (v) => yOf(v, ticks), shows: () => true };
}

/**
 * A log scale: powers of 10 that cover `lo` to `hi`, with 2 and 5 between them when the data spans
 * only a decade or two. Values at or below zero have no place on it.
 */
export function logScale(lo: number, hi: number): Scale {
  if (!(lo > 0)) lo = hi > 0 ? hi / 10 : 1;
  if (!(hi > 0) || hi < lo) hi = lo * 10;
  let bottom = Math.floor(Math.log10(lo) + 1e-9);
  let top = Math.ceil(Math.log10(hi) - 1e-9);
  if (top === bottom) top += 1;
  const decades = top - bottom;
  const steps = decades <= 2 ? [5, 2, 1] : [1];
  const ticks: number[] = [];
  for (let e = top; e >= bottom; e--) {
    for (const m of steps) {
      const v = m * 10 ** e;
      if (e === top && m !== 1) continue;
      ticks.push(Number(v.toPrecision(12)));
    }
  }
  // Trim the steps between powers of ten that lie well outside the data.
  while (ticks.length > 3 && ticks[1] >= hi) ticks.shift();
  while (ticks.length > 3 && ticks[ticks.length - 2] <= lo) ticks.pop();
  bottom = Math.log10(ticks[ticks.length - 1]);
  const span = Math.log10(ticks[0]) - bottom || 1;
  return { ticks, pos: (v) => ((Math.log10(ticks[0]) - Math.log10(v)) / span) * 100, shows: (v) => v > 0 };
}

/** An x value: a category label, a number, or a date on a time axis. */
export type XValue = string | number | Date;

/** A value as milliseconds since 1970, for a time axis: a Date, or with `parse` an ISO string or a number of milliseconds. */
export function toTime(value: unknown, parse: boolean): number | null {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.getTime() : null;
  if (!parse) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const t = Date.parse(value);
    return Number.isFinite(t) ? t : null;
  }
  return null;
}

const MS = { second: 1000, minute: 60_000, hour: 3_600_000, day: 86_400_000 } as const;
type TimeUnit = "second" | "minute" | "hour" | "day" | "week" | "month" | "year";
const UNIT_MS: Record<TimeUnit, number> = { ...MS, week: 7 * MS.day, month: 30.44 * MS.day, year: 365.25 * MS.day };

/** The steps a time axis can take, finest first. */
const TIME_STEPS: [TimeUnit, number][] = [
  ["second", 1], ["second", 5], ["second", 15], ["second", 30],
  ["minute", 1], ["minute", 5], ["minute", 15], ["minute", 30],
  ["hour", 1], ["hour", 3], ["hour", 6], ["hour", 12],
  ["day", 1], ["day", 2], ["week", 1], ["week", 2],
  ["month", 1], ["month", 3], ["month", 6],
  ["year", 1], ["year", 2], ["year", 5], ["year", 10], ["year", 25], ["year", 50], ["year", 100],
];

/** The offset of `timeZone` from UTC at instant `t`, in ms. */
function zoneOffset(t: number, timeZone: string): number {
  if (timeZone === "UTC") return 0;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(t);
  const get = (type: string) => Number(parts.find((x) => x.type === type)?.value ?? 0);
  const wall = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
  return wall - Math.floor(t / 1000) * 1000;
}

/** The instant of a wall-clock time in `timeZone`, the wall clock written as a UTC time. */
function fromWall(wall: number, timeZone: string): number {
  const guess = wall - zoneOffset(wall, timeZone);
  return wall - zoneOffset(guess, timeZone);
}

/** The start of the step that holds wall time `w` (a UTC time stamp read as a wall clock). */
function floorWall(w: number, unit: TimeUnit, step: number): number {
  const d = new Date(w);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  switch (unit) {
    case "year":
      return Date.UTC(Math.floor(y / step) * step, 0, 1);
    case "month":
      return Date.UTC(y, Math.floor(m / step) * step, 1);
    case "week":
      return Date.UTC(y, m, d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    case "day":
      return Date.UTC(y, m, d.getUTCDate());
    case "hour":
      return Date.UTC(y, m, d.getUTCDate(), Math.floor(d.getUTCHours() / step) * step);
    case "minute":
      return Date.UTC(y, m, d.getUTCDate(), d.getUTCHours(), Math.floor(d.getUTCMinutes() / step) * step);
    default:
      return Date.UTC(y, m, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), Math.floor(d.getUTCSeconds() / step) * step);
  }
}

/** Wall time `w` moved on by `step` units. */
function addWall(w: number, unit: TimeUnit, step: number): number {
  const d = new Date(w);
  if (unit === "year") return Date.UTC(d.getUTCFullYear() + step, d.getUTCMonth(), d.getUTCDate());
  if (unit === "month") return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + step, d.getUTCDate());
  if (unit === "week") return w + step * UNIT_MS.week;
  if (unit === "day") return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + step, d.getUTCHours(), d.getUTCMinutes());
  return w + step * UNIT_MS[unit];
}

/** The finest unit the times fall on: whole years, months, days, hours, minutes or seconds. */
function timeGrain(times: readonly number[], timeZone: string): TimeUnit {
  const walls = times.map((t) => new Date(t + zoneOffset(t, timeZone)));
  if (walls.some((d) => d.getUTCSeconds() || d.getUTCMilliseconds())) return "second";
  if (walls.some((d) => d.getUTCMinutes())) return "minute";
  if (walls.some((d) => d.getUTCHours())) return "hour";
  if (walls.some((d) => d.getUTCDate() !== 1)) return "day";
  if (walls.length > 1 && walls.some((d) => d.getUTCMonth())) return "month";
  return walls.length > 1 ? "year" : "day";
}

export interface TimeAxis {
  /** Tick times and their labels, oldest first */
  ticks: { time: number; text: string }[];
  /** A point's label for its tooltip and the data table, at the grain of the data */
  title: (time: number) => string;
  /** A category label for a date (bars), at the grain of the data */
  label: (time: number) => string;
}

const dateFormat = (locale: string, timeZone: string, options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat(locale, { timeZone, ...options });
  return (t: number) => f.format(t);
};

/**
 * Ticks and labels for dates. The ticks fall on round times in `timeZone` (whole hours, days, the
 * first of a month), about `count` of them; a tick on January 1 shows its year.
 */
export function timeAxis(times: readonly number[], count: number, locale = "en-US", timeZone = "UTC"): TimeAxis {
  const grain = times.length ? timeGrain(times, timeZone) : "day";
  const f = (o: Intl.DateTimeFormatOptions) => dateFormat(locale, timeZone, o);
  const year = f({ year: "numeric" });
  const month = f({ month: "short" });
  const monthYear = f({ month: "short", year: "numeric" });
  const day = f({ month: "short", day: "numeric" });
  const dayYear = f({ month: "short", day: "numeric", year: "numeric" });
  const clock = f({ hour: "numeric", minute: "2-digit" });
  const clockSeconds = f({ hour: "numeric", minute: "2-digit", second: "2-digit" });
  const full = f({ month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  const fullSeconds = f({ month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" });
  const wallOf = (t: number) => new Date(t + zoneOffset(t, timeZone));
  const startOfYear = (t: number) => {
    const d = wallOf(t);
    return d.getUTCMonth() === 0 && d.getUTCDate() === 1 && !d.getUTCHours() && !d.getUTCMinutes();
  };
  const midnight = (t: number) => {
    const d = wallOf(t);
    return !d.getUTCHours() && !d.getUTCMinutes() && !d.getUTCSeconds();
  };
  const titleOf: Record<TimeUnit, (t: number) => string> = {
    year,
    month: monthYear,
    week: dayYear,
    day: dayYear,
    hour: full,
    minute: full,
    second: fullSeconds,
  };
  const labelOf: Record<TimeUnit, (t: number) => string> = {
    year,
    month: (t) => (startOfYear(t) ? year(t) : month(t)),
    week: day,
    day,
    hour: (t) => (midnight(t) ? day(t) : clock(t)),
    minute: (t) => (midnight(t) ? day(t) : clock(t)),
    second: clockSeconds,
  };

  const lo = Math.min(...times);
  const hi = Math.max(...times);
  const span = hi - lo;
  const ticks: { time: number; text: string }[] = [];
  if (times.length && span > 0) {
    const [unit, step] = TIME_STEPS.find(([u, s]) => span / (UNIT_MS[u] * s) <= count) ?? TIME_STEPS[TIME_STEPS.length - 1];
    let w = floorWall(lo + zoneOffset(lo, timeZone), unit, step);
    for (let guard = 0; guard < 1000; guard++) {
      const t = fromWall(w, timeZone);
      if (t > hi) break;
      if (t >= lo) {
        const text =
          unit === "year"
            ? year(t)
            : unit === "month"
              ? startOfYear(t)
                ? year(t)
                : month(t)
              : unit === "week" || unit === "day"
                ? startOfYear(t)
                  ? dayYear(t)
                  : day(t)
                : unit === "hour" || unit === "minute"
                  ? midnight(t)
                    ? day(t)
                    : clock(t)
                  : clockSeconds(t);
        ticks.push({ time: t, text });
      }
      w = addWall(w, unit, step);
    }
  } else if (times.length) {
    ticks.push({ time: lo, text: labelOf[grain](lo) });
  }
  return { ticks, title: titleOf[grain], label: labelOf[grain] };
}
