"use client";
import { forwardRef } from "react";
import type { CSSProperties, ComponentPropsWithoutRef, ReactElement, RefAttributes } from "react";
import { Text } from "@vaneui/ui";
import type { ChartBaseProps, ChartRenderTooltip, ChartShapeProps, ChartValue } from "./core";
import { APPEARANCES, GEOMETRY, SHAPES, SIZES, appearanceColor, chartStrings, domProps, formatter, listNames, pick, tint } from "./core";
import type { TooltipRow } from "./frame";
import { DataTable, Frame, GridLines, Tooltip, describeRows } from "./frame";
import { useExplore } from "./explore";

export interface FunnelChartStep {
  /** The step's name: "Visited", "Signed up", "Paid" */
  label: string;
  /** How many reached the step */
  value: number;
}

export type FunnelChartProps = ChartBaseProps &
  ChartShapeProps & {
    /** The steps, in order; each usually smaller than the one before it */
    data: readonly FunnelChartStep[];
    /** Plot height in px; by default it follows the size */
    height?: number;
    /** No step names under the plot */
    noXAxis?: boolean;
    /** No tooltip or keyboard exploring: a static picture */
    noTooltip?: boolean;
    /** The content of the hover card, in place of the step's value, share and conversion */
    renderTooltip?: ChartRenderTooltip<FunnelChartStep>;
    /** Called with the step under the pointer on a click or tap, or the active step on Enter */
    onValueClick?: (value: ChartValue<FunnelChartStep>) => void;
    className?: string;
    style?: CSSProperties;
  } & Omit<ComponentPropsWithoutRef<"figure">, "children" | "color">;

export type FunnelChartComponent = ((props: FunnelChartProps & RefAttributes<HTMLElement>) => ReactElement | null) & { displayName?: string };

/** The tallest bar reaches this share of the plot, leaving room for its percentage above it. */
const TOP = 0.82;

/**
 * Steps that people drop out of, as columns: each step's share of the first sits above its bar,
 * and a lighter bar behind it shows how many the step before had.
 *
 * ```tsx
 * <FunnelChart data={[{ label: "Visited", value: 12400 }, { label: "Signed up", value: 3100 }, { label: "Paid", value: 420 }]} />
 * ```
 */
