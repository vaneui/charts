import { forwardRef } from "react";
import type { CSSProperties, ComponentPropsWithoutRef, ReactElement, ReactNode, RefAttributes } from "react";
import { Col, Row, Text } from "@vaneui/ui";
import type { ChartBaseProps, ChartShapeProps } from "./core";
import { APPEARANCES, GEOMETRY, SHAPES, SIZES, appearanceColor, chartStrings, domProps, formatter, pick } from "./core";

export type GaugeProps = Omit<ChartBaseProps, "aria-label"> &
  ChartShapeProps & {
    /** The value the arc fills up to */
    value: number;
    /** The value at the start of the arc; default 0 */
    min?: number;
    /** The value at the end of the arc; default 100 */
    max?: number;
    /** What the gauge measures, read by screen readers with the value: "Storage used" */
    "aria-label"?: string;
    /** Content under the middle of the arc, in place of the value */
    children?: ReactNode;
    /** No min and max labels under the ends of the arc */
    noLabels?: boolean;
    className?: string;
    style?: CSSProperties;
  } & Omit<ComponentPropsWithoutRef<"div">, "children" | "color">;

export type GaugeComponent = ((props: GaugeProps & RefAttributes<HTMLDivElement>) => ReactElement | null) & { displayName?: string };

/**
 * One value against its range, as a half ring that fills from the left: a score, a quota, a
 * goal. Screen readers read it as a meter.
 *
 * ```tsx
 * <Gauge value={72} aria-label="Storage used" format={{ style: "unit", unit: "percent" }} />
 * <Gauge value={4.2} max={5} aria-label="Rating" success />
 * ```
 */
export const Gauge = forwardRef<HTMLDivElement, GaugeProps>(function Gauge(p, ref) {
  const size = pick(p, SIZES, "md");
  const base = pick(p, APPEARANCES, "accent");
  const shape = pick(p, SHAPES, "rounded");
  const g = GEOMETRY[size];
  const format = formatter(p.format, p.locale);
  const strings = chartStrings(p.strings);
  const min = Number.isFinite(p.min) ? (p.min as number) : 0;
  const max = Number.isFinite(p.max) && (p.max as number) > min ? (p.max as number) : min + 100;
  const value = Number.isFinite(p.value) ? p.value : min;
  const fraction = (Math.min(max, Math.max(min, value)) - min) / (max - min);
  const pct = Math.round(fraction * 1000) / 10;
  const W = Math.round(g.ring * 1.25);
  const T = Math.round(W * 0.1);
  const R = (W - T) / 2;
  const H = W / 2 + T / 2;
  const arc = `M${T / 2} ${W / 2} A${R} ${R} 0 0 1 ${W - T / 2} ${W / 2}`;
  const cap = shape === "sharp" ? "butt" : "round";
  return (
    <div
      {...domProps(p)}
      ref={ref}
      role="meter"
      aria-label={p["aria-label"] ?? strings.value}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={format(value)}
      className={p.className ? `vane-chart-gauge ${p.className}` : "vane-chart-gauge"}
      data-size={size}
      data-animate={p.animate ? "" : undefined}
      style={{ width: W, ...p.style }}
    >
      <div className="vane-chart-gauge-arc" style={{ height: H }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
          <path className="vane-chart-gauge-track" d={arc} fill="none" strokeWidth={T} strokeLinecap={cap} />
          {pct > 0 && (
            <path
              className="vane-chart-gauge-value"
              d={arc}
              fill="none"
              pathLength={100}
              strokeWidth={T}
              strokeLinecap={cap}
              strokeDasharray={`${pct} 100`}
              style={{ stroke: appearanceColor(base), "--vane-chart-gauge": pct } as CSSProperties}
            />
          )}
        </svg>
        <Col noGap itemsCenter className="vane-chart-gauge-center">
          {p.children ?? (
            <Text tag="span" lg={size !== "xs" && size !== "sm"} fontSemibold>
              {format(value)}
            </Text>
          )}
        </Col>
      </div>
      {!p.noLabels && (
        <Row justifyBetween className="vane-chart-gauge-labels" aria-hidden="true">
          <Text tag="span" xs tertiary>
            {format(min)}
          </Text>
          <Text tag="span" xs tertiary>
            {format(max)}
          </Text>
        </Row>
      )}
    </div>
  );
}) as unknown as GaugeComponent;

Gauge.displayName = "Gauge";
