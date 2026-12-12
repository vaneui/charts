import { forwardRef } from "react";
import type { CSSProperties, ComponentPropsWithoutRef, ReactElement, RefAttributes } from "react";
import { Col, Row, Text } from "@vaneui/ui";
import type { ChartBaseProps, ChartShapeProps, ChartValue } from "./core";
import { APPEARANCES, SHAPES, SIZES, appearanceColor, domProps, formatter, pick, tint } from "./core";

export interface BarListItem {
  /** The row's name */
  label: string;
  /** The row's amount; its bar is sized to its share of the largest row */
  value: number;
}

export type BarListProps = ChartBaseProps &
  ChartShapeProps & {
    /** The rows, in the order they show; sort them first for a ranking */
    data: readonly BarListItem[];
    /** Called with the row that was clicked; each row then is a button */
    onValueClick?: (value: ChartValue<BarListItem>) => void;
    className?: string;
    style?: CSSProperties;
  } & Omit<ComponentPropsWithoutRef<"figure">, "children" | "color">;

export type BarListComponent = ((props: BarListProps & RefAttributes<HTMLElement>) => ReactElement | null) & { displayName?: string };

/**
 * A ranked list: each row's bar sits behind its name, sized to its share of the largest row.
 *
 * ```tsx
 * <BarList data={[{ label: "/pricing", value: 1840 }, { label: "/docs", value: 1220 }]} />
 * ```
 */
export const BarList = forwardRef<HTMLElement, BarListProps>(function BarList(p, ref) {
  const size = pick(p, SIZES, "md");
  const base = pick(p, APPEARANCES, "accent");
  const shape = pick(p, SHAPES, "rounded");
  const format = formatter(p.format, p.locale);
  const max = Math.max(0, ...p.data.map((d) => (Number.isFinite(d.value) ? d.value : 0)));
  const radius = shape === "pill" ? "999px" : shape === "sharp" ? "0" : "var(--vane-chart-list-radius)";
  const fill = tint(appearanceColor(base), 16);
  const large = size === "lg" || size === "xl";
  const text = (d: BarListItem) => (
    <>
      <Text tag="span" sm={!large} truncate className="vane-chart-list-label">
        {d.label}
      </Text>
      <Text tag="span" sm={!large} fontMedium>
        {format(d.value)}
      </Text>
    </>
  );
  return (
    <figure
      {...domProps(p)}
      ref={ref}
      className={p.className ? `vane-chart vane-chart-list ${p.className}` : "vane-chart vane-chart-list"}
      data-size={size}
      data-animate={p.animate ? "" : undefined}
      style={p.style}
      aria-label={p["aria-label"]}
    >
      <Col noGap tag="ul" className="vane-chart-list-rows">
        {p.data.map((d, i) => (
          <Row key={`${d.label}-${i}`} tag="li" justifyBetween className="vane-chart-list-row">
            <span
              className="vane-chart-list-bar"
              style={{ width: `${max > 0 && d.value > 0 ? (d.value / max) * 100 : 0}%`, borderRadius: radius, background: fill }}
              aria-hidden="true"
            />
            {p.onValueClick ? (
              <Row
                tag="button"
                type="button"
                justifyBetween
                className="vane-chart-list-button"
                onClick={() => p.onValueClick?.({ index: i, row: d, label: d.label })}
              >
                {text(d)}
              </Row>
            ) : (
              text(d)
            )}
          </Row>
        ))}
      </Col>
    </figure>
  );
}) as unknown as BarListComponent;

BarList.displayName = "BarList";
