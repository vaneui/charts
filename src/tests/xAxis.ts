import { readFileSync } from "node:fs";
import { join } from "node:path";
import { textEm } from "../cartesian";

// The category and time labels under a plot, read from the markup, and where the stylesheet puts
// them on a plot of a given width. jsdom has no layout, so this follows the rules of
// `.vane-chart-xslot` in src/charts.css: the axis carries the width from which each plan of labels
// shows (`--vane-chart-w1` for the densest; a plan without one shows at every width), and each
// label's slot carries its point (`--vane-chart-pos`, in percent of the axis) and how its room
// changes from each plan to the next denser one (`--vane-chart-dK`, in percent of the axis). The
// stylesheet adds up the changes of the plans whose width the plot is wider than, and a label whose
// room is above 0.1% shows. A centred label is as wide as its room less the gap, at most; the first
// and the last category's labels (`data-edge`) may move off their point as far as the plot's edge.
// The checks below take every label as wide as it may be, so text of any width stays where they
// say, and read how wide a name is from `textEm`, which src/tests/label-width.test.ts holds to the
// fonts the labels are drawn in.

/** The space the stylesheet keeps between two labels, in px. */
export const GAP = 4;
/** A slot shows its label while the label's room is above this, in percent of the axis. */
const SHOWN_ABOVE = 0.1;
/** A name of this many characters or fewer is shown whole or left out; a longer one may end in an ellipsis. */
const WHOLE_CHARS = 10;
/** A name cut short keeps at least this many of its first characters. */
const KEPT_CHARS = 3;
/** The text sizes of @vaneui/ui's `Text` that the labels take (its `data-size`), in px. */
const TEXT_PX: Record<string, number> = { xs: 12, sm: 14 };
/** Lengths are compared to a millionth of a px or a percent. */
const EPS = 1e-6;
/**
 * Room and gaps are compared to 0.03px: the markup writes the widths of the plans in hundredths of
 * a px and points and rooms in thousandths of a percent, which moves a label by up to 0.014px on a
 * 2800px plot, and two neighbours towards each other by twice that.
 */
const PX = 0.03;

const CSS = readFileSync(join(__dirname, "../charts.css"), "utf8");
/** The plans the stylesheet adds up: each K it reads as `--vane-chart-dK` times a step at `--vane-chart-wK`. */
export const CSS_PLANS = new Set(
  Array.from(CSS.matchAll(/var\(\s*--vane-chart-d(\d+)\b[^)]*\)\s*\*\s*clamp\(\s*0%?\s*,\s*\(\s*100%\s*-\s*var\(\s*--vane-chart-w\1\b/g), (m) => Number(m[1])),
);

export interface Slot {
  /** The label's text */
  text: string;
  /** Its point along the axis, in percent */
  pos: number;
  /** How its room changes in each plan K from the next sparser one, in percent of the axis */
  changes: Map<number, number>;
  edge?: "start" | "end" | "both";
  /** Its text size, in px */
  px: number;
}

export interface Axis {
  /** The width from which plan K shows, in px */
  thresholds: Map<number, number>;
  slots: Slot[];
  /** What the markup holds that the stylesheet cannot read */
  problems: string[];
}

/** The custom properties of an element's `style` attribute, by name. */
function customProperties(el: Element): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of (el.getAttribute("style") ?? "").matchAll(/(--[\w-]+)\s*:\s*([^;]*)/g)) out.set(m[1], m[2].trim());
  return out;
}

