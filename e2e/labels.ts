/**
 * Text a chart draws that a reader cannot read on a narrow screen: a label past the start or end
 * of the chart's box, or two labels on top of each other. Runs in the page (`page.evaluate(findLabelProblems, selector)`), so it uses
 * nothing from outside its body. The hidden data table, closed tooltips and anything not shown are
 * left out.
 */
export function findLabelProblems(selector: string) {
  const problems: string[] = [];
  const roots = Array.from(document.querySelectorAll(`${selector} :is(.vane-chart, .vane-chart-spark, .vane-chart-gauge)`))
    .filter((root) => !root.parentElement?.closest(".vane-chart, .vane-chart-spark, .vane-chart-gauge"));
  const shown = (el: Element) => {
    for (let n: Element | null = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.display === "none" || s.visibility === "hidden" || parseFloat(s.opacity) === 0) return false;
      if (n.tagName === "TABLE" || n.tagName === "CAPTION") return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && !(r.width <= 1 && r.height <= 1);
  };
  const range = document.createRange();
  for (const root of roots) {
    const name = root.closest("[data-testid]")?.getAttribute("data-testid") ?? root.className;
    const box = root.getBoundingClientRect();
    const labels: { node: Node; text: string; rect: DOMRect }[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const text = t.textContent?.trim();
      const el = t.parentElement;
      if (!text || !el || el.closest("svg") || !shown(el)) continue;
      range.selectNodeContents(t);
      // Text past the edge of a box that clips it (a label that ends in an ellipsis) is not shown:
      // only the part inside every clipping box up to the chart counts.
      let clipLeft = -Infinity;
      let clipRight = Infinity;
      for (let n: Element | null = el; n && n !== root.parentElement; n = n.parentElement) {
        if (getComputedStyle(n).overflowX === "visible") continue;
        const b = n.getBoundingClientRect();
        clipLeft = Math.max(clipLeft, b.left);
        clipRight = Math.min(clipRight, b.right);
      }
      for (const full of Array.from(range.getClientRects())) {
        const left = Math.max(full.left, clipLeft);
        const right = Math.min(full.right, clipRight);
        const rect = new DOMRect(left, full.top, right - left, full.height);
        if (rect.width < 1) continue;
        labels.push({ node: t, text, rect });
        // across only: the value labels on the top and bottom grid lines are centred on them and
        // reach into the card's padding, above and below the chart's own box
        const by = Math.max(rect.right - box.right, box.left - rect.left);
        if (by > 1) problems.push(`${name}: "${text}" runs ${Math.round(by)}px out of the chart`);
      }
    }
    for (let i = 0; i < labels.length; i++) {
      for (let j = i + 1; j < labels.length; j++) {
        if (labels[i].node === labels[j].node) continue;
        const a = labels[i].rect;
        const b = labels[j].rect;
        const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (x > 1 && y > 1) problems.push(`${name}: "${labels[i].text}" overlaps "${labels[j].text}"`);
      }
    }
  }
  return problems;
}

/**
 * Axis labels that end in an ellipsis with too little left to read: a label cut short must keep at
 * least its first three letters, or be left out by the chart. Runs in the page like
 * `findLabelProblems`.
 */
export function findStubs(selector: string) {
  const stubs: string[] = [];
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(`${selector} :is(.vane-chart-xlabel, .vane-chart-tick)`))) {
    const s = getComputedStyle(el);
    if (s.display === "none" || el.offsetParent === null) continue;
    if (el.scrollWidth <= el.clientWidth + 1) continue;
    const text = el.textContent ?? "";
    const probe = document.createElement("span");
    probe.textContent = text.length > 3 ? `${text.slice(0, 3)}\u2026` : text;
    probe.style.cssText = `font-family: ${s.fontFamily}; font-size: ${s.fontSize}; font-weight: ${s.fontWeight}; letter-spacing: ${s.letterSpacing}; white-space: nowrap; position: absolute; visibility: hidden;`;
    document.body.append(probe);
    const least = probe.getBoundingClientRect().width;
    probe.remove();
    if (el.clientWidth < least - 0.5) {
      stubs.push(`${el.closest("[data-testid]")?.getAttribute("data-testid")}: "${text}" cut to ${el.clientWidth}px, ${Math.ceil(least)}px needed for its first letters`);
    }
  }
  return stubs;
}

/** A chart whose x axis names categories: its id, how it draws a category, and the categories in order. */
export interface CategoryChart {
  id: string;
  /** `slots`: bars, whose category is the band the keyboard highlights; `cells`: a heatmap's columns; `points`: a line's or an area's points */
  kind: "slots" | "cells" | "points";
  names: string[];
}

/**
 * The charts under `selector` whose x labels name categories: every label is a name in the chart's
 * data table (a row name, or a column name of a heatmap). Time axes and value axes name other
 * things and are left out. Runs in the page like `findLabelProblems`.
 */
