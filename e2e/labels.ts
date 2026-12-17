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
      for (const rect of Array.from(range.getClientRects())) {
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
