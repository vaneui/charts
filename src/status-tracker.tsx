"use client";
import { forwardRef } from "react";
import type { CSSProperties, ComponentPropsWithoutRef, ReactElement, RefAttributes } from "react";
import { Row, Text } from "@vaneui/ui";
import type { ChartAppearanceProps, ChartBaseProps, ChartRenderTooltip, ChartShapeProps, ChartValue } from "./core";
import { GEOMETRY, SHAPES, SIZES, chartStrings, domProps, pick, tint } from "./core";
import { DataTable, Tooltip } from "./frame";
import { useExplore } from "./explore";

/** A block's state: working, degraded, down, or no data. */
export type StatusTrackerStatus = "success" | "warning" | "danger" | "neutral";

export interface StatusTrackerItem {
  /** The period the block stands for: "Dec 1", "Week 48" */
  label: string;
  /** Its state */
  status: StatusTrackerStatus;
  /** What happened, in place of the status name in the tooltip and the table: "Outage, 14 minutes" */
  note?: string;
}

export type StatusTrackerProps = Omit<ChartBaseProps, "format" | "locale" | keyof ChartAppearanceProps> &
  ChartShapeProps & {
    /** One block per period, oldest first */
    data: readonly StatusTrackerItem[];
    /** Block height in px; by default it follows the size (20 to 52px) */
    height?: number;
    /** No labels of the first and last period under the blocks */
    noXAxis?: boolean;
    /** No tooltip or keyboard exploring: a static picture */
    noTooltip?: boolean;
    /** The content of the hover card, in place of the period and its state */
    renderTooltip?: ChartRenderTooltip<StatusTrackerItem>;
    /** Called with the block under the pointer on a click or tap, or the active block on Enter */
    onValueClick?: (value: ChartValue<StatusTrackerItem>) => void;
    className?: string;
    style?: CSSProperties;
  } & Omit<ComponentPropsWithoutRef<"figure">, "children" | "color">;

export type StatusTrackerComponent = ((props: StatusTrackerProps & RefAttributes<HTMLElement>) => ReactElement | null) & { displayName?: string };

const STATUSES: readonly StatusTrackerStatus[] = ["success", "warning", "danger", "neutral"];

/** A status block's colour: the status tokens, a light gray for no data. */
export const statusColor = (status: StatusTrackerStatus) => (status === "neutral" ? tint("var(--color-text-tertiary)", 30) : `var(--chart-${status})`);

/**
 * A row of blocks, one per period, coloured by state: uptime over 90 days, the result of each
 * build. The name counts the blocks of each state.
 *
 * ```tsx
 * <StatusTracker data={days} aria-label="API uptime, last 90 days" />
 * ```
 */
export const StatusTracker = forwardRef<HTMLElement, StatusTrackerProps>(function StatusTracker(p, ref) {
  const size = pick(p, SIZES, "md");
  const shape = pick(p, SHAPES, "rounded");
  const g = GEOMETRY[size];
  const strings = chartStrings(p.strings);
  const items = p.data;
  const n = items.length;
  const statusOf = (d: StatusTrackerItem): StatusTrackerStatus => (STATUSES.includes(d.status) ? d.status : "neutral");
  const stateText = (d: StatusTrackerItem) => d.note ?? strings[statusOf(d)];
  const counts = STATUSES.map((s) => [s, items.filter((d) => statusOf(d) === s).length] as const).filter(([, count]) => count > 0);
  const label = p["aria-label"] ?? (n ? counts.map(([s, count]) => `${count} ${strings[s]}`).join(", ") : strings.noData);
  const radius = shape === "pill" ? 999 : shape === "sharp" ? 0 : Math.max(1, g.radius - 1);
  const center = (i: number) => ((i + 0.5) * 100) / Math.max(1, n);

  const explore = useExplore({
    count: n,
    positions: Array.from({ length: n }, (_, i) => center(i)),
    label,
    enabled: !p.noTooltip && n > 0,
    describe: (i) => `${items[i].label}: ${stateText(items[i])}`,
    hint: strings.hint,
    selectHint: strings.select,
    onSelect: p.onValueClick ? (i) => p.onValueClick?.({ index: i, row: items[i], label: items[i].label }) : undefined,
  });
  const a = explore.active;

  return (
    <figure
      {...domProps(p)}
      ref={ref}
      className={p.className ? `vane-chart vane-chart-tracker ${p.className}` : "vane-chart vane-chart-tracker"}
      data-size={size}
      data-animate={p.animate ? "" : undefined}
      style={p.style}
    >
      <div {...explore.plotProps} className="vane-chart-plot vane-chart-tracker-blocks" style={{ height: p.height ?? g.spark, columnGap: n > 45 ? 1 : 2 }}>
        {items.map((d, i) => (
          <span
            key={i}
            className="vane-chart-block"
            data-status={statusOf(d)}
            data-active={a === i ? "" : undefined}
            style={{ borderRadius: radius, background: statusColor(statusOf(d)) }}
          />
        ))}
        {a != null && (
          <Tooltip
            x={center(a)}
            y={100}
            title={items[a].label}
            rows={[{ label: stateText(items[a]), value: "", color: statusColor(statusOf(items[a])), kind: "square" }]}
            content={p.renderTooltip ? p.renderTooltip({ index: a, row: items[a], label: items[a].label, items: [] }) : undefined}
          />
        )}
        <span {...explore.hintProps} />
      </div>
      {!p.noXAxis && n > 0 && (
        <Row justifyBetween className="vane-chart-tracker-labels" aria-hidden="true">
          <Text tag="span" xs tertiary>
            {items[0].label}
          </Text>
          {n > 1 && (
            <Text tag="span" xs tertiary>
              {items[n - 1].label}
            </Text>
          )}
        </Row>
      )}
      <DataTable caption={label} head={[strings.period, strings.status]} rows={items.map((d) => [d.label, stateText(d)])} />
      <span {...explore.liveProps} />
    </figure>
  );
}) as unknown as StatusTrackerComponent;

StatusTracker.displayName = "StatusTracker";
