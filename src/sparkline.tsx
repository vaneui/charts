"use client";
import { forwardRef, useId } from "react";
import type { CSSProperties, ComponentPropsWithoutRef, ReactElement, RefAttributes } from "react";
import type { ChartBaseProps, ChartCurveProps, ChartRangeProps, ChartShapeProps } from "./core";
import { APPEARANCES, CURVES, GEOMETRY, SHAPES, SIZES, appearanceColor, chartStrings, cssId, domProps, fillIn, formatter, linePath, muted, pick, pt, runs, toNumber, valueRange } from "./core";

export type SparklineProps = ChartBaseProps &
  ChartRangeProps &
  ChartCurveProps &
  ChartShapeProps & {
    /** The values, oldest first; `null` leaves a gap */
    data: readonly (number | null)[];
    /** A fill under the line */
    area?: boolean;
    /** Bars instead of a line */
    bars?: boolean;
    /** Height in px; by default it follows the size (20 to 52px) */
    height?: number;
    /** Bars: the index of the bar in full colour, by default the last; the others take a muted step of it, still 3:1 on the card */
    highlight?: number;
    className?: string;
    style?: CSSProperties;
  } & Omit<ComponentPropsWithoutRef<"span">, "children" | "color">;

export type SparklineComponent = ((props: SparklineProps & RefAttributes<HTMLSpanElement>) => ReactElement | null) & { displayName?: string };

/** Room at the top and bottom, in percent, for the line's stroke and its end dot. */
const PAD = 8;

/**
 * A word-sized trend with no axes: a line, an area or bars, for a stat card or a table row.
 *
 * ```tsx
 * <Sparkline data={[58, 61, 60, 63, 66]} area success />
 * <Sparkline data={signups} bars sm />
 * ```
 */
export const Sparkline = forwardRef<HTMLSpanElement, SparklineProps>(function Sparkline(p, ref) {
  const size = pick(p, SIZES, "md");
  const base = pick(p, APPEARANCES, "accent");
  const curve = pick(p, CURVES, "curveSmooth");
  const shape = pick(p, SHAPES, "rounded");
  const g = GEOMETRY[size];
  const id = cssId(useId());
  const color = appearanceColor(base);
  const format = formatter(p.format, p.locale);
  const values = p.data.map(toNumber);
  const known = values.filter((v): v is number => v != null);
  // `min` and `max` give a row of sparklines one scale, so their heights compare.
  const [lo, hi] = valueRange(known.length ? (p.bars ? Math.min(0, ...known) : Math.min(...known)) : 0, known.length ? Math.max(...known) : 1, p);
  const range = hi - lo || 1;
  const n = values.length;
  const firstKnown = known[0];
  const lastKnown = known[known.length - 1];
  const strings = chartStrings(p.strings);
  const label =
    p["aria-label"] ?? (known.length ? fillIn(strings.values, { count: known.length, first: format(firstKnown), last: format(lastKnown) }) : strings.noData);
  const height = p.height ?? g.spark;
  const className = (extra: string) => ["vane-chart-spark", extra, p.className].filter(Boolean).join(" ");
  const root = { ...domProps(p), ref, role: "img", "aria-label": label, "data-size": size, "data-animate": p.animate ? "" : undefined, style: { height, ...p.style } };

  if (p.bars) {
    const radius = shape === "pill" ? 999 : shape === "sharp" ? 0 : Math.max(1, g.radius - 1);
    const highlight = p.highlight ?? n - 1;
    return (
      <span {...root} className={className("vane-chart-spark-bars")}>
        {values.map((v, i) => (
          <span
            key={i}
            className="vane-chart-spark-bar"
            style={{
              height: v == null ? 0 : `${Math.max(4, ((v - lo) / range) * 100)}%`,
              borderRadius: `${radius}px ${radius}px 0 0`,
              background: i === highlight ? color : muted(color, 30),
            }}
          />
        ))}
      </span>
    );
  }

  const x = (i: number) => (n <= 1 ? 50 : (i * 100) / (n - 1));
  const y = (v: number) => PAD + (1 - (v - lo) / range) * (100 - 2 * PAD);
  const parts = runs(values, x, y);
  const end = values[n - 1];
  return (
    <span {...root} className={className("")}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {p.area && (
          <>
            <defs>
              <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" style={{ stopColor: color, stopOpacity: 0.28 }} />
                <stop offset="1" style={{ stopColor: color, stopOpacity: 0 }} />
              </linearGradient>
            </defs>
            {parts.map((run, i) => (
              <path
                key={`area-${i}`}
                className="vane-chart-area"
                d={`${linePath(run.points, curve)} L${pt([run.points[run.points.length - 1][0], 100])} L${pt([run.points[0][0], 100])} Z`}
                fill={`url(#${id})`}
              />
            ))}
          </>
        )}
        {parts.map((run, i) => (
          <path
            key={`line-${i}`}
            className="vane-chart-line"
            d={linePath(run.points, curve)}
            fill="none"
            style={{ stroke: color }}
            strokeWidth={g.stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      {end != null && (
        <span
          className="vane-chart-dot"
          style={{ left: `${x(n - 1)}%`, top: `${y(end)}%`, "--vane-chart-dot": color, "--vane-chart-dot-size": `${Math.max(5, g.dot - 2)}px` } as CSSProperties}
        />
      )}
    </span>
  );
}) as unknown as SparklineComponent;

Sparkline.displayName = "Sparkline";
