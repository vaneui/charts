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