export function categoryCharts(selector: string): CategoryChart[] {
  const out: CategoryChart[] = [];
  for (const root of Array.from(document.querySelectorAll(`${selector} .vane-chart[data-testid]`))) {
    const labels = Array.from(root.querySelectorAll(".vane-chart-xlabel")).map((l) => l.textContent ?? "");
    if (!labels.length || !root.querySelector('.vane-chart-plot[role="application"]')) continue;
    const heatmap = root.classList.contains("vane-chart-heatmap");
    const names = heatmap
      ? Array.from(root.querySelectorAll("table thead th")).slice(1).map((th) => th.textContent ?? "")
      : Array.from(root.querySelectorAll('table tbody th[scope="row"]')).map((th) => th.textContent ?? "");
    if (!labels.every((l) => names.includes(l))) continue;
    out.push({ id: root.getAttribute("data-testid")!, kind: heatmap ? "cells" : root.querySelector(".vane-chart-bar") ? "slots" : "points", names });
  }
  return out;
}

/** Where a category lies across the plot, in px from the plot's left edge: a slot, or a point (`from` = `to`). */
export interface CategoryPlace {
  from: number;
  to: number;
}

/**
 * Where the chart draws its active category, in px from the plot's left edge: the band behind a
 * category's bars, the cell of a heatmap (with the gap around it), or the dot on a line. Runs in the
 * chart's root element (`locator.evaluate(activePlace, kind)`).
 */
export function activePlace(root: Element, kind: CategoryChart["kind"]): CategoryPlace | null {
  const plot = root.querySelector(".vane-chart-plot")!.getBoundingClientRect();
  const el = root.querySelector(kind === "slots" ? ".vane-chart-band" : kind === "cells" ? ".vane-chart-cell[data-active]" : ".vane-chart-dot[data-active]");
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (kind === "points") return { from: r.left + r.width / 2 - plot.left, to: r.left + r.width / 2 - plot.left };
  const gap = kind === "cells" ? 1 : 0;
  return { from: r.left - gap - plot.left, to: r.right + gap - plot.left };
}

/**
 * Category labels shown somewhere other than over their own category. A category's place runs
 * evenly from the first's to the last's: on bars and cells its slot, on a line the stretch nearer
 * its own point than any other. Each label's middle must lie in its own category's place; only the
 * first category's label may start at the plot's start instead, and only the last's may end at its
 * end. Runs in the page like `findLabelProblems`.
 */
export function findLabelsOffTheirCategory({ chart, first, last, width }: { chart: CategoryChart; first: CategoryPlace; last: CategoryPlace; width: number }) {
  const problems: string[] = [];
  const root = document.querySelector(`[data-testid="${chart.id}"]`)!;
  const plot = root.querySelector(".vane-chart-plot")!.getBoundingClientRect();
  const n = chart.names.length;
  const points = chart.kind === "points";
  const step = points ? (n > 1 ? (last.from - first.from) / (n - 1) : plot.width) : (last.to - first.from) / n;
  const placeOf = (i: number) =>
    points ? { from: first.from + i * step - step / 2, to: first.from + i * step + step / 2 } : { from: first.from + i * step, to: first.from + (i + 1) * step };
  const nameAt = (x: number) => chart.names[Math.max(0, Math.min(n - 1, points ? Math.round((x - first.from) / step) : Math.floor((x - first.from) / step)))];
  const px = (v: number) => Math.round(v * 10) / 10;
  for (const el of Array.from(root.querySelectorAll<HTMLElement>(".vane-chart-xlabel"))) {
    if (getComputedStyle(el).display === "none") continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1) continue;
    const text = el.textContent ?? "";
    const i = chart.names.indexOf(text);
    const left = r.left - plot.left;
    const right = r.right - plot.left;
    const middle = (left + right) / 2;
    // the ends of the plot belong to the first and the last category: a label flush with one names it
    const atStart = Math.abs(left) <= 0.5;
    const atEnd = Math.abs(right - plot.width) <= 0.5;
    if (atStart && i !== 0) problems.push(`${chart.id} at ${width}px: "${text}" starts at the plot's start, where "${chart.names[0]}" is`);
    if (atEnd && i !== n - 1) problems.push(`${chart.id} at ${width}px: "${text}" ends at the plot's end, where "${chart.names[n - 1]}" is`);
    if ((atStart && i === 0) || (atEnd && i === n - 1)) continue;
    const own = placeOf(i);
    if (middle < own.from - 0.5 || middle > own.to + 0.5) {
      problems.push(
        `${chart.id} at ${width}px: "${text}" spans ${px(left)} to ${px(right)}px of a ${px(plot.width)}px plot; its middle is over "${nameAt(middle)}", not its own ${points ? "point" : "slot"} (${px(own.from)} to ${px(own.to)}px)`,
      );
    }
  }
  return problems;
}

/**
 * Category labels of ten characters or fewer that end in an ellipsis. A short name is shown whole or
 * left out: cut, it reads as another category ("Day 26" as "Day 2", "Dec 29" as "Dec 2"). Runs in
 * the page like `findLabelProblems`.
 */
export function findCutShortNames({ ids, width }: { ids: string[]; width: number }) {
  const cut: string[] = [];
  for (const id of ids) {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(`[data-testid="${id}"] .vane-chart-xlabel`))) {
      const text = el.textContent ?? "";
      if (text.length > 10 || getComputedStyle(el).display === "none" || el.offsetParent === null) continue;
      if (el.scrollWidth > el.clientWidth + 1) cut.push(`${id} at ${width}px: "${text}" is cut to ${el.clientWidth}px of ${el.scrollWidth}px`);
    }
  }
  return cut;
}