/** The x axis of the chart in `root`, read from its markup. */
export function readAxis(root: ParentNode): Axis {
  const problems: string[] = [];
  const axis = root.querySelector(".vane-chart-x");
  if (!axis) return { thresholds: new Map(), slots: [], problems: ["no x axis"] };
  const thresholds = new Map<number, number>();
  for (const [name, value] of customProperties(axis)) {
    const k = /^--vane-chart-w(\d+)$/.exec(name);
    if (!k) continue;
    if (!/^\d+(\.\d+)?px$/.test(value)) problems.push(`${name} is ${value}, not a width in px`);
    if (!CSS_PLANS.has(Number(k[1]))) problems.push(`${name} names a plan the stylesheet does not read`);
    thresholds.set(Number(k[1]), parseFloat(value));
  }
  const slots: Slot[] = [];
  for (const label of Array.from(axis.querySelectorAll<HTMLElement>(".vane-chart-xlabel"))) {
    const text = label.textContent ?? "";
    const slot = label.parentElement;
    if (!slot?.classList.contains("vane-chart-xslot") || slot.parentElement !== axis) {
      problems.push(`"${text}" sits in no slot of the axis`);
      continue;
    }
    const props = customProperties(slot);
    const pos = props.get("--vane-chart-pos") ?? "";
    if (!/^-?\d+(\.\d+)?$/.test(pos)) problems.push(`"${text}" has its point at "${pos}", not a number of percent`);
    const changes = new Map<number, number>();
    for (const [name, value] of props) {
      const k = /^--vane-chart-d(\d+)$/.exec(name);
      if (!k) continue;
      if (!/^-?\d+(\.\d+)?$/.test(value)) problems.push(`"${text}" has ${name} "${value}", not a number of percent`);
      if (!CSS_PLANS.has(Number(k[1]))) problems.push(`"${text}" has ${name}, a plan the stylesheet does not read`);
      changes.set(Number(k[1]), parseFloat(value));
    }
    const edge = label.getAttribute("data-edge") ?? undefined;
    if (edge !== undefined && edge !== "start" && edge !== "end" && edge !== "both") problems.push(`"${text}" has data-edge="${edge}"`);
    const px = TEXT_PX[label.getAttribute("data-size") ?? ""];
    if (!px) problems.push(`"${text}" has no text size of xs or sm`);
    slots.push({ text, pos: parseFloat(pos), changes, edge: edge as Slot["edge"], px: px ?? 12 });
  }
  return { thresholds, slots, problems };
}

/** A label's room on a plot `width` px wide, in percent of the axis: the changes of the plans that plot is wider than. */
export function roomAt(axis: Axis, slot: Slot, width: number): number {
  let room = 0;
  for (const [k, change] of slot.changes) if (CSS_PLANS.has(k) && width > (axis.thresholds.get(k) ?? 0)) room += change;
  return room;
}

/** A label shown on a plot: where its box may reach, in px from the plot's left edge. */
export interface Placed {
  slot: Slot;
  /** Its point, in px */
  x: number;
  /** The widest its box may be, in px: wider text ends in an ellipsis */
  cap: number;
  /** The box of the widest text it may show */
  left: number;
  right: number;
  /** The box of text `t` px wide (the part of it shown when it is wider than `cap`) */
  box(t: number): { left: number; right: number };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));

/** Where the stylesheet puts a label of room `room` (percent) on a plot `width` px wide. */
function place(slot: Slot, room: number, width: number): Placed {
  const x = (slot.pos * width) / 100;
  const r = (room * width) / 100;
  if (!slot.edge) {
    // centred on its point, as wide as its room less the gap, and 1px clear of the plot's ends
    const cap = Math.max(0, Math.min(r - GAP, 2 * x - 2, 2 * (width - x) - 2));
    const box = (t: number) => {
      const w = Math.min(t, cap);
      return { left: x - w / 2, right: x + w / 2 };
    };
    return { slot, x, cap, ...box(Infinity), box };
  }
  // the first or the last label: a box from its point's mirror image past the plot's edge, at
  // most as wide as its room less the gap, its text centred in it
  const after = width - x;
  const reach = slot.edge === "start" ? 2 * x : slot.edge === "end" ? 2 * after : 2 * Math.min(x, after);
  const terms = [r - GAP, width];
  if (slot.edge !== "end") terms.push(x + r / 2 - 2);
  if (slot.edge !== "start") terms.push(after + r / 2 - 2);
  const cap = Math.max(0, Math.min(...terms));
  const least = Math.min(reach, cap);
  const leftOf = (b: number) =>
    slot.edge === "start" ? Math.max(0, x - cap / 2) : slot.edge === "end" ? width - Math.max(0, after - cap / 2) - b : clamp(x - cap / 2, 0, width - cap);
  const box = (t: number) => {
    const b = clamp(t, least, cap);
    const left = leftOf(b);
    // text narrower than the box is centred in it; wider text fills it
    const shown = Math.min(t, b);
    return { left: left + (b - shown) / 2, right: left + (b + shown) / 2 };
  };
  return { slot, x, cap, ...box(Infinity), box };
}

/** The labels shown on a plot `width` px wide, in order along the axis. */
export function shownAt(axis: Axis, width: number): Placed[] {
  return axis.slots.flatMap((slot) => {
    const room = roomAt(axis, slot, width);
    return room > SHOWN_ABOVE ? [place(slot, room, width)] : [];
  });
}

