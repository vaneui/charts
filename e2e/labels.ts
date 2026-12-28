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
  // Every label is read first, then every probe is put in and measured at once: one layout of the
  // page for all of them, where a probe put in and taken out per label laid the page out each time.
  const cut: { el: HTMLElement; text: string; width: number; probe: HTMLSpanElement }[] = [];
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(`${selector} :is(.vane-chart-xlabel, .vane-chart-tick)`))) {
    const s = getComputedStyle(el);
    if (s.display === "none" || el.offsetParent === null) continue;
    if (el.scrollWidth <= el.clientWidth + 1) continue;
    const text = el.textContent ?? "";
    const probe = document.createElement("span");
    probe.textContent = text.length > 3 ? `${text.slice(0, 3)}\u2026` : text;
    probe.style.cssText = `font-family: ${s.fontFamily}; font-size: ${s.fontSize}; font-weight: ${s.fontWeight}; letter-spacing: ${s.letterSpacing}; white-space: nowrap; position: absolute; visibility: hidden;`;
    cut.push({ el, text, width: el.clientWidth, probe });
  }
  const probes = document.createElement("div");
  probes.append(...cut.map((c) => c.probe));
  document.body.append(probes);
  for (const { el, text, width, probe } of cut) {
    const least = probe.getBoundingClientRect().width;
    if (width < least - 0.5) {
      stubs.push(`${el.closest("[data-testid]")?.getAttribute("data-testid")}: "${text}" cut to ${width}px, ${Math.ceil(least)}px needed for its first letters`);
    }
  }
  probes.remove();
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
 * What a reader cannot read under a chart that names one thing: one category, one date, or a time
 * axis whose span holds one round time. The axis shows one label, and the plot is all its own: the
 * label lies inside the plot, over its mark at `mark` px from the plot's left edge (its one bar or
 * point, or the point at its time), centred on it where the text fits centred inside the plot, and
 * otherwise starting or ending at an edge of the plot with the mark under it. Its name is whole
 * while the plot holds it; a longer one ends in an ellipsis and keeps at least its first three
 * letters. The text is measured as it is drawn: its own extent, within the label's box when it is
 * cut. Runs in the chart's root element (`locator.evaluate(findLoneLabelProblems, { mark, width })`).
 */
