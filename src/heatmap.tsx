"use client";
import { forwardRef } from "react";
import type { CSSProperties, ComponentPropsWithoutRef, ReactElement, RefAttributes } from "react";
import { Row, Text } from "@vaneui/ui";
import type { ChartBaseProps, ChartRangeProps, ChartRenderTooltip, ChartShapeProps, ChartValue } from "./core";
import { APPEARANCES, GEOMETRY, SHAPES, SIZES, appearanceColor, chartStrings, corner, domProps, formatter, humanize, pick, tint, toNumber, valueRange } from "./core";
import type { DataKey } from "./cartesian";
import { categoryLabels } from "./cartesian";
import { DataTable, Frame, Tooltip } from "./frame";
import { useExplore } from "./explore";

/** A heatmap column: a data key, or a key with its own label. */
export type HeatmapColumn<T = Record<string, unknown>> = DataKey<T> | { key: DataKey<T>; label?: string };

export type HeatmapProps<T extends object = Record<string, unknown>> = ChartBaseProps &
  ChartRangeProps &
  ChartShapeProps & {
    /** One row of cells per row of data, top to bottom */
    data: readonly T[];
    /** The key of each row's label, down the side */
    y: DataKey<T>;
    /** The keys of the columns, left to right; by default every key with a number in the first row, except `y` */
    columns?: readonly HeatmapColumn<T>[];
    /** Plot height in px; by default each row is as tall as the size gives (12 to 40px) */
    height?: number;
    /** No column labels under the cells */
    noXAxis?: boolean;
    /** No row labels beside the cells */
    noYAxis?: boolean;
    /** No colour scale under the cells */
    noLegend?: boolean;
    /** No tooltip or keyboard exploring: a static picture */
    noTooltip?: boolean;
    /** The content of the hover card, in place of the cell's row, column and value */
    renderTooltip?: ChartRenderTooltip<T>;
    /** Called with the cell under the pointer on a click or tap, or the active cell on Enter; `series` is the column key */
    onValueClick?: (value: ChartValue<T>) => void;
    className?: string;
    style?: CSSProperties;
  } & Omit<ComponentPropsWithoutRef<"figure">, "children" | "color">;

export type HeatmapComponent = (<T extends object>(props: HeatmapProps<T> & RefAttributes<HTMLElement>) => ReactElement | null) & {
  displayName?: string;
};

type Row = Record<string, unknown>;

/** The lightest cell's tint of the colour, in percent; the darkest is the colour itself. */
const LIGHTEST = 10;

/**
 * A grid of cells whose shade shows a value: activity by weekday and hour, usage by team and
 * month. One hue, light for low values and dark for high ones.
 *
 * ```tsx
 * <Heatmap data={week} y="day" />
 * <Heatmap data={teams} y="team" columns={["jan", "feb", "mar"]} info />
 * ```
 */
