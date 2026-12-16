"use client";
import { forwardRef, useId } from "react";
import type { CSSProperties, ComponentPropsWithoutRef, ReactElement, ReactNode, RefAttributes } from "react";
import { Col, Row, Text } from "@vaneui/ui";
import type { ChartBaseProps, ChartColor, ChartRenderTooltip, ChartValue } from "./core";
import { APPEARANCES, GEOMETRY, SIZES, chartStrings, cssId, domProps, formatter, listNames, patternOf, pick, seriesColor } from "./core";
import { DataTable, Hatches, Key, Tooltip } from "./frame";
import { useExplore } from "./explore";

export interface DonutChartPart {
  /** The part's name */
  label: string;
  /** The part's amount; the ring shows its share of the total */
  value: number;
  /** An appearance name, a palette slot from 1 to 8, or any CSS colour */
  color?: ChartColor;
}

export type DonutChartProps = ChartBaseProps & {
  /** The parts of the total, in the order they go round the ring from the top */
  data: readonly DonutChartPart[];
  /** Content in the middle of the ring: the total, a label */
  children?: ReactNode;
  /** No list of parts beside the ring; the values then show in a tooltip */
  noLegend?: boolean;
  /** No tooltip, highlight or keyboard exploring: a static picture */
  noTooltip?: boolean;
  /** Steps of the chart's appearance instead of palette colours, strongest first, each at 3:1 or more on the card */
  monochrome?: boolean;
  /** Called with the part under the pointer on a click or tap, or the active part on Enter (not with `noTooltip`, which makes the chart a static picture) */
  onValueClick?: (value: ChartValue<DonutChartPart>) => void;
  /** The content of the hover card (shown with `noLegend`), in place of the part's name and value */
  renderTooltip?: ChartRenderTooltip<DonutChartPart>;
  className?: string;
  style?: CSSProperties;
} & Omit<ComponentPropsWithoutRef<"figure">, "children" | "color">;

export type DonutChartComponent = ((props: DonutChartProps & RefAttributes<HTMLElement>) => ReactElement | null) & { displayName?: string };

/** The space between two parts of the ring, in px along its middle. */
const GAP = 2.5;

/**
 * A total split into a few parts, with a list of the parts beside the ring. Children go in the
 * middle of the ring.
 *
 * ```tsx
 * <DonutChart data={regions}>
 *   <Text lg fontSemibold>$128k</Text>
 * </DonutChart>
 * ```
 */