/** How wide a name is, in px: its whole text, or its first `chars` characters. */
export const widthOf = (text: string, px: number, chars?: number) => textEm(text, chars) * px;

/** The room a label needs: its whole name, or its first few letters and an ellipsis when it is longer than `WHOLE_CHARS`. */
export function needOf(slot: Slot): number {
  const chars = Array.from(slot.text);
  return chars.length <= WHOLE_CHARS ? widthOf(slot.text, slot.px) : widthOf(`${chars.slice(0, KEPT_CHARS).join("")}\u2026`, slot.px);
}

/**
 * The widths a test reads the axis at, in px: a fine grid from a phone's narrowest plot to past the
 * widest plot the labels are planned for, and both sides of every width at which the axis changes
 * plan, where the labels of the denser plan have the least room.
 */
export function widthsOf(axis: Axis, from = 100, to = 2800): number[] {
  const out = new Set<number>();
  for (let w = from; w <= to; w *= 1.025) out.add(Math.round(w * 64) / 64);
  out.add(to);
  for (const w of axis.thresholds.values()) for (const d of [-1, -1 / 64, 0, 1 / 64, 0.5, 1]) if (w + d >= from && w + d <= to) out.add(w + d);
  return Array.from(out).sort((a, b) => a - b);
}

const fmt = (v: number) => String(Math.round(v * 100) / 100);

/**
 * What a reader cannot read on a plot `width` px wide: no label at all, a label past the plot's
 * ends, two labels closer than the gap, a label with less room than its name needs (whole up to
 * `WHOLE_CHARS` characters, its first letters otherwise), or labels out of order.
 */
export function crowdingAt(axis: Axis, width: number): string[] {
  const problems: string[] = [];
  const at = `at ${fmt(width)}px`;
  const shown = shownAt(axis, width);
  if (!shown.length) problems.push(`${at}: no label is shown`);
  shown.forEach((p, i) => {
    const name = `"${p.slot.text}"`;
    if (p.left < -EPS || p.right > width + EPS) problems.push(`${at}: ${name} may reach ${fmt(p.left)} to ${fmt(p.right)}px, past the ends of the ${fmt(width)}px plot`);
    const need = needOf(p.slot);
    if (p.cap + PX < need) problems.push(`${at}: ${name} may be ${fmt(p.cap)}px wide, and needs ${fmt(need)}px`);
    if (i === 0) return;
    const before = shown[i - 1];
    if (p.x <= before.x) problems.push(`${at}: ${name} at ${fmt(p.x)}px comes after "${before.slot.text}" at ${fmt(before.x)}px`);
    const gap = p.left - before.right;
    if (gap < GAP - PX) problems.push(`${at}: ${name} may come ${fmt(gap)}px after "${before.slot.text}", closer than ${GAP}px`);
  });
  return problems;
}

/** Every problem of `crowdingAt` at every width of `widthsOf`, and what the markup holds that the stylesheet cannot read. */
export function crowding(axis: Axis, widths = widthsOf(axis)): string[] {
  return [...axis.problems, ...widths.flatMap((w) => crowdingAt(axis, w))];
}

/** How many labels show at each width, in order of width. */
export const countsAt = (axis: Axis, widths: readonly number[]) => widths.map((w) => ({ width: w, count: shownAt(axis, w).length }));

/** Widths at which a narrower plot shows more labels than a wider one. */
export function fewerWhenWider(axis: Axis, widths = widthsOf(axis)): string[] {
  const counts = countsAt(axis, widths);
  const problems: string[] = [];
  let most = counts[0];
  for (const c of counts) {
    if (c.count < most.count) problems.push(`${fmt(c.width)}px shows ${c.count} labels, ${fmt(most.width)}px ${most.count}`);
    if (c.count > most.count) most = c;
  }
  return problems;
}

/** Where category `i` of `n` lies along the axis, in percent: its slot, or the stretch nearer its own point than any other. */
export function ownPlace(kind: "slots" | "points", i: number, n: number) {
  if (kind === "slots") return { from: (i * 100) / n, to: ((i + 1) * 100) / n, at: ((i + 0.5) * 100) / n };
  if (n <= 1) return { from: 0, to: 100, at: 50 };
  const at = (i * 100) / (n - 1);
  const half = 50 / (n - 1);
  return { from: Math.max(0, at - half), to: Math.min(100, at + half), at };
}

