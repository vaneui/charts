// The parts the charts share: keys, legend, tooltip, the hidden data table, and the frame of the
// x/y charts (value labels, plot, category labels).
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from "react";
import { Card, Row, Text } from "@vaneui/ui";
import type { ChartSize } from "./core";
import { GEOMETRY } from "./core";

export type KeyKind = "line" | "dash" | "square";

/** A small mark that names a series: a line for lines, a square for bars, areas and parts. */
export function Key({ color, kind }: { color: string; kind: KeyKind }) {
  return <span className="vane-chart-key" data-kind={kind} style={{ "--vane-chart-key": color } as CSSProperties} aria-hidden="true" />;
}

export interface LegendItem {
  label: string;
  color: string;
  kind: KeyKind;
}

/** The series names under the plot. Hidden from screen readers, which read the data table. */
export function Legend({ items }: { items: LegendItem[] }) {
  return (
    <Row sm flexWrap className="vane-chart-legend" aria-hidden="true">
      {items.map((item) => (
        <Row xs key={item.label} className="vane-chart-legend-item">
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
  color: string;
  kind: KeyKind;
}

/**
 * One card with every series at the active point, at `x`/`y` percent of the plot. It opens
 * away from the nearer side edge; `middle` centres it on `y` instead of hanging below it.
 */
export function Tooltip({ x, y, title, rows, middle = false }: { x: number; y: number; title: string; rows: TooltipRow[]; middle?: boolean }) {
  const flip = x > 55;
  return (
    <Card
      xs
      shadow
      noGap
      className="vane-chart-tooltip"
      data-flip={flip ? "" : undefined}
      data-middle={middle ? "" : undefined}
      aria-hidden="true"
      style={{ left: `${x}%`, top: `${y}%` }}
    >
      <Text tag="span" xs secondary className="vane-chart-tooltip-title">
        {title}
      </Text>
      {rows.map((row) => (
        <Row key={row.label} sm justifyBetween>
          <Row xs>
            <Key color={row.color} kind={row.kind} />
            <Text tag="span" xs secondary>
              {row.label}
            </Text>
          </Row>
          <Text tag="span" xs fontSemibold>
            {row.value}
          </Text>
        </Row>
      ))}
    </Card>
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
  /** Category labels on the y axis (horizontal bars): each sits in the middle of its row */
  rowLabels?: boolean;
  svg: ReactNode;
  overlay?: ReactNode;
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
          <svg className="vane-chart-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            {props.svg}
          </svg>
          {props.overlay}
        </div>
        {props.showX && (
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