export const Heatmap = forwardRef<HTMLElement, HeatmapProps>(function Heatmap(p, ref) {
  const size = pick(p, SIZES, "md");
  const base = pick(p, APPEARANCES, "accent");
  const shape = pick(p, SHAPES, "rounded");
  const g = GEOMETRY[size];
  const format = formatter(p.format, p.locale);
  const strings = chartStrings(p.strings);
  const color = appearanceColor(base);
  const rows = p.data as readonly Row[];
  const first = rows[0] ?? {};
  const columns = (p.columns ?? Object.keys(first).filter((key) => key !== p.y && typeof first[key] === "number")).map((c) =>
    typeof c === "string" ? { key: c, label: humanize(c) } : { key: c.key, label: c.label ?? humanize(c.key) },
  );
  const R = rows.length;
  const C = columns.length;
  const values = rows.map((row) => columns.map((c) => toNumber(row[c.key])));
  const known = values.flat().filter((v): v is number => v != null);
  const [lo, hi] = valueRange(known.length ? Math.min(...known) : 0, known.length ? Math.max(...known) : 1, p);
  const shade = (v: number) => (hi > lo ? LIGHTEST + ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (100 - LIGHTEST) : 100);
  const fill = (v: number | null) => (v == null ? "var(--vane-chart-empty)" : tint(color, Math.round(shade(v))));
  const rowLabel = (r: number) => String(rows[r]?.[p.y] ?? "");
  const label =
    p["aria-label"] ?? (R && C ? `Values by ${humanize(p.y).toLowerCase()}, from ${columns[0].label} to ${columns[C - 1].label}` : strings.noData);
  const radius = corner(shape, Math.max(1, g.radius - 1));
  const cellHeight = Math.round(g.height / 8);
  const height = p.height ?? Math.max(1, R) * cellHeight;
  const colPos = (c: number) => ((c + 0.5) * 100) / Math.max(1, C);
  const rowPos = (r: number) => ((r + 0.5) * 100) / Math.max(1, R);
  const text = (v: number | null) => (v == null ? strings.noData : format(v));

  const explore = useExplore({
    count: R * C,
    columns: C,
    label,
    enabled: !p.noTooltip && R * C > 0,
    describe: (i) => `${rowLabel(Math.floor(i / C))}, ${columns[i % C].label}: ${text(values[Math.floor(i / C)][i % C])}`,
    locate: (x, y, width, h) => {
      const c = Math.floor((x / width) * C);
      const r = Math.floor((y / h) * R);
      return c >= 0 && c < C && r >= 0 && r < R ? r * C + c : null;
    },
    hint: strings.hint,
    selectHint: strings.select,
    onSelect: p.onValueClick
      ? (i) => {
          const r = Math.floor(i / C);
          p.onValueClick?.({ index: r, row: p.data[r], label: rowLabel(r), series: columns[i % C].key });
        }
      : undefined,
  });
  const a = explore.active;
  const ar = a == null ? -1 : Math.floor(a / C);
  const ac = a == null ? -1 : a % C;

  const overlay = (
    <>
      {values.map((cells, r) =>
        cells.map((v, c) => (
          <span
            key={`${r}-${c}`}
            className="vane-chart-cell"
            data-active={r === ar && c === ac ? "" : undefined}
            data-empty={v == null ? "" : undefined}
            style={{
              left: `calc(${(c * 100) / C}% + 1px)`,
              width: `calc(${100 / C}% - 2px)`,
              top: `calc(${(r * 100) / R}% + 1px)`,
              height: `calc(${100 / R}% - 2px)`,
              borderRadius: radius,
              background: fill(v),
            }}
          />
        )),
      )}
      {a != null && (
        <Tooltip
          x={colPos(ac)}
          y={rowPos(ar)}
          middle
          gap={`${Math.round(height / Math.max(1, R) / 2) + 4}px`}
          title={rowLabel(ar)}
          rows={[{ label: columns[ac].label, value: text(values[ar][ac]), color: fill(values[ar][ac]), kind: "square" }]}
          content={
            p.renderTooltip
              ? p.renderTooltip({
                  index: ar,
                  row: p.data[ar],
                  label: rowLabel(ar),
                  items:
                    values[ar][ac] == null
                      ? []
                      : [{ key: columns[ac].key, label: columns[ac].label, value: values[ar][ac] as number, text: format(values[ar][ac] as number), color: fill(values[ar][ac]) }],
                })
              : undefined
          }
        />
      )}
      <span {...explore.hintProps} />
    </>
  );

  const xLabels = categoryLabels(C, (c) => columns[c].label, colPos, g.text);

  // The colour scale: the lightest and darkest shade with the values they stand for.
  const legend =
    !p.noLegend && known.length ? (
      <Row xs className="vane-chart-legend vane-chart-scale" aria-hidden="true">
        <Text tag="span" xs secondary>
          {format(lo)}
        </Text>
        <span className="vane-chart-scale-bar" style={{ background: `linear-gradient(to right, ${tint(color, LIGHTEST)}, ${color})` }} />
        <Text tag="span" xs secondary>
          {format(hi)}
        </Text>
      </Row>
    ) : undefined;

  return (
    <Frame
      figureRef={ref}
      rootProps={domProps(p)}
      className={p.className ? `vane-chart-heatmap ${p.className}` : "vane-chart-heatmap"}
      style={p.style}
      size={size}
      animate={p.animate}
      height={height}
      rowLabels
      yLabels={Array.from({ length: R }, (_, r) => ({ text: rowLabel(r), pos: rowPos(r) }))}
      xLabels={xLabels.labels}
      xPlans={xLabels.plans}
      showY={!p.noYAxis}
      showX={!p.noXAxis}
      svg={null}
      overlay={overlay}
      plotProps={explore.plotProps}
      legend={legend}
      after={
        <>
          <DataTable caption={label} head={[humanize(p.y), ...columns.map((c) => c.label)]} rows={values.map((cells, r) => [rowLabel(r), ...cells.map(text)])} />
          <span {...explore.liveProps} />
        </>
      }
    />
  );
}) as unknown as HeatmapComponent;

Heatmap.displayName = "Heatmap";