/**
 * Category labels somewhere other than over their own category on a plot `width` px wide: a label
 * that names no category, sits at another category's point, has its middle outside its own slot
 * (bars, a heatmap's columns) or outside the stretch nearer its own point than any other (lines,
 * areas), or reaches an end of the plot that belongs to another category. Only the first category's
 * label may start at the plot's start and only the last's end at its end; any other label keeps
 * clear of them. Labels are taken at every text width up to the widest they may show.
 */
export function offCategoryAt(axis: Axis, names: readonly string[], kind: "slots" | "points", width: number): string[] {
  const problems: string[] = [];
  const at = `at ${fmt(width)}px`;
  const n = names.length;
  const ends = 0.5;
  for (const p of shownAt(axis, width)) {
    const name = `"${p.slot.text}"`;
    const i = names.indexOf(p.slot.text);
    if (i < 0) {
      problems.push(`${at}: ${name} names no category`);
      continue;
    }
    const own = ownPlace(kind, i, n);
    if (Math.abs(p.slot.pos - own.at) > 0.001) problems.push(`${at}: ${name} has its point at ${fmt(p.slot.pos)}%, its category's is ${fmt(own.at)}%`);
    const from = (own.from * width) / 100;
    const to = (own.to * width) / 100;
    // at every text width it may show: flush with its own end of the plot (only the first and the
    // last category own one), or clear of both ends with its middle over its own category
    const off = new Set<string>();
    for (const t of [0.01, p.cap / 4, p.cap / 2, (3 * p.cap) / 4, p.cap, Infinity]) {
      const b = p.box(t);
      if ((b.left <= ends && i === 0) || (b.right >= width - ends && i === n - 1)) continue;
      if (b.left <= ends) off.add(`${at}: ${name} may start at the plot's start, which belongs to "${names[0]}"`);
      if (b.right >= width - ends) off.add(`${at}: ${name} may end at the plot's end, which belongs to "${names[n - 1]}"`);
      const middle = (b.left + b.right) / 2;
      if (middle < from - EPS || middle > to + EPS) {
        off.add(`${at}: ${name} may have its middle at ${fmt(middle)}px, outside its own ${kind === "slots" ? "slot" : "point's stretch"} at ${fmt(from)} to ${fmt(to)}px`);
      }
    }
    problems.push(...off);
  }
  return problems;
}

/**
 * Labels shown on a plot `width` px wide that are not evenly spaced from the first category: the
 * first shown names another category, or two neighbours are a different number of categories apart.
 */
export function unevenAt(axis: Axis, names: readonly string[], width: number): string[] {
  const at = shownAt(axis, width).map((p) => names.indexOf(p.slot.text));
  if (!at.length) return [];
  if (at[0] !== 0) return [`at ${fmt(width)}px the first label names "${names[at[0]]}", not "${names[0]}"`];
  const step = at.length > 1 ? at[1] - at[0] : 0;
  for (let j = 2; j < at.length; j++) {
    if (at[j] - at[j - 1] !== step) return [`at ${fmt(width)}px the labels name categories ${at.join(", ")}, not one step apart`];
  }
  return [];
}

/**
 * The most labels evenly spaced from the first that fit a plot `width` px wide, each as wide as
 * `textEm` says its first `WHOLE_CHARS` characters are (a longer name ends in an ellipsis) and
 * `GAP` apart: every label, every 2nd, 3rd and so on, each with and without its last one. A label
 * is centred on its point inside the plot; the first and the last category's labels may instead
 * start or end at the plot's edges.
 */
export function mostThatFit(names: readonly string[], points: readonly number[], px: number, width: number): number {
  const n = names.length;
  if (!n) return 0;
  const w = names.map((name) => widthOf(name, px, WHOLE_CHARS));
  const boxOf = (i: number) => {
    const x = (points[i] * width) / 100;
    let left = x - w[i] / 2;
    if (i === 0) left = Math.max(0, left);
    if (i === n - 1) left = Math.min(left, width - w[i]);
    return { left, right: left + w[i] };
  };
  const fits = (members: number[]) =>
    members.every((i, j) => {
      const b = boxOf(i);
      return b.left >= -EPS && b.right <= width + EPS && (j === 0 || b.left - boxOf(members[j - 1]).right >= GAP - EPS);
    });
  let most = 1;
  for (let step = 1; step < n; step++) {
    const every: number[] = [];
    for (let i = 0; i < n; i += step) every.push(i);
    if (every.length <= most) break;
    if (fits(every)) most = Math.max(most, every.length);
    else if (every.length - 1 > most && fits(every.slice(0, -1))) most = every.length - 1;
  }
  return most;
}

