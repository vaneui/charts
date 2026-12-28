// The parts the charts share: keys, legend, tooltip, the hidden data table, and the frame of the
// x/y charts (value labels, plot, category labels).
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from "react";
import { Card, Row, Text } from "@vaneui/ui";
import type { ChartColor, ChartSize, XValue } from "./core";
import { GEOMETRY, patternOf, seriesColor, tint } from "./core";

/** `area` and `point` draw a square like `square`; in forced colours they take the pattern of an area's line and a point's shape. */
export type KeyKind = "line" | "dash" | "square" | "area" | "point";

/**
 * A small mark that names a series: a line for lines, a square for bars, areas, points and parts.
 * `pattern` is the series' place in the chart: in forced colours, where every mark takes the same
 * ink, it picks the dash, hatch or shape that tells the series apart, and the key draws the same.
 */
export function Key({ color, kind, pattern }: { color: string; kind: KeyKind; pattern?: number }) {
  return (
    <span
      className="vane-chart-key"
      data-kind={kind}
      data-pattern={patternOf(pattern)}
      style={{ "--vane-chart-key": color } as CSSProperties}
      aria-hidden="true"
    />
  );
}

/**
 * The hatches of patterns 1 to 7 for SVG marks that cannot take a CSS background (donut
 * segments), as `<pattern>`s named `${id}-p1` to `${id}-p7`. They match the hatches `charts.css`
 * gives bars and keys in forced colours, and are used only there.
 */