export const FunnelChart = forwardRef<HTMLElement, FunnelChartProps>(function FunnelChart(p, ref) {
  const size = pick(p, SIZES, "md");
  const base = pick(p, APPEARANCES, "accent");
  const shape = pick(p, SHAPES, "rounded");
  const g = GEOMETRY[size];
  const format = formatter(p.format, p.locale);
  const percent = formatter({ style: "percent", maximumFractionDigits: 1 }, p.locale);
  const strings = chartStrings(p.strings);
  const color = appearanceColor(base);
  const steps = p.data;
  const values = steps.map((d) => (Number.isFinite(d.value) && d.value > 0 ? d.value : 0));
  const n = steps.length;
  const max = Math.max(0, ...values);
  const first = values[0] ?? 0;
  const pos = (v: number) => (max > 0 ? 100 - (v / max) * TOP * 100 : 100);
  const slot = n ? 100 / n : 100;
  const center = (i: number) => (i + 0.5) * slot;
  const width = `calc(${slot}% * 0.72)`;
  const radius = shape === "pill" ? 999 : shape === "sharp" ? 0 : g.radius;
  const share = (i: number) => (first > 0 ? values[i] / first : 0);
  const conversion = (i: number) => (i > 0 && values[i - 1] > 0 ? values[i] / values[i - 1] : null);
  const label = p["aria-label"] ?? (n ? `${listNames(steps.map((d) => d.label))}: steps of a funnel` : strings.noData);

  const rowsAt = (i: number): TooltipRow[] => {
    const rows: TooltipRow[] = [{ label: strings.value, value: format(values[i]), color, kind: "square" }];
    if (i > 0) rows.push({ label: strings.share, value: percent(share(i)), color: "", kind: "square" });
    const c = conversion(i);
    if (c != null) rows.push({ label: strings.conversion, value: percent(c), color: "", kind: "square" });
    return rows;
  };

  const explore = useExplore({
    count: n,
    positions: Array.from({ length: n }, (_, i) => center(i)),
    label,
    enabled: !p.noTooltip && n > 0,
    describe: (i) => describeRows(steps[i].label, rowsAt(i)),
    hint: strings.hint,
    selectHint: strings.select,
    onSelect: p.onValueClick ? (i) => p.onValueClick?.({ index: i, row: steps[i], label: steps[i].label }) : undefined,
  });
  const a = explore.active;

  const bar = (i: number, v: number, ghost: boolean) => (
    <span
      key={`${ghost ? "ghost" : "bar"}-${i}`}
      className={ghost ? "vane-chart-bar vane-chart-funnel-ghost" : "vane-chart-bar"}
      data-grow={p.animate && !ghost ? "up" : undefined}
      style={{
        left: `calc(${center(i)}% - ${width} / 2)`,
        width,
        top: `${pos(v)}%`,
        height: `${100 - pos(v)}%`,
        borderRadius: `${radius}px ${radius}px 0 0`,
        background: ghost ? tint(color, 14) : color,
      }}
    />
  );

  const overlay = (
    <>
      {a != null && <span className="vane-chart-band" style={{ left: `${a * slot}%`, width: `${slot}%` }} />}
      {values.map((v, i) => (i > 0 && values[i - 1] > v ? bar(i, values[i - 1], true) : null))}
      {values.map((v, i) => (v > 0 ? bar(i, v, false) : null))}
      {values.map((v, i) => (
        <Text key={`pct-${i}`} tag="span" xs fontMedium className="vane-chart-funnel-share" style={{ left: `${center(i)}%`, top: `${pos(v)}%` }}>
          {percent(share(i))}
        </Text>
      ))}
      {a != null && (
        <Tooltip
          x={center(a)}
          y={0}
          title={steps[a].label}
          rows={rowsAt(a)}
          content={
            p.renderTooltip
              ? p.renderTooltip({
                  index: a,
                  row: steps[a],
                  label: steps[a].label,
                  items: [{ key: steps[a].label, label: steps[a].label, value: values[a], text: format(values[a]), color }],
                })
              : undefined
          }
        />
      )}
      <span {...explore.hintProps} />
    </>
  );

  return (
    <Frame
      figureRef={ref}
      rootProps={domProps(p)}
      className={p.className ? `vane-chart-funnel ${p.className}` : "vane-chart-funnel"}
      style={p.style}
      size={size}
      animate={p.animate}
      height={p.height ?? g.height}
      yLabels={[]}
      xLabels={[]}
      xAxis={
        <div className="vane-chart-x vane-chart-funnel-steps" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${Math.max(1, n)}, minmax(0, 1fr))` }}>
          {steps.map((d, i) => (
            <Text key={i} tag="span" tertiary xs={g.text === "xs"} sm={g.text === "sm"} textCenter wFull>
              {d.label}
            </Text>
          ))}
        </div>
      }
      showY={false}
      showX={!p.noXAxis}
      grid={<GridLines ticks={[0]} pos={() => 100} />}
      svg={null}
      overlay={overlay}
      plotProps={explore.plotProps}
      after={
        <>
          <DataTable
            caption={label}
            head={[strings.step, strings.value, strings.share, strings.conversion]}
            rows={steps.map((d, i) => {
              const c = conversion(i);
              return [d.label, format(values[i]), percent(share(i)), c == null ? "" : percent(c)];
            })}
          />
          <span {...explore.liveProps} />
        </>
      }
    />
  );
}) as unknown as FunnelChartComponent;

FunnelChart.displayName = "FunnelChart";
