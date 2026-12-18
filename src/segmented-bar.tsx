"use client";
import { forwardRef } from "react";
import type { CSSProperties, ComponentPropsWithoutRef, ReactElement, RefAttributes } from "react";
import { Col, Row, Text } from "@vaneui/ui";
import type { ChartBaseProps, ChartColor, ChartRenderTooltip, ChartShapeProps, ChartValue } from "./core";
import { APPEARANCES, SHAPES, SIZES, chartStrings, domProps, formatter, listNames, patternOf, pick, seriesColor } from "./core";
import { DataTable, Key, Tooltip } from "./frame";
import { useExplore } from "./explore";

export interface SegmentedBarPart {
  /** The part's name */
  label: string;
  /** The part's amount; its segment is as long as its share of the total */
  value: number;
  /** An appearance name, a palette slot from 1 to 8, or any CSS colour */
  color?: ChartColor;
}

export type SegmentedBarProps = ChartBaseProps &
  ChartShapeProps & {
    /** The parts of the total, in the order they sit along the bar from the left (on any page, like a stacked bar) */
    data: readonly SegmentedBarPart[];
    /** No list of parts under the bar; the values then show in a tooltip */
    noLegend?: boolean;
    /** The legend as one wrapping line of names and shares, without the values */
    inlineLegend?: boolean;
    /** No tooltip, highlight or keyboard exploring: a static picture */
    noTooltip?: boolean;
    /** Steps of the chart's appearance instead of palette colours, strongest first, each at 3:1 or more on the card */
    monochrome?: boolean;
    /** Called with the part under the pointer on a click or tap, or the active part on Enter (not with `noTooltip`, which makes the chart a static picture) */
    onValueClick?: (value: ChartValue<SegmentedBarPart>) => void;
    /** The content of the hover card (shown with `noLegend`), in place of the part's name and value */
    renderTooltip?: ChartRenderTooltip<SegmentedBarPart>;
    className?: string;
    style?: CSSProperties;
  } & Omit<ComponentPropsWithoutRef<"figure">, "children" | "color">;

export type SegmentedBarComponent = ((props: SegmentedBarProps & RefAttributes<HTMLElement>) => ReactElement | null) & { displayName?: string };

/**
 * One total split into parts along a single bar, each part as long as its share, with a list of
 * the parts under it: plans in recurring revenue, a budget by team, storage by file type.
 *
 * ```tsx
 * <SegmentedBar data={[{ label: "Starter", value: 18400 }, { label: "Pro", value: 52100 }]} />
 * ```
 */
export const SegmentedBar = forwardRef<HTMLElement, SegmentedBarProps>(function SegmentedBar(p, ref) {
  const size = pick(p, SIZES, "md");
  const base = pick(p, APPEARANCES, "accent");
  const shape = pick(p, SHAPES, "rounded");
  const format = formatter(p.format, p.locale);
  const strings = chartStrings(p.strings);
  // Only parts with an amount take a place on the bar; `source` keeps each one's position in `data`.
  const source = p.data.flatMap((d, i) => (Number.isFinite(d.value) && d.value > 0 ? [i] : []));
  const parts = source.map((i) => p.data[i]);
  const pickPart = (i: number) => p.onValueClick?.({ index: source[i], row: parts[i], label: parts[i].label });
  const total = parts.reduce((sum, d) => sum + d.value, 0);
  const share = (v: number) => `${total ? Math.round((v / total) * 100) : 0}%`;
  const colors = parts.map((d, i) => seriesColor(d.color, i, parts.length, base, !!p.monochrome));
  const label = p["aria-label"] ?? (parts.length ? `${listNames(parts.map((d) => d.label))}: share of the total` : strings.noData);
  const legend = !p.noLegend;

  // Where each part starts and ends along the bar, in percent.
  let start = 0;
  const spans = parts.map((d) => {
    const from = start;
    start += total ? (d.value / total) * 100 : 0;
    return { from, to: start };
  });

  // The part under the pointer, from its position along the bar.
  const locate = (x: number, _y: number, width: number) => {
    if (!width || !spans.length) return null;
    const at = (x / width) * 100;
    const i = spans.findIndex((s) => at < s.to);
    return i < 0 ? spans.length - 1 : i;
  };

  const explore = useExplore({
    count: parts.length,
    label,
    enabled: !p.noTooltip,
    describe: (i) => `${parts[i].label}: ${format(parts[i].value)}, ${share(parts[i].value)}`,
    hint: strings.hint,
    selectHint: strings.select,
    locate,
    onSelect: p.onValueClick ? (i) => pickPart(i) : undefined,
  });
  const a = explore.active;

  const tooltip =
    a != null && !legend ? (
      <Tooltip
        x={(spans[a].from + spans[a].to) / 2}
        y={50}
        middle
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

  const state = (i: number) => ({
    "data-active": a === i ? "" : undefined,
    "data-dim": a != null && a !== i ? "" : undefined,
  });
  const legendItem = (i: number) => ({
    ...state(i),
    onPointerEnter: p.noTooltip ? undefined : () => explore.point(i),
    onClick: p.onValueClick ? () => pickPart(i) : undefined,
    "data-selectable": p.onValueClick ? "" : undefined,
  });

  return (
    <figure
      {...domProps(p)}
      ref={ref}
      className={p.className ? `vane-chart vane-chart-split ${p.className}` : "vane-chart vane-chart-split"}
      data-size={size}
      data-shape={shape}
      data-animate={p.animate ? "" : undefined}
      style={p.style}
    >
      <Col sm>
        <div {...explore.plotProps} className="vane-chart-split-plot">
          <div className="vane-chart-split-track">
            {parts.map((d, i) => (
              <span
                key={`${d.label}-${i}`}
                className="vane-chart-split-part"
                data-pattern={patternOf(i)}
                {...state(i)}
                style={{ flexGrow: d.value, background: colors[i] }}
                aria-hidden="true"
              />
            ))}
          </div>
          {tooltip}
          <span {...explore.hintProps} />
        </div>
        {legend && p.inlineLegend && (
          <Row sm flexWrap tag="ul" className="vane-chart-split-keys" aria-hidden="true" onPointerLeave={() => explore.point(null)}>
            {parts.map((d, i) => (
              <Row key={`${d.label}-${i}`} xs tag="li" className="vane-chart-part" {...legendItem(i)}>
                <Key color={colors[i]} kind="square" pattern={i} />
                <Text tag="span" sm>
                  {d.label}
                </Text>
                <Text tag="span" sm tertiary>
                  {share(d.value)}
                </Text>
              </Row>
            ))}
          </Row>
        )}
        {legend && !p.inlineLegend && (
          <Col sm tag="ul" className="vane-chart-split-parts" aria-hidden="true" onPointerLeave={() => explore.point(null)}>
            {parts.map((d, i) => (
              <Row key={`${d.label}-${i}`} tag="li" justifyBetween className="vane-chart-part" {...legendItem(i)}>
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
      </Col>
      <DataTable caption={label} head={[strings.part, strings.value, strings.share]} rows={parts.map((d) => [d.label, format(d.value), share(d.value)])} />
      <span {...explore.liveProps} />
    </figure>
  );
}) as unknown as SegmentedBarComponent;

SegmentedBar.displayName = "SegmentedBar";