export function findLoneLabelProblems(root: Element, { mark, width }: { mark: number; width: string }) {
  const px = (v: number) => Math.round(v * 10) / 10;
  const at = `${root.getAttribute("data-testid")} with ${width}`;
  const plot = root.querySelector(".vane-chart-plot")!.getBoundingClientRect();
  const shown = Array.from(root.querySelectorAll<HTMLElement>(".vane-chart-xlabel")).filter((el) => {
    for (let e: Element | null = el; e && e !== root; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === "none" || s.visibility === "hidden") return false;
    }
    return el.getBoundingClientRect().width >= 1;
  });
  if (shown.length !== 1) return [`${at}: ${shown.length} labels show under the plot (${shown.map((el) => `"${el.textContent}"`).join(", ")}), not one`];
  const el = shown[0];
  const name = el.textContent ?? "";
  const s = getComputedStyle(el);
  const box = el.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(el);
  const text = range.getBoundingClientRect();
  const full = text.width;
  const cut = el.scrollWidth > el.clientWidth + 0.5 || full > box.width + 0.5;
  // what shows: the text, and of a cut one the part inside the label's box
  const left = (cut ? Math.max(text.left, box.left) : text.left) - plot.left;
  const right = (cut ? Math.min(text.right, box.right) : text.right) - plot.left;
  const drawn = right - left;
  const problems: string[] = [];
  if (left < -0.5 || right > plot.width + 0.5) problems.push(`${at}: "${name}" spans ${px(left)} to ${px(right)}px, past the ends of the ${px(plot.width)}px plot`);
  // the label's box, past its text too: a box that runs past the plot takes room beside the chart,
  // where a phone's page then scrolls sideways
  const from = box.left - plot.left;
  const to = box.right - plot.left;
  if (from < -0.5 || to > plot.width + 0.5) problems.push(`${at}: the box of "${name}" reaches ${px(from)} to ${px(to)}px, past the ends of the ${px(plot.width)}px plot`);
  if (full <= plot.width + 0.5) {
    if (cut) problems.push(`${at}: "${name}" is cut to ${px(drawn)}px of its ${px(full)}px, and the ${px(plot.width)}px plot holds it whole`);
  } else {
    if (s.textOverflow !== "ellipsis") problems.push(`${at}: "${name}" is cut with no ellipsis (text-overflow: ${s.textOverflow})`);
    const probe = document.createElement("span");
    probe.textContent = `${Array.from(name).slice(0, 3).join("")}\u2026`;
    probe.style.cssText = `font-family: ${s.fontFamily}; font-size: ${s.fontSize}; font-weight: ${s.fontWeight}; letter-spacing: ${s.letterSpacing}; white-space: nowrap; position: absolute; visibility: hidden;`;
    document.body.append(probe);
    const least = probe.getBoundingClientRect().width;
    probe.remove();
    if (drawn < least - 0.5) problems.push(`${at}: "${name}" is cut to ${px(drawn)}px, and its first three letters and an ellipsis take ${px(least)}px`);
  }
  const middle = (left + right) / 2;
  if (drawn <= 2 * Math.min(mark, plot.width - mark) + 1) {
    if (Math.abs(middle - mark) > 1) {
      problems.push(`${at}: "${name}" spans ${px(left)} to ${px(right)}px, centred at ${px(middle)}px, not on its mark at ${px(mark)}px of the ${px(plot.width)}px plot`);
    }
  } else if (!((left <= 0.5 || right >= plot.width - 0.5) && left <= mark + 0.5 && right >= mark - 0.5)) {
    problems.push(`${at}: "${name}" spans ${px(left)} to ${px(right)}px, too wide to centre on its mark at ${px(mark)}px, and not moved to an edge of the ${px(plot.width)}px plot over it`);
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

/**
 * Category charts that show fewer labels under the plot than fit there. A label fits where its
 * whole name, measured in the widest of `families` and `spare` times wider still, lies inside the
 * plot, `gap` px or more from its neighbours: centred on its category (its slot's middle, or its
 * point), or, for the first and the last category of bars and cells, starting or ending at the
 * plot's edge when it needs the room, as on a line's first and last points. The chart shows evenly
 * spaced labels from the first; every denser step (every label, or a smaller stride, without its
 * last label when that one has too little room) that fits and holds more labels than the chart
 * shows is reported. Where the chart puts a centred label is checked against the same places, so a
 * wrong model of the axis fails too. Runs in the page like `findLabelProblems`, on the charts
 * `categoryCharts` found.
 */
export function findTooFewLabels({ charts, families, spare, gap, width }: { charts: CategoryChart[]; families: string[]; spare: number; gap: number; width: string }) {
  const problems: string[] = [];
  const px = (v: number) => Math.round(v * 10) / 10;
  const ordinal = (k: number) => (k === 1 ? "every label" : `every ${k}${k === 2 ? "nd" : k === 3 ? "rd" : "th"}`);
  const FONT = ["font-size", "font-weight", "font-style", "font-stretch", "font-variant-numeric", "font-variant-caps", "font-variant-ligatures", "font-variant-east-asian",
    "font-feature-settings", "font-variation-settings", "font-kerning", "font-optical-sizing", "letter-spacing", "word-spacing", "text-transform", "text-rendering"];
  const host = document.createElement("div");
  host.style.cssText = "position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: visible; visibility: hidden; pointer-events: none;";

  // every name in every font, measured whole in the labels' own text style, all at once
  const probes = charts.map((chart) => {
    const root = document.querySelector(`[data-testid="${chart.id}"]`)!;
    const style = getComputedStyle(root.querySelector(".vane-chart-xlabel")!);
    return chart.names.map((name) =>
      families.map((family) => {
        const copy = document.createElement("span");
        copy.textContent = name;
        for (const prop of FONT) copy.style.setProperty(prop, style.getPropertyValue(prop));
        copy.style.setProperty("font-family", `"${family}", sans-serif`);
        copy.style.setProperty("position", "absolute");
        copy.style.setProperty("white-space", "nowrap");
        host.append(copy);
        return copy;
      }),
    );
  });
  document.body.append(host);
  const widths = probes.map((names) => names.map((copies) => Math.max(...copies.map((c) => c.getBoundingClientRect().width))));
  host.remove();

  charts.forEach((chart, c) => {
    const root = document.querySelector(`[data-testid="${chart.id}"]`)!;
    const axis = root.querySelector(".vane-chart-x")!.getBoundingClientRect();
    const plot = axis.width;
    const n = chart.names.length;
    const points = chart.kind === "points";
    const at = (i: number) => (points ? (n > 1 ? (i * plot) / (n - 1) : plot / 2) : ((i + 0.5) * plot) / n);
    const shown = Array.from(root.querySelectorAll<HTMLElement>(".vane-chart-xlabel")).filter((el) => {
      for (let e: Element | null = el; e && e !== root; e = e.parentElement) if (getComputedStyle(e).display === "none") return false;
      return el.getBoundingClientRect().width > 0;
    });
    const indexes = shown.map((el) => chart.names.indexOf(el.textContent ?? ""));

    // the model of the axis: a label away from the plot's edges is centred on its category
    shown.forEach((el, j) => {
      const r = el.getBoundingClientRect();
      const left = r.left - axis.left;
      const right = r.right - axis.left;
      if (left <= 0.5 || right >= plot - 0.5) return;
      const middle = (left + right) / 2;
      if (Math.abs(middle - at(indexes[j])) > 1.5) {
        problems.push(`${chart.id} with ${width}: "${el.textContent}" is centred at ${px(middle)}px, not on its category at ${px(at(indexes[j]))}px of the ${px(plot)}px axis`);
      }
    });

    const boxOf = (i: number): [number, number] => {
      const w = widths[c][i] * spare;
      if (points && n > 1 && i === 0) return [0, w];
      if (points && n > 1 && i === n - 1) return [plot - w, plot];
      let from = at(i) - w / 2;
      let to = at(i) + w / 2;
      if (!points && i === 0 && from < 0) [from, to] = [0, w];
      if (!points && i === n - 1 && to > plot) [from, to] = [plot - w, plot];
      return [from, to];
    };
    const fit = (list: number[]) =>
      list.every((i, j) => {
        const [from, to] = boxOf(i);
        return from >= -0.5 && to <= plot + 0.5 && (j === 0 || from - boxOf(list[j - 1])[1] >= gap);
      });
    const stride = indexes.length > 1 ? indexes[1] - indexes[0] : n;
    for (let step = 1; step < stride; step++) {
      const every: number[] = [];
      for (let i = 0; i < n; i += step) every.push(i);
      const fitting = fit(every) ? every : every.length > 1 && fit(every.slice(0, -1)) ? every.slice(0, -1) : null;
      if (!fitting || fitting.length <= shown.length) continue;
      problems.push(
        `${chart.id} with ${width}: the ${px(plot)}px axis shows ${shown.length} of ${n} labels (${shown.map((el) => el.textContent).join(", ")}), ` +
          `but ${ordinal(step)} fits, ${fitting.length} (${fitting.map((i) => chart.names[i]).join(", ")}), each ${Math.round((spare - 1) * 100)}% wider than in the widest font and ${gap}px apart`,
      );
      break;
    }
  });
  return problems;
}

/**
 * What an axis of more than 40 categories shows that it does not promise. The markup holds at most
 * 40 labels, so every set the axis shows comes from one densest set: every k-th category from the
 * first, for the smallest k whose set names at most 40 (with its last member or without it,
 * whichever names more and fits). A plot shows the set with the most labels it holds among that
 * set and its sub-sets of every 2k-th, 3k-th and so on from the first, each with and without its
 * last member. A set fits when every name, measured whole in every font of `families` and taken
 * `spare` times as wide as in the widest, sits `gap` px from its neighbours, a centred one 1px clear
 * of the plot's ends, the first and the last category's moved as far as the edges. Runs in the page
 * like `findTooFewLabels`.
 */
export function findOffPromise({ charts, families, spare, gap, width }: { charts: CategoryChart[]; families: string[]; spare: number; gap: number; width: string }) {
  const problems: string[] = [];
  const MOST = 40;
  const FONT = ["font-size", "font-weight", "font-style", "font-stretch", "font-variant-numeric", "font-variant-caps", "font-variant-ligatures", "font-variant-east-asian",
    "font-feature-settings", "font-variation-settings", "font-kerning", "font-optical-sizing", "letter-spacing", "word-spacing", "text-transform", "text-rendering"];
  const host = document.createElement("div");
  host.style.cssText = "position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: visible; visibility: hidden; pointer-events: none;";
  const probes = charts.map((chart) => {
    const root = document.querySelector(`[data-testid="${chart.id}"]`)!;
    const style = getComputedStyle(root.querySelector(".vane-chart-xlabel")!);
    return chart.names.map((name) =>
      families.map((family) => {
        const copy = document.createElement("span");
        copy.textContent = name;
        for (const prop of FONT) copy.style.setProperty(prop, style.getPropertyValue(prop));
        copy.style.setProperty("font-family", `"${family}", sans-serif`);
        copy.style.setProperty("position", "absolute");
        copy.style.setProperty("white-space", "nowrap");
        host.append(copy);
        return copy;
      }),
    );
  });
  document.body.append(host);
  const widths = probes.map((names) => names.map((copies) => Math.max(...copies.map((c) => c.getBoundingClientRect().width))));
  host.remove();

  charts.forEach((chart, c) => {
    const root = document.querySelector(`[data-testid="${chart.id}"]`)!;
    const plot = root.querySelector(".vane-chart-x")!.getBoundingClientRect().width;
    const n = chart.names.length;
    const name = `${chart.id} with ${width}`;
    if (n <= MOST) {
      problems.push(`${name}: ${n} categories, not more than ${MOST}`);
      return;
    }
    // the densest set and the step between its members
    let step = 1;
    let densest: number[] = [];
    for (; ; step++) {
      const every: number[] = [];
      for (let i = 0; i < n; i += step) every.push(i);
      if (every.length <= MOST) {
        densest = every;
        break;
      }
      if (every.length - 1 <= MOST) {
        densest = every.slice(0, -1);
        break;
      }
    }
    const sets: number[][] = [densest];
    for (let j = 2; ; j++) {
      const every = densest.filter((i) => i % (j * step) === 0);
      sets.push(every);
      if (every.length > 1) sets.push(every.slice(0, -1));
      else break;
    }
    const allowed = new Set([...sets, densest.slice(0, -1)].map((set) => set.join(",")));

    const points = chart.kind === "points";
    const at = (i: number) => (points ? (i * plot) / (n - 1) : ((i + 0.5) * plot) / n);
    const boxOf = (i: number): [number, number] => {
      const w = widths[c][i] * spare;
      if (i === 0) {
        const from = Math.max(0, at(i) - w / 2);
        return [from, from + w];
      }
      if (i === n - 1) {
        const to = Math.min(plot, at(i) + w / 2);
        return [to - w, to];
      }
      return [at(i) - w / 2, at(i) + w / 2];
    };
    const fits = (set: number[]) =>
      set.every((i, j) => {
        const [from, to] = boxOf(i);
        const edge = i === 0 || i === n - 1;
        if (edge ? from < -0.01 || to > plot + 0.01 : from < 1 || to > plot - 1) return false;
        return j === 0 || from - boxOf(set[j - 1])[1] >= gap;
      });

    const shown = Array.from(root.querySelectorAll<HTMLElement>(".vane-chart-xlabel")).filter((el) => {
      for (let e: Element | null = el; e && e !== root; e = e.parentElement) if (getComputedStyle(e).display === "none") return false;
      return el.getBoundingClientRect().width > 0;
    });
    const indexes = shown.map((el) => chart.names.indexOf(el.textContent ?? ""));
    const written = Array.from(root.querySelectorAll(".vane-chart-xlabel")).map((el) => chart.names.indexOf(el.textContent ?? ""));
    const outside = written.filter((i) => !densest.includes(i));
    if (outside.length) problems.push(`${name}: the markup names ${outside.map((i) => chart.names[i]).join(", ")}, outside the densest set (every ${step === 1 ? "category" : `${step}${step === 2 ? "nd" : step === 3 ? "rd" : "th"} category`} from ${chart.names[0]})`);
    if (!allowed.has(indexes.join(","))) problems.push(`${name}: the ${Math.round(plot)}px axis shows ${shown.map((el) => el.textContent).join(", ")}, none of the sets it promises`);
    const best = [...sets].sort((a, b) => b.length - a.length).find((set) => set.length > indexes.length && fits(set));
    if (best) {
      problems.push(
        `${name}: the ${Math.round(plot)}px axis shows ${indexes.length} of ${n} labels (${shown.map((el) => el.textContent).join(", ")}), ` +
          `but ${best.length} fit (${best.map((i) => chart.names[i]).join(", ")}), each ${Math.round((spare - 1) * 100)}% wider than in the widest font and ${gap}px apart`,
      );
    }
  });
  return problems;
}
