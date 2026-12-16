import {
  CHART_PROP_KEYS,
  appearanceColor,
  domProps,
  formatter,
  humanize,
  linePath,
  listNames,
  niceTicks,
  pick,
  runs,
  seriesColor,
  tickFormatter,
  toNumber,
  yOf,
} from "../core";

describe("pick", () => {
  it("returns the first set key of a category, in the category's order", () => {
    expect(pick({ lg: true }, ["xs", "sm", "md", "lg", "xl"], "md")).toBe("lg");
    expect(pick({ xl: true, xs: true }, ["xs", "sm", "md", "lg", "xl"], "md")).toBe("xs");
    expect(pick({ lg: false }, ["xs", "sm", "md", "lg", "xl"], "md")).toBe("md");
  });
});

describe("domProps", () => {
  it("keeps HTML attributes and drops every chart prop", () => {
    const out = domProps({ id: "c", "data-testid": "t", lg: true, success: true, noGrid: true, data: [], x: "m", format: {} });
    expect(out).toEqual({ id: "c", "data-testid": "t" });
  });
  it("knows every boolean prop name", () => {
    for (const key of ["xs", "xl", "accent", "info", "pill", "curveStep", "stacked", "horizontal", "dots", "monochrome", "noTooltip", "area", "bars"]) {
      expect(CHART_PROP_KEYS.has(key)).toBe(true);
    }
  });
});

describe("colours", () => {
  it("maps appearances to chart and text tokens", () => {
    expect(appearanceColor("accent")).toBe("var(--chart-1)");
    expect(appearanceColor("primary")).toBe("var(--color-text-primary)");
    expect(appearanceColor("danger")).toBe("var(--chart-danger)");
  });
  it("gives one series the appearance and more series palette slots in order", () => {
    expect(seriesColor(undefined, 0, 1, "success", false)).toBe("var(--chart-success)");
    expect(seriesColor(undefined, 0, 3, "accent", false)).toBe("var(--chart-1)");
    expect(seriesColor(undefined, 2, 3, "accent", false)).toBe("var(--chart-3)");
    expect(seriesColor(undefined, 9, 10, "accent", false)).toBe("var(--chart-2)");
  });
  it("lets a set colour win: a slot, an appearance or any CSS colour", () => {
    expect(seriesColor(5, 0, 3, "accent", false)).toBe("var(--chart-5)");
    expect(seriesColor("tertiary", 0, 3, "accent", false)).toBe("var(--color-text-tertiary)");
    expect(seriesColor("#123456", 0, 3, "accent", false)).toBe("#123456");
  });
  it("makes monochrome steps, strongest first, from the colour towards the text to a muted step, never towards transparent", () => {
    const strong = "color-mix(in oklab, var(--chart-1) 60%, var(--color-text-primary))";
    const faint = "color-mix(in oklab, var(--chart-1) 35%, var(--chart-muted))";
    expect(seriesColor(undefined, 0, 3, "accent", true)).toBe(`color-mix(in oklab, ${strong} 100%, ${faint})`);
    expect(seriesColor(undefined, 1, 3, "accent", true)).toBe(`color-mix(in oklab, ${strong} 50%, ${faint})`);
    expect(seriesColor(undefined, 2, 3, "accent", true)).toBe(`color-mix(in oklab, ${strong} 0%, ${faint})`);
    for (let i = 0; i < 5; i++) expect(seriesColor(undefined, i, 5, "danger", true)).not.toContain("transparent");
  });
});

describe("formats", () => {
  it("writes values with Intl options or a function, in en-US by default", () => {
    expect(formatter(undefined)(1234.567)).toBe("1,234.57");
    expect(formatter({ style: "currency", currency: "USD", maximumFractionDigits: 0 })(1200)).toBe("$1,200");
    expect(formatter((v) => `${v} pts`)(3)).toBe("3 pts");
    expect(formatter(undefined, "de-DE")(1234.5)).toBe("1.234,5");
  });
  it("makes axis labels compact from 10,000", () => {
    expect(tickFormatter(undefined, undefined, 60000)(60000)).toBe("60K");
    expect(tickFormatter(undefined, undefined, 9000)(9000)).toBe("9,000");
    expect(tickFormatter({ notation: "standard" }, undefined, 60000)(60000)).toBe("60,000");
  });
});

describe("niceTicks", () => {
  it("covers the range with round steps, top first", () => {
    expect(niceTicks(0, 55500, 5)).toEqual([60000, 40000, 20000, 0]);
    expect(niceTicks(0, 100, 5)).toEqual([100, 75, 50, 25, 0]);
    expect(niceTicks(-20, 45, 5)).toEqual([60, 40, 20, 0, -20]);
  });
  it("survives a flat or empty range", () => {
    expect(niceTicks(0, 0, 5)[0]).toBeGreaterThan(0);
    expect(niceTicks(50, 50, 5)).toContain(0);
    expect(niceTicks(Infinity, -Infinity, 5)).toEqual(niceTicks(0, 1, 5));
  });
  it("places values from the top", () => {
    const ticks = [100, 50, 0];
    expect(yOf(100, ticks)).toBe(0);
    expect(yOf(0, ticks)).toBe(100);
    expect(yOf(25, ticks)).toBe(75);
  });
});

describe("paths", () => {
  const points: [number, number][] = [
    [0, 80],
    [25, 20],
    [50, 20],
    [75, 60],
    [100, 10],
  ];
  it("draws linear, step and smooth curves", () => {
    expect(linePath(points.slice(0, 2), "curveLinear")).toBe("M0,80 L25,20");
    expect(linePath(points.slice(0, 2), "curveStep")).toBe("M0,80 H12.5 V20 H25");
    expect(linePath(points, "curveSmooth")).toMatch(/^M0,80 C/);
  });
  it("never overshoots: a flat run stays flat", () => {
    const d = linePath(points, "curveSmooth");
    // Between the two equal points (y 20) every control point sits at y 20.
    const segment = d.split(" C")[2];
    expect(segment.split(" ").map((p) => Number(p.split(",")[1]))).toEqual([20, 20, 20]);
  });
  it("splits the points at missing values", () => {
    const out = runs([1, 2, null, 4], (i) => i, (v) => v);
    expect(out.map((r) => r.indexes)).toEqual([[0, 1], [3]]);
  });
});

describe("helpers", () => {
  it("lists names the way a sentence does", () => {
    expect(listNames([])).toBe("");
    expect(listNames(["Visits"])).toBe("Visits");
    expect(listNames(["This year", "Last year"])).toBe("This year and Last year");
    expect(listNames(["A", "B", "C"])).toBe("A, B and C");
  });
  it("turns keys into words", () => {
    expect(humanize("newCustomers")).toBe("New customers");
    expect(humanize("net_revenue")).toBe("Net revenue");
  });
  it("reads only finite numbers", () => {
    expect(toNumber(3)).toBe(3);
    expect(toNumber("3")).toBeNull();
    expect(toNumber(NaN)).toBeNull();
    expect(toNumber(undefined)).toBeNull();
  });
});
