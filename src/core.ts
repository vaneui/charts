// Shared, framework-free parts of every chart: the boolean prop categories, per-size geometry,
// colours, number formats, scales and paths. Nothing here touches React or the DOM, so it runs
// the same on the server and in the browser.

export const SIZES = ["xs", "sm", "md", "lg", "xl"] as const;
export const APPEARANCES = ["primary", "accent", "secondary", "tertiary", "success", "danger", "warning", "info"] as const;
export const SHAPES = ["rounded", "pill", "sharp"] as const;
export const CURVES = ["curveSmooth", "curveLinear", "curveStep"] as const;

export type ChartSize = (typeof SIZES)[number];
export type ChartAppearance = (typeof APPEARANCES)[number];
export type ChartShape = (typeof SHAPES)[number];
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
}

export const DEFAULT_STRINGS: ChartStrings = {
  hint: "Arrow keys move between the points, Escape hides the values.",
  select: "Enter selects the value.",
  noData: "No data",
  part: "Part",
  value: "Value",
  share: "Share",
  values: "{count} values, from {first} to {last}",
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
}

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

/** The colour of an appearance as a mark (a fill or a stroke), from the chart tokens. */
export function appearanceColor(appearance: ChartAppearance): string {
  switch (appearance) {
    case "accent":
      return "var(--chart-1)";
    case "primary":
    case "secondary":
    case "tertiary":
      return `var(--color-text-${appearance})`;
    default:
      return `var(--chart-${appearance})`;
  }
}

const isAppearance = (value: string): value is ChartAppearance => (APPEARANCES as readonly string[]).includes(value);

/** A tint of a colour: `percent` of it over transparent. */
export const tint = (color: string, percent: number) => `color-mix(in oklab, ${color} ${percent}%, transparent)`;

/**
 * The colour of series `index` of `count`. A set colour wins. One series takes the chart's
 * appearance. More series take palette slots in a fixed order, or with `monochrome` tints of the
 * appearance, darkest first.
 */
export function seriesColor(color: ChartColor | undefined, index: number, count: number, base: ChartAppearance, monochrome: boolean): string {
  if (typeof color === "number") return `var(--chart-${color})`;
  if (color) return isAppearance(color) ? appearanceColor(color) : color;
  if (count === 1) return appearanceColor(base);
  if (monochrome) return tint(appearanceColor(base), Math.round(100 - (index * 60) / Math.max(1, count - 1)));
  return `var(--chart-${(index % 8) + 1})`;
}

/** A function that writes a value with the chart's format and locale. */
export function formatter(format: ChartFormat | undefined, locale = "en-US"): (value: number) => string {
  if (typeof format === "function") return format;
  const nf = new Intl.NumberFormat(locale, format ?? { maximumFractionDigits: 2 });
  return (value) => nf.format(value);
}

/** Axis labels: compact from 10,000 up, unless the format says otherwise. */
export function tickFormatter(format: ChartFormat | undefined, locale: string | undefined, largest: number): (value: number) => string {
  if (typeof format === "function") return format;
  if (Math.abs(largest) >= 10000 && !format?.notation) return formatter({ ...format, notation: "compact" }, locale);
  return formatter(format, locale);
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
  for (let v = hi; v >= lo - step / 2; v -= step) ticks.push(Math.round(v * 1e6) / 1e6 || 0);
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
