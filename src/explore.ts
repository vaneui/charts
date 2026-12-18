"use client";
// The hover and keyboard layer: which point of a chart is active, from the pointer or the keys.
import { useId, useRef, useState } from "react";
import type { FocusEvent, HTMLAttributes, KeyboardEvent, MouseEvent, PointerEvent } from "react";

export interface ExploreOptions {
  /** How many points the chart has */
  count: number;
  /** Each point's position along the axis, 0 to 100; the pointer picks the nearest */
  positions?: readonly number[];
  /** The axis the pointer moves along: `x`, or `y` for horizontal bars */
  axis?: "x" | "y";
  /** For marks that do not sit along an axis (the ring of a donut): the point under the pointer
   *  at `x`, `y` px in the plot box, `width` by `height`, or null when it is over none */
  locate?: (x: number, y: number, width: number, height: number) => number | null;
  /** The chart's accessible name */
  label: string;
  /** What a screen reader hears for point `i` */
  describe: (i: number) => string;
  /** Off: the chart is a static picture (`noTooltip`) */
  enabled: boolean;
  /** Arrow keys go round from the last point to the first (the parts of a donut) */
  wrap?: boolean;
  /** The points are a grid this many columns wide, row by row (a heatmap): up and down move a row */
  columns?: number;
  /** The hidden hint that names the keys */
  hint: string;
  /** Called with the active point on a click or tap, or on Enter or Space; `target` is the element clicked */
  onSelect?: (i: number, target: Element | null) => void;
  /** Added to the hint when `onSelect` is set */
  selectHint?: string;
}

export interface Explore {
  /** The active point, or null */
  active: number | null;
  /** Shows point `i` (or none) from the pointer, as on hover */
  point: (i: number | null) => void;
  /** Props for the element that takes focus and the pointer */
  plotProps: HTMLAttributes<HTMLDivElement> & { "data-selectable"?: string };
  /** Props for the live region that reads the active point after a key press */
  liveProps: HTMLAttributes<HTMLSpanElement>;
  /** Props for the hidden hint that names the keys */
  hintProps: HTMLAttributes<HTMLSpanElement>;
}

/** The point nearest to `pos` among `positions`. */
export function nearest(positions: readonly number[], pos: number): number {
  let best = 0;
  for (let i = 1; i < positions.length; i++) if (Math.abs(positions[i] - pos) < Math.abs(positions[best] - pos)) best = i;
  return best;
}

/**
 * The active point of a chart. The pointer shows the nearest point; on a touch screen a tap shows
 * it and it stays until focus leaves. The plot takes focus: the arrow keys move point by point,
 * Home and End jump to the ends, Escape hides the values, and a live region reads each point.
 */
export function useExplore(options: ExploreOptions): Explore {
  const { count, positions, axis = "x", locate, label, describe, enabled, wrap = false, columns, hint, onSelect, selectHint } = options;
  const [active, setActive] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const current = useRef<number | null>(null);
  const last = useRef(0);
  const hintId = `${useId()}-hint`;

  const show = (i: number | null, announce: boolean) => {
    if (i != null) {
      i = Math.max(0, Math.min(count - 1, i));
      last.current = i;
    }
    current.current = i;
    setActive(i);
    if (announce) setMessage(i == null ? "" : describe(i));
  };

  if (!enabled || count === 0) {
    return {
      active: null,
      point: () => {},
      plotProps: { role: "img", "aria-label": label },
      liveProps: { hidden: true },
      hintProps: { hidden: true },
    };
  }

  // A stale active index (the data got shorter) shows nothing rather than a missing point.
  const shown = active != null && active < count ? active : null;

  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    if (!positions && !locate) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const next = locate
      ? locate(x, y, rect.width, rect.height)
      : nearest(positions!, axis === "x" ? (x / rect.width) * 100 : (y / rect.height) * 100);
    if (current.current !== next) show(next, false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const from = current.current ?? last.current;
    let next: number | null | undefined;
    // In a grid, up and down move a row, left and right stop at the ends of the row, and Home and End
    // go to the ends of the row (with Control, to the first and last cell); elsewhere every arrow
    // moves one point.
    const rowStep = columns && columns > 0 ? columns : 1;
    const grid = rowStep > 1;
    const rowStart = from - (from % rowStep);
    const corner = e.ctrlKey || e.metaKey;
    switch (e.key) {
      case "ArrowRight":
        next = current.current == null ? from : wrap ? (from + 1) % count : grid && (from + 1) % rowStep === 0 ? from : from + 1;
        break;
      case "ArrowDown":
        next = current.current == null ? from : wrap && rowStep === 1 ? (from + 1) % count : from + rowStep < count ? from + rowStep : from;
        break;
      case "ArrowLeft":
        next = current.current == null ? from : wrap ? (from - 1 + count) % count : grid && from % rowStep === 0 ? from : from - 1;
        break;
      case "ArrowUp":
        next = current.current == null ? from : wrap && rowStep === 1 ? (from - 1 + count) % count : from - rowStep >= 0 ? from - rowStep : from;
        break;
      case "Home":
        next = grid && !corner ? rowStart : 0;
        break;
      case "End":
        next = grid && !corner ? Math.min(count - 1, rowStart + rowStep - 1) : count - 1;
        break;
      case "Escape":
        if (current.current == null) return;
        next = null;
        break;
      case "Enter":
      case " ":
        if (!onSelect || current.current == null) return;
        e.preventDefault();
        onSelect(current.current, null);
        return;
      default:
        return;
    }
    e.preventDefault();
    show(next, true);
  };

  const onFocus = (e: FocusEvent<HTMLDivElement>) => {
    if (current.current != null) return;
    // A click focuses the plot too; only keyboard focus shows a point by itself.
    let keyboard = true;
    try {
      keyboard = e.currentTarget.matches(":focus-visible");
    } catch {
      // A browser without :focus-visible shows the point.
    }
    if (keyboard) show(last.current, true);
  };

  return {
    active: shown,
    point: (i) => show(i, false),
    plotProps: {
      role: "application",
      "aria-label": label,
      "aria-describedby": hintId,
      tabIndex: 0,
      onPointerMove: fromPointer,
      onPointerDown: fromPointer,
      onPointerLeave: (e) => {
        if (e.pointerType !== "touch") show(null, false);
      },
      onKeyDown,
      onFocus,
      ...(onSelect && {
        "data-selectable": "",
        onClick: (e: MouseEvent<HTMLDivElement>) => {
          // A click also moves the pointer there, so the active point is the one under it.
          if (current.current != null) onSelect(current.current, e.target as Element);
        },
      }),
      onBlur: (e: FocusEvent<HTMLDivElement>) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) show(null, false);
      },
    },
    liveProps: { className: "vane-chart-sr", "aria-live": "polite", children: message },
    hintProps: { id: hintId, className: "vane-chart-sr", children: onSelect && selectHint ? `${hint} ${selectHint}` : hint },
  };
}

/** The series a toggling legend switched off, by key, and the switch. */
export function useHidden(): [ReadonlySet<string>, (key: string) => void] {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (key: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  return [hidden, toggle];
}
