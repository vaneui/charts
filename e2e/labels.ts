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

/**
 * The widths the axis labels are checked at: a phone's (every card as wide as the screen), a card
 * that leaves the plots just over 220px and just over 480px (the narrowest each set of labels is
 * fitted for), and the cards of a dashboard. `card: "auto"` takes the screen's width.
 */
export const LABEL_WIDTHS = [
  { name: "a 320px phone", viewport: 320, card: "auto" },
  { name: "a 375px phone", viewport: 375, card: "auto" },
  { name: "300px cards", viewport: 1280, card: "300px" },
  { name: "560px cards", viewport: 1280, card: "560px" },
  { name: "600px cards", viewport: 1280, card: "600px" },
  { name: "1000px cards", viewport: 1280, card: "1000px" },
  { name: "1300px cards", viewport: 1400, card: "1300px" },
];

/**
 * Labels that end in an ellipsis although the room they may take holds them whole. A label is cut
 * when its text is wider than its box, by any amount: the ellipsis shows for a fraction of a pixel
 * too, so the text is measured whole (on a line of its own in the label's font, outside the chart)
 * rather than read from the rounded `scrollWidth`.
 *
 * - `y`: the labels beside the plot (value labels, and row names of horizontal bars and heatmaps).
 *   Their column takes at most 40% of the chart (its own `max-width`, and 40% whatever that is):
 *   a label no wider than that is shown whole, whichever label has the most characters.
 * - `x`: the labels under the plot, category and time axes alike. A name of 10 characters or fewer
 *   is shown whole or left out at that width; only a longer name may end in an ellipsis.
 * - `list`: the names of a bar list. A name that fits its row beside the value is shown whole.
 *
 * Runs in the page like `findLabelProblems`, and changes nothing inside a chart while it measures.
 */
export function findCutLabels({ selector, kind, width }: { selector: string; kind: "y" | "x" | "list"; width: string }) {
  const shown = (el: Element) => {
    for (let n: Element | null = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.display === "none" || s.visibility === "hidden") return false;
    }
    return el.getBoundingClientRect().width > 0;
  };
  const px = (v: number) => Math.round(v * 100) / 100;
  const nameOf = (el: Element) => el.closest("[data-testid]")?.getAttribute("data-testid") ?? el.className;

  // Read every label first: its box, whether it overflows, and the room it may take.
  type Label = { el: HTMLElement; box: number; overflows: boolean; room: (whole: (el: HTMLElement) => number) => number; why: (room: number) => string };
  const labels: Label[] = [];
  const read = (el: HTMLElement, room: Label["room"], why: Label["why"]) =>
    labels.push({ el, box: el.getBoundingClientRect().width, overflows: el.scrollWidth > el.clientWidth, room, why });
  if (kind === "y") {
    for (const column of Array.from(document.querySelectorAll<HTMLElement>(`${selector} .vane-chart-y`))) {
      if (!shown(column)) continue;
      const chart = column.closest(".vane-chart")!.getBoundingClientRect().width;
      const own = getComputedStyle(column).maxWidth;
      const room = Math.min(own.endsWith("px") ? parseFloat(own) : Infinity, chart * 0.4);
      for (const el of Array.from(column.querySelectorAll<HTMLElement>(".vane-chart-tick"))) {
        if (shown(el)) read(el, () => room, (r) => `and the labels beside the plot may take ${px(r)}px`);
      }
    }
  } else if (kind === "x") {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(`${selector} .vane-chart-xlabel`))) {
      if ((el.textContent ?? "").length > 10 || !shown(el)) continue;
      read(el, () => Infinity, () => "and a name of 10 characters or fewer is shown whole or left out");
    }
  } else {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(`${selector} .vane-chart-list-label`))) {
      if (!shown(el)) continue;
      const row = el.parentElement!;
      const s = getComputedStyle(row);
      const others = Array.from(row.children).filter((c): c is HTMLElement => c !== el && getComputedStyle(c).position !== "absolute");
      const content = row.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
      const gap = parseFloat(s.columnGap) || 0;
      read(
        el,
        (whole) => content - others.reduce((sum, c) => sum + whole(c), 0) - gap * others.length,
        (r) => `and its row holds ${px(r)}px beside the value`,
      );
    }
  }

  // Then measure each text whole: a copy in the label's font, on one line, outside every chart.
  const FONT = ["font-family", "font-size", "font-weight", "font-style", "font-stretch", "font-variant-numeric", "font-variant-caps", "font-variant-ligatures",
    "font-variant-east-asian", "font-variant-position", "font-variant-alternates", "font-feature-settings", "font-variation-settings", "font-kerning",
    "font-optical-sizing", "font-synthesis", "letter-spacing", "word-spacing", "text-transform", "text-rendering", "padding-left", "padding-right", "direction", "unicode-bidi"];
  const host = document.createElement("div");
  host.style.cssText = "position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: visible; visibility: hidden; pointer-events: none;";
  const probes = new Map<HTMLElement, HTMLElement>();
  const probe = (el: HTMLElement) => {
    if (probes.has(el)) return;
    const copy = document.createElement("span");
    copy.textContent = el.textContent;
    const s = getComputedStyle(el);
    for (const prop of FONT) copy.style.setProperty(prop, s.getPropertyValue(prop));
    copy.style.setProperty("position", "absolute");
    copy.style.setProperty("white-space", "nowrap");
    host.append(copy);
    probes.set(el, copy);
  };
  for (const { el } of labels) {
    probe(el);
    if (kind === "list") for (const c of Array.from(el.parentElement!.children) as HTMLElement[]) if (c !== el) probe(c);
  }
  document.body.append(host);
  const sizes = new Map(Array.from(probes, ([el, copy]) => [el, copy.getBoundingClientRect().width]));
  host.remove();
  const whole = (el: HTMLElement) => sizes.get(el) ?? 0;

  const cut: string[] = [];
  for (const { el, box, overflows, room, why } of labels) {
    const full = whole(el);
    const r = room(whole);
    if ((full > box + 0.1 || overflows) && full <= r + 0.1) {
      cut.push(`${nameOf(el)} with ${width}: "${el.textContent}" is cut to ${px(box)}px of its ${px(full)}px, ${why(r)}`);
    }
  }
  return cut;
}
