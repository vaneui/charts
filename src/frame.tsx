// The parts the charts share: keys, legend, tooltip, the hidden data table, and the frame of the
// x/y charts (value labels, plot, category labels).
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from "react";
import { Card, Row, Text } from "@vaneui/ui";
import type { ChartColor, ChartSize, XValue } from "./core";
import { GEOMETRY, seriesColor, tint } from "./core";

export type KeyKind = "line" | "dash" | "square";

/** A small mark that names a series: a line for lines, a square for bars, areas and parts. */
export function Key({ color, kind }: { color: string; kind: KeyKind }) {
  return <span className="vane-chart-key" data-kind={kind} style={{ "--vane-chart-key": color } as CSSProperties} aria-hidden="true" />;
}

export interface LegendItem {
  /** The series key, passed to `onToggle` */
  key?: string;
  label: string;
  color: string;
  kind: KeyKind;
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
            <Key color={item.color} kind={item.kind} />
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
          <Key color={item.color} kind={item.kind} />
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
                  {row.color && <Key color={row.color} kind={row.kind} />}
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
  /** Hidden on a narrow chart: 2 below 520px, 4 below 240px */
  thin?: 2 | 4;
}

export interface FrameProps {
  size: ChartSize;
  height: number;
  yLabels: AxisLabel[];
  xLabels: AxisLabel[];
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

/** The frame of the x/y charts: value labels, the plot, category labels, the legend and the table. */
export function Frame(props: FrameProps) {
  const g = GEOMETRY[props.size];
  const text = { xs: g.text === "xs", sm: g.text === "sm" };
  const longest = props.yLabels.reduce((a, l) => (l.text.length > a.length ? l.text : a), "");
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
              {longest}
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
          <div className="vane-chart-x" aria-hidden="true">
            {props.xLabels.map((label, i) => (
              <Text
                key={i}
                tag="span"
                tertiary
                {...text}
                className="vane-chart-xlabel"
                data-edge={label.pos <= 0 ? "start" : label.pos >= 100 ? "end" : undefined}
                data-thin={label.thin}
                style={{ left: `${label.pos}%` }}
              >
                {label.text}
              </Text>
            ))}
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
        const color = r.color != null ? seriesColor(r.color, 0, 1, "accent", false) : "var(--color-text-primary)";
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