export const DonutChart = forwardRef<HTMLElement, DonutChartProps>(function DonutChart(p, ref) {
  const size = pick(p, SIZES, "md");
  const base = pick(p, APPEARANCES, "accent");
  const g = GEOMETRY[size];
  const format = formatter(p.format, p.locale);
  const strings = chartStrings(p.strings);
  // Only parts with an amount take a place on the ring; `source` keeps each one's position in `data`.
  const source = p.data.flatMap((d, i) => (Number.isFinite(d.value) && d.value > 0 ? [i] : []));
  const parts = source.map((i) => p.data[i]);
  const pickPart = (i: number) => p.onValueClick?.({ index: source[i], row: parts[i], label: parts[i].label });
  const total = parts.reduce((sum, d) => sum + d.value, 0);
  const share = (v: number) => `${total ? Math.round((v / total) * 100) : 0}%`;
  const D = g.ring;
  const T = Math.round(D * 0.13);
  const R = (D - T) / 2;
  const C = 2 * Math.PI * R;
  const gap = parts.length > 1 ? GAP : 0;
  const colors = parts.map((d, i) => seriesColor(d.color, i, parts.length, base, !!p.monochrome));
  const label = p["aria-label"] ?? (parts.length ? `${listNames(parts.map((d) => d.label))}: share of the total` : strings.noData);
  const legend = !p.noLegend;
  const id = cssId(useId());
  // In forced colours a segment draws with its hatch, which a stroke takes from an SVG pattern.
  const hatch = (i: number) => (patternOf(i) ? `url(#${id}-p${patternOf(i)})` : undefined);

  let start = 0;
  const segments = parts.map((d) => {
    const length = (d.value / total) * C;
    const offset = start;
    start += length;
    return { length, offset, mid: (offset + length / 2) / C };
  });

  // The part under the pointer, from its angle and its distance to the centre. Browsers disagree
  // on whether the gaps of a dashed stroke take the pointer, so the ring is not hit-tested.
  // A little past the ring still counts, and a gap between two parts belongs to the part before it.
  const locate = (x: number, y: number, width: number) => {
    const scale = width / D;
    const dx = x / scale - D / 2;
    const dy = y / scale - D / 2;
    const r = Math.hypot(dx, dy);
    if (r < R - T / 2 - 2 || r > R + T / 2 + 4) return null;
    const along = ((Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1) * C;
    const i = segments.findIndex((s) => along < s.offset + s.length);
    return i < 0 ? segments.length - 1 : i;
  };

  const explore = useExplore({
    count: parts.length,
    label,
    wrap: true,
    enabled: !p.noTooltip,
    describe: (i) => `${parts[i].label}: ${format(parts[i].value)}, ${share(parts[i].value)}`,
    hint: strings.hint,
    selectHint: strings.select,
    locate,
    // The pointer over the hole shows no part, so a click there picks nothing.
    onSelect: p.onValueClick ? (i) => pickPart(i) : undefined,
  });
  const a = explore.active;

  // The tooltip opens beside the ring, at the height of the middle of the active part's arc.
  const at = a == null ? null : segments[a].mid * 2 * Math.PI;
  const tooltip =
    a != null && at != null && !legend ? (
      <Tooltip
        x={`${D}px`}
        y={50 - (R / D) * 100 * Math.cos(at)}
        middle
        gap={`${T / 2 + 4}px`}
        title={parts[a].label}
        rows={[{ label: share(parts[a].value), value: format(parts[a].value), color: colors[a], kind: "square", pattern: a }]}
        content={
          p.renderTooltip
            ? p.renderTooltip({
                index: source[a],
                row: parts[a],
                label: parts[a].label,
                items: [{ key: parts[a].label, label: parts[a].label, value: parts[a].value, text: format(parts[a].value), color: colors[a] }],
              })
            : undefined
        }
      />
    ) : null;

  return (
    <figure
      {...domProps(p)}
      ref={ref}
      className={p.className ? `vane-chart vane-chart-donut ${p.className}` : "vane-chart vane-chart-donut"}
      data-size={size}
      data-animate={p.animate ? "" : undefined}
      style={p.style}
    >
      <Row lg flexWrap className="vane-chart-donut-body">
        <div {...explore.plotProps} className="vane-chart-ring" style={{ width: D, height: D }}>
          <svg width={D} height={D} viewBox={`0 0 ${D} ${D}`} aria-hidden="true" focusable="false">
            {parts.length === 0 && <circle className="vane-chart-ring-track" cx={D / 2} cy={D / 2} r={R} fill="none" strokeWidth={T} />}
            {parts.length > 1 && <Hatches id={id} turn={90} />}
            <g transform={`rotate(-90 ${D / 2} ${D / 2})`}>
              {parts.map((d, i) => (
                <circle
                  key={`${d.label}-${i}`}
                  className="vane-chart-segment"
                  data-pattern={patternOf(i)}
                  data-active={a === i ? "" : undefined}
                  data-dim={a != null && a !== i ? "" : undefined}
                  cx={D / 2}
                  cy={D / 2}
                  r={R}
                  fill="none"
                  style={{ stroke: colors[i], "--vane-chart-hatch": hatch(i) } as CSSProperties}
                  strokeWidth={a === i ? T + 4 : T}
                  strokeDasharray={`${Math.max(0.001, segments[i].length - gap)} ${C}`}
                  strokeDashoffset={-segments[i].offset}
                />
              ))}
            </g>
          </svg>
          {p.children != null && (
            <Col noGap itemsCenter className="vane-chart-ring-center">
              {p.children}
            </Col>
          )}
          {tooltip}
          <span {...explore.hintProps} />
        </div>
        {legend && (
          <Col sm tag="ul" className="vane-chart-parts" aria-hidden="true" onPointerLeave={() => explore.point(null)}>
            {parts.map((d, i) => (
              <Row
                key={`${d.label}-${i}`}
                tag="li"
                justifyBetween
                className="vane-chart-part"
                data-active={a === i ? "" : undefined}
                data-dim={a != null && a !== i ? "" : undefined}
                onPointerEnter={p.noTooltip ? undefined : () => explore.point(i)}
                onClick={p.onValueClick ? () => pickPart(i) : undefined}
                data-selectable={p.onValueClick ? "" : undefined}
              >
                <Row xs minW0>
                  <Key color={colors[i]} kind="square" pattern={i} />
                  <Text tag="span" sm truncate>
                    {d.label}
                  </Text>
                </Row>
                <Row sm>
                  <Text tag="span" sm fontMedium>
                    {format(d.value)}
                  </Text>
                  <Text tag="span" xs tertiary className="vane-chart-share">
                    {share(d.value)}
                  </Text>
                </Row>
              </Row>
            ))}
          </Col>
        )}
      </Row>
      <DataTable caption={label} head={[strings.part, strings.value, strings.share]} rows={parts.map((d) => [d.label, format(d.value), share(d.value)])} />
      <span {...explore.liveProps} />
    </figure>
  );
}) as unknown as DonutChartComponent;

DonutChart.displayName = "DonutChart";