/** A tick of a time axis: its text and where its time lies along the axis, in percent. */
export interface Tick {
  text: string;
  at: number;
}

/**
 * Time labels somewhere other than at their own time on a plot `width` px wide. A time axis names
 * round times, and it can repeat a text ("12:00 PM" on each of three days, "Jul" in each of two
 * years), so a label's own tick is one with its text at its point that no other label shown at that
 * width names. At every text width it may show, the label's box holds its own time, and it is
 * centred on it or reaches an end of the plot (only the first and the last tick's label may).
 */
export function offTimeAt(axis: Axis, ticks: readonly Tick[], width: number): string[] {
  const problems: string[] = [];
  const at = `at ${fmt(width)}px`;
  const named = new Set<number>();
  for (const p of shownAt(axis, width)) {
    const name = `"${p.slot.text}"`;
    const same = ticks.flatMap((t, k) => (t.text === p.slot.text ? [k] : []));
    const own = same.find((k) => !named.has(k) && Math.abs(ticks[k].at - p.slot.pos) <= 0.001);
    if (own === undefined) {
      problems.push(
        same.length
          ? `${at}: ${name} at ${fmt(p.slot.pos)}% is at none of its own times: ${same.map((k) => `${fmt(ticks[k].at)}%${named.has(k) ? " (named by another label)" : ""}`).join(", ")}`
          : `${at}: ${name} names no tick`,
      );
      continue;
    }
    named.add(own);
    const time = (ticks[own].at * width) / 100;
    for (const t of [0.01, p.cap / 4, p.cap / 2, (3 * p.cap) / 4, p.cap, Infinity]) {
      const b = p.box(t);
      if (b.left > time + PX || b.right < time - PX) {
        problems.push(`${at}: ${name} may span ${fmt(b.left)} to ${fmt(b.right)}px, away from its time at ${fmt(time)}px`);
        break;
      }
      const centred = Math.abs((b.left + b.right) / 2 - time) <= PX;
      const atStart = b.left <= 0.5 && own === 0;
      const atEnd = b.right >= width - 0.5 && own === ticks.length - 1;
      if (!centred && !atStart && !atEnd) {
        problems.push(`${at}: ${name} may span ${fmt(b.left)} to ${fmt(b.right)}px, neither centred on its time at ${fmt(time)}px nor at an end of the plot`);
        break;
      }
    }
  }
  return problems;
}

/**
 * What a reader cannot read of an axis that names one thing alone on a plot `width` px wide: a
 * chart of one category, of one date, or a time axis whose span holds one round time. `name` is the
 * label it must show, and `at` where its mark lies along the axis, in percent (its one bar or
 * point, or the point at that time). The axis shows that label and no other, inside the plot, and
 * the plot is all its own: text that fits the plot is shown whole, and text longer than the plot is
 * cut to the plot, keeping at least its first `KEPT_CHARS` letters and an ellipsis. Text that fits
 * centred on its mark inside the plot is centred on it; wider text reaches an end of the plot, with
 * its mark still under it. Text of every width up to twice the plot's is checked, so a font wider
 * than the estimate is held to the same.
 */
export function loneAt(axis: Axis, name: string, at: number, width: number): string[] {
  const where = `at ${fmt(width)}px`;
  const shown = shownAt(axis, width);
  if (shown.length !== 1 || shown[0].slot.text !== name) {
    return [`${where}: the axis shows ${shown.length} labels (${shown.map((p) => `"${p.slot.text}"`).join(", ")}), where "${name}" alone names its chart`];
  }
  const p = shown[0];
  const x = (at * width) / 100;
  const own = widthOf(name, p.slot.px);
  const first = widthOf(`${Array.from(name).slice(0, KEPT_CHARS).join("")}\u2026`, p.slot.px);
  const problems = new Set<string>();
  for (const t of [0.01, own / 4, own / 2, own, own * 1.25, width / 4, width / 2, width - 1, width, width * 1.5, width * 2]) {
    const b = p.box(t);
    const drawn = b.right - b.left;
    const text = `"${name}" drawn ${fmt(t)}px wide`;
    if (b.left < -EPS || b.right > width + EPS) problems.add(`${where}: ${text} reaches ${fmt(b.left)} to ${fmt(b.right)}px, past the ends of the plot`);
    if (t <= width + EPS) {
      if (drawn < t - PX) problems.add(`${where}: ${text} is cut to ${fmt(drawn)}px, and the plot holds it whole`);
    } else if (drawn < Math.min(first, width) - PX) {
      problems.add(`${where}: ${text} is cut to ${fmt(drawn)}px, less than its first ${KEPT_CHARS} letters and an ellipsis (${fmt(first)}px)`);
    }
    const middle = (b.left + b.right) / 2;
    if (drawn <= 2 * Math.min(x, width - x) + PX) {
      if (Math.abs(middle - x) > PX) problems.add(`${where}: ${text} spans ${fmt(b.left)} to ${fmt(b.right)}px, not centred on its mark at ${fmt(x)}px`);
    } else {
      const atEnd = b.left <= 0.5 || b.right >= width - 0.5;
      if (!atEnd || b.left > x + PX || b.right < x - PX) {
        problems.add(`${where}: ${text} spans ${fmt(b.left)} to ${fmt(b.right)}px, too wide to centre on its mark at ${fmt(x)}px and not moved to an end of the plot over it`);
      }
    }
  }
  return [...problems];
}