export function Hatches({ id, turn = 0 }: { id: string; /** Degrees that undo a rotation of the marks that use them */ turn?: number }) {
  const tile = (n: number, children: ReactNode, rotate = 0) => (
    <pattern key={n} id={`${id}-p${n}`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform={rotate + turn ? `rotate(${rotate + turn})` : undefined}>
      <rect className="vane-chart-hatch-paper" width="4" height="4" />
      {children}
    </pattern>
  );
  return (
    <defs>
      {tile(1, <rect className="vane-chart-hatch-ink" width="1.5" height="4" />, -45)}
      {tile(2, <rect className="vane-chart-hatch-ink" width="1.5" height="4" />, 45)}
      {tile(
        3,
        <>
          <rect className="vane-chart-hatch-ink" width="1" height="4" />
          <rect className="vane-chart-hatch-ink" width="4" height="1" />
        </>,
        45,
      )}
      {tile(4, <rect className="vane-chart-hatch-ink" width="4" height="1.5" />)}
      {tile(5, <circle className="vane-chart-hatch-ink" cx="2" cy="2" r="1.2" />)}
      {tile(6, <rect className="vane-chart-hatch-ink" width="1.5" height="4" />)}
      {tile(7, <path className="vane-chart-hatch-ink" d="M0 0h2v2H0zM2 2h2v2H2z" />)}
    </defs>
  );
}

export interface LegendItem {
  /** The series key, passed to `onToggle` */
  key?: string;
  label: string;
  color: string;
  kind: KeyKind;
  /** The series' place, for its forced-colours pattern */
  pattern?: number;
  /** A series switched off in a toggling legend */
  hidden?: boolean;
}

/**
 * The series names under the plot. A plain legend is hidden from screen readers, which read the
 * data table. With `onToggle` each name is a button that shows or hides its series.
 */
export function Legend({ items, onToggle, label }: { items: LegendItem[]; onToggle?: (key: string) => void; label?: string }) {
  if (onToggle)
    return (
      <Row sm flexWrap className="vane-chart-legend" role="group" aria-label={label}>
        {items.map((item) => (
          <Row
            xs
            key={item.key ?? item.label}
            tag="button"
            type="button"
            className="vane-chart-legend-item vane-chart-legend-button"
            aria-pressed={!item.hidden}
            data-hidden={item.hidden ? "" : undefined}
            onClick={() => onToggle(item.key ?? item.label)}
          >
            <Key color={item.color} kind={item.kind} pattern={item.pattern} />
            <Text tag="span" xs secondary>
              {item.label}
            </Text>
          </Row>
        ))}
      </Row>
    );
  return (
    <Row sm flexWrap className="vane-chart-legend" aria-hidden="true">
      {items.map((item) => (
        <Row xs key={item.key ?? item.label} className="vane-chart-legend-item">
          <Key color={item.color} kind={item.kind} pattern={item.pattern} />
          <Text tag="span" xs secondary>
            {item.label}
          </Text>
        </Row>
      ))}
    </Row>
  );
}

export interface TooltipRow {
  label: string;
  value: string;
  /** The key's colour; an empty string draws no key (a row about the same mark as the one above) */
  color: string;
  kind: KeyKind;
  /** The series' place, for its forced-colours pattern */
  pattern?: number;
}

/**
 * One card with every series at the active point, at `x`/`y` percent of the plot. It opens
 * towards the wider side of the point and never past the plot's edges: a full-width row holds a
 * spacer as wide as the room before the card, and the spacer gives way when the card would cross
 * the edge, so no script measures the card. `middle` centres it on `y` instead of hanging below it;
 * in a narrow chart, where the card may be pushed over the point, it sits `gap` above or below the
 * point instead.
 */
export function Tooltip({
  x,
  y,
  title,
  rows,
  middle = false,
  gap,
  content,
}: {
  /** The point across the plot in percent, or a CSS length from the row's start */
  x: number | string;
  y: number;
  title: string;
  rows: TooltipRow[];
  middle?: boolean;
  /** From the point to the card's edge when a narrow chart puts the card above or below it; 12px by default */
  gap?: string;
  /** A `renderTooltip` result, in place of the title and rows */
  content?: ReactNode;
}) {
  const flip = typeof x === "number" && x > 50;
  const style: Record<string, string> = { top: `${y}%`, "--vane-chart-tip-x": typeof x === "number" ? `${x}%` : x };
  if (gap) style["--vane-chart-tip-gap"] = gap;
  return (
    <div
      className="vane-chart-tip"
      data-flip={flip ? "" : undefined}
      data-middle={middle ? "" : undefined}
      data-below={middle && y <= 50 ? "" : undefined}
      aria-hidden="true"
      style={style as CSSProperties}
    >
      <Card xs shadow noGap className="vane-chart-tooltip">
        {content !== undefined ? (
          content
        ) : (
          <>
            <Text tag="span" xs secondary className="vane-chart-tooltip-title">
              {title}
            </Text>
            {rows.map((row) => (
              <Row key={row.label} sm justifyBetween>
                <Row xs>
                  {row.color && <Key color={row.color} kind={row.kind} pattern={row.pattern} />}
                  <Text tag="span" xs secondary>
                    {row.label}
                  </Text>
                </Row>
                <Text tag="span" xs fontSemibold>
                  {row.value}
                </Text>
              </Row>
            ))}
          </>
        )}
      </Card>
    </div>
  );
}

/** What a screen reader hears for the active point: the title, then each series and its value. */
export const describeRows = (title: string, rows: { label: string; value: string }[]) =>
  `${title}: ${rows.map((row) => `${row.label} ${row.value}`).join(", ")}`;

/** The data as a table for screen readers: the same numbers the chart draws. */
export function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  return (
    // The clipped box wraps the table: a caption is laid out outside the table's own box, and
    // one browser left it over the chart, where it took the pointer.
    <div className="vane-chart-sr">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {head.map((cell, i) => (
              <th key={i} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) =>
                j === 0 ? (
                  <th key={j} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={j}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface AxisLabel {
  text: string;
  /** Position along the axis, 0 to 100 */
  pos: number;
  /** A value label hidden under a narrow plot: 2 below 360px, 4 below 220px */
  thin?: 2 | 4;
  /** A value label: few and far apart, so thinned by fixed widths (see `valueLabels`) */
  value?: boolean;
  /**
   * The first (`start`) or the last (`end`) label of the axis, and its only one by the end nearer its
   * point: it moves off its point as far as that end of the plot when it needs the room. A value
   * label starts or ends at its point instead.
   */
  edge?: "start" | "end";
  /**
   * A category label's room in each plan of the axis (see `fitLabels`), densest first, in
   * thousandths of a percent of the axis: twice the distance to where it meets a neighbour. 0 where
   * the plan does not show it.
   */
  rooms?: readonly number[];
}

export interface FrameProps {
  size: ChartSize;
  height: number;
  yLabels: AxisLabel[];
  xLabels: AxisLabel[];
  /** The narrowest plot each plan of the category labels shows on, in px, densest first (see `fitLabels`) */
  xPlans?: readonly number[];
  showY: boolean;
  showX: boolean;
  /** The row under the plot, in place of the x labels (the step names of a funnel, which wrap) */
  xAxis?: ReactNode;
  /** Category labels on the y axis (horizontal bars): each sits in the middle of its row */
  rowLabels?: boolean;
  /** Grid lines, drawn behind the marks */
  grid?: ReactNode;
  /** The marks drawn in SVG: lines, areas */
  svg: ReactNode;
  overlay?: ReactNode;
  /** The marks grow or draw in on first show */
  animate?: boolean;
  legend?: ReactNode;
  after?: ReactNode;
  plotProps: HTMLAttributes<HTMLDivElement>;
  rootProps: Record<string, unknown>;
  className?: string;
  style?: CSSProperties;
  figureRef?: Ref<HTMLElement>;
}

/** A number for the stylesheet: at most three decimals, no trailing zeros. */
const decimal = (v: number) => String(Math.round(v * 1000) / 1000);

/**
 * The custom properties of the x axis: the narrowest plot each plan of its category labels shows on
 * (`--vane-chart-w1` for the densest; the last plan shows at every width).
 */
function planStyle(plans: readonly number[] | undefined): CSSProperties | undefined {
  if (!plans?.length) return undefined;
  const style: Record<string, string> = {};
  plans.forEach((plot, p) => {
    if (p < plans.length - 1) style[`--vane-chart-w${p + 1}`] = `${decimal(plot)}px`;
  });
  return style as CSSProperties;
}

/**
 * The custom properties of a category label's slot: its point (`--vane-chart-pos`, in percent of
 * the axis) and, for each plan, how its room changes from the next sparser plan
 * (`--vane-chart-d1` ...): the stylesheet adds up the changes of the plans that fit the plot, so
 * the sum is the room in the densest of them, 0 where that plan does not show the label.
 */
function slotStyle(label: AxisLabel): CSSProperties {
  const style: Record<string, string> = { "--vane-chart-pos": decimal(label.pos) };
  const rooms = label.rooms ?? [];
  rooms.forEach((room, p) => {
    const change = room - (rooms[p + 1] ?? 0);
    if (change) style[`--vane-chart-d${p + 1}`] = decimal(change / 1000);
  });
  return style as CSSProperties;
}

/** The frame of the x/y charts: value labels, the plot, category labels, the legend and the table. */
export function Frame(props: FrameProps) {
  const g = GEOMETRY[props.size];
  const text = { xs: g.text === "xs", sm: g.text === "sm" };
  // The column of labels beside the plot is as wide as its widest label (up to its max-width): a
  // hidden copy of every label, one to a line, sizes it, since the label with the most characters is
  // not always the widest ("Mon" and "Wed", "1.5M" and "500K").
  const sizes = Array.from(new Set(props.yLabels.map((l) => l.text))).flatMap((t, i) => (i ? [<br key={i} />, t] : [t]));
  return (
    <figure
      {...props.rootProps}
      ref={props.figureRef}
      className={props.className ? `vane-chart ${props.className}` : "vane-chart"}
      data-size={props.size}
      data-animate={props.animate ? "" : undefined}
      style={props.style}
    >
      <div className="vane-chart-body" data-y={props.showY ? "" : undefined}>
        {props.showY && (
          <div className="vane-chart-y" aria-hidden="true" data-rows={props.rowLabels ? "" : undefined}>
            <Text tag="span" {...text} className="vane-chart-sizer">
              {sizes}
            </Text>
            {props.yLabels.map((label, i) => (
              <Text key={i} tag="span" tertiary {...text} className="vane-chart-tick" style={{ top: `${label.pos}%` }}>
                {label.text}
              </Text>
            ))}
          </div>
        )}
        <div {...props.plotProps} className="vane-chart-plot" style={{ height: props.height }}>
          {props.grid && (
            <svg className="vane-chart-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              {props.grid}
            </svg>
          )}
          {props.svg && (
            <svg className="vane-chart-svg vane-chart-marks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              {props.svg}
            </svg>
          )}
          {props.overlay}
        </div>
        {props.showX && props.xAxis}
        {props.showX && !props.xAxis && (
          <div className="vane-chart-x" aria-hidden="true" style={planStyle(props.xPlans)}>
            {props.xLabels.map((label, i) =>
              label.rooms ? (
                <span key={i} className="vane-chart-xslot" style={slotStyle(label)}>
                  <Text tag="span" tertiary {...text} className="vane-chart-xlabel" data-edge={label.edge}>
                    {label.text}
                  </Text>
                </span>
              ) : (
                <Text
                  key={i}
                  tag="span"
                  tertiary
                  {...text}
                  className="vane-chart-xlabel"
                  data-edge={label.pos <= 0 ? "start" : label.pos >= 100 ? "end" : undefined}
                  data-thin={label.thin}
                  data-value={label.value && label.thin ? "" : undefined}
                  style={{ "--vane-chart-at": `${label.pos}%` } as CSSProperties}
                >
                  {label.text}
                </Text>
              ),
            )}
          </div>
        )}
      </div>
      {props.legend}
      {props.after}
    </figure>
  );
}

/** Grid lines at the value ticks, the zero line a step stronger. */
export function GridLines({ ticks, pos, vertical = false }: { ticks: readonly number[]; pos: (v: number) => number; vertical?: boolean }) {
  return (
    <g className="vane-chart-grid">
      {ticks.map((t) => {
        const p = Math.round(pos(t) * 1000) / 1000;
        const zero = t === 0 ? "" : undefined;
        return vertical ? (
          <line key={t} x1={p} x2={p} y1="0" y2="100" data-zero={zero} vectorEffect="non-scaling-stroke" />
        ) : (
          <line key={t} x1="0" x2="100" y1={p} y2={p} data-zero={zero} vectorEffect="non-scaling-stroke" />
        );
      })}
    </g>
  );
}

export interface ReferenceLine {
  /** The value the line marks */
  y: number;
  /** A name before the value: "Target", "Limit", "Average" */
  label?: string;
}

/** Dashed lines across the plot at a value, each with its label. */
export function ReferenceLines({ lines, pos, format, vertical = false }: { lines: readonly ReferenceLine[]; pos: (v: number) => number; format: (v: number) => string; vertical?: boolean }) {
  return (
    <>
      {lines.map((line, i) => {
        const p = pos(line.y);
        // a value the axis has no place for (zero or below on a log scale) draws no line
        if (!Number.isFinite(p)) return null;
        return (
          <div key={i} className="vane-chart-ref" data-vertical={vertical ? "" : undefined} style={vertical ? { left: `${p}%` } : { top: `${p}%` }}>
            <Text tag="span" xs secondary className="vane-chart-ref-label">
              {line.label ? `${line.label} ${format(line.y)}` : format(line.y)}
            </Text>
          </div>
        );
      })}
    </>
  );
}

export interface ReferenceRange {
  /** A band across the plot between two values: a target zone, a normal range */
  y?: readonly [number, number];
  /** A band along the x axis between two x values (category labels, numbers, or dates on a time axis): a weekend, a sale */
  x?: readonly [XValue, XValue];
  /** A name at the band's corner */
  label?: string;
  /** An appearance name, a palette slot from 1 to 8, or any CSS colour; a neutral tint by default */
  color?: ChartColor;
}

/** The value ends of the y bands, so the value axis reaches them. */
export const rangeValues = (ranges: readonly ReferenceRange[] | undefined) => (ranges ?? []).flatMap((r) => (r.y ? [r.y[0], r.y[1]] : []));

/**
 * Shaded bands behind the marks. `ypos` places a value, `xspan` the start and end of an x band
 * (null when its values are not on the axis). On a horizontal bar chart `vertical` turns them round.
 */
export function ReferenceRanges({
  ranges,
  ypos,
  xspan,
  vertical = false,
}: {
  ranges: readonly ReferenceRange[];
  ypos: (v: number) => number;
  xspan: (from: XValue, to: XValue) => [number, number] | null;
  vertical?: boolean;
}) {
  return (
    <>
      {ranges.map((r, i) => {
        let box: CSSProperties | null = null;
        if (r.y) {
          const a = ypos(r.y[0]);
          const b = ypos(r.y[1]);
          if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
          const start = Math.max(0, Math.min(a, b));
          const end = Math.min(100, Math.max(a, b));
          box = vertical ? { left: `${start}%`, width: `${end - start}%`, top: 0, bottom: 0 } : { top: `${start}%`, height: `${end - start}%`, left: 0, right: 0 };
        } else if (r.x) {
          const span = xspan(r.x[0], r.x[1]);
          if (!span) return null;
          const start = Math.max(0, Math.min(span[0], span[1]));
          const end = Math.min(100, Math.max(span[0], span[1]));
          box = vertical ? { top: `${start}%`, height: `${end - start}%`, left: 0, right: 0 } : { left: `${start}%`, width: `${end - start}%`, top: 0, bottom: 0 };
        }
        if (!box) return null;
        const color = r.color != null ? seriesColor(r.color, 0, 1, "accent", false) : "var(--vane-chart-ink)";
        return (
          <div key={i} className="vane-chart-range" style={{ ...box, background: tint(color, r.color != null ? 12 : 5) }}>
            {r.label && (
              <Text tag="span" xs secondary className="vane-chart-range-label">
                {r.label}
              </Text>
            )}
          </div>
        );
      })}
    </>
  );
}