/** The most labels the markup of an axis holds, across all the sets it shows. */
export const MOST_NAMED = 40;

/**
 * The categories an axis of `n` categories names at its densest, as indexes, and the step between
 * them. Up to `MOST_NAMED` categories it names each. Past that it names every k-th category from
 * the first, for the smallest k whose set names at most `MOST_NAMED`: the set with its last
 * member, or without it, whichever names more and still fits.
 */
export function densestSet(n: number): { step: number; members: number[] } {
  const every = (k: number) => Array.from({ length: Math.floor((n - 1) / k) + 1 }, (_, i) => i * k);
  if (n <= MOST_NAMED) return { step: 1, members: every(1) };
  for (let k = 1; ; k++) {
    const set = every(k);
    if (set.length <= MOST_NAMED) return { step: k, members: set };
    if (set.length - 1 <= MOST_NAMED) return { step: k, members: set.slice(0, -1) };
  }
}

/**
 * The sets of labels an axis of more than `MOST_NAMED` categories promises, each as indexes in
 * order: its densest set (see `densestSet`, every k-th category), and its sub-sets of every 2k-th,
 * 3k-th and so on from the first, each with and without its last member, down to the first label
 * alone. `alsoAllowed` holds the densest set without its last member, which the promise neither
 * asks for nor rules out.
 */
export function promisedSets(n: number): { densest: number[]; step: number; sets: number[][]; alsoAllowed: number[][] } {
  const { step, members } = densestSet(n);
  const seen = new Set<string>();
  const sets: number[][] = [];
  const add = (set: number[]) => {
    const key = set.join(",");
    if (set.length && !seen.has(key)) {
      seen.add(key);
      sets.push(set);
    }
  };
  add(members);
  for (let j = 2; ; j++) {
    const every = members.filter((i) => i % (j * step) === 0);
    add(every);
    if (every.length > 1) add(every.slice(0, -1));
    if (every.length <= 1) break;
  }
  const alsoAllowed = members.length > 1 && !seen.has(members.slice(0, -1).join(",")) ? [members.slice(0, -1)] : [];
  return { densest: members, step, sets, alsoAllowed };
}

/**
 * Whether the labels `members` of `names` fit a plot `width` px wide whole, as the stylesheet
 * places them: each as wide as `textEm` says its first `WHOLE_CHARS` characters are (the widest of
 * Inter, DejaVu Sans and Liberation Sans, which src/tests/label-width.test.ts holds to those fonts),
 * at least `GAP` apart, a label centred on its category's place 1px clear of the plot's ends, and
 * the first and the last category's labels moved as far as the plot's edges when they need to.
 */
export function fitsWhole(names: readonly string[], kind: "slots" | "points", px: number, members: readonly number[], width: number): boolean {
  const n = names.length;
  let before = -Infinity;
  for (const i of members) {
    const w = widthOf(names[i], px, WHOLE_CHARS);
    const x = (ownPlace(kind, i, n).at * width) / 100;
    let left = x - w / 2;
    let right = x + w / 2;
    if (n > 1 && i === 0) {
      if (w > width + EPS) return false;
      left = Math.max(0, left);
      right = left + w;
    } else if (n > 1 && i === n - 1) {
      if (w > width + EPS) return false;
      right = Math.min(width, right);
      left = right - w;
    } else if (left < 1 - EPS || right > width - 1 + EPS) return false;
    if (left - before < GAP - EPS) return false;
    before = right;
  }
  return true;
}
