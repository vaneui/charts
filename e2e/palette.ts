import { readFileSync } from "node:fs";

// The palette as charts.css declares it, for the checks that hold the charts to it whatever it
// declares (light-dark.spec.ts, render.spec.ts): a change of palette needs no change in a test.

/** The value of each palette token, and the variable of charts.css it is declared in. */
const DECLARED_IN: Record<string, string> = {
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`--chart-${n}`, `--vane-chart-c${n}`])),
  "--chart-success": "--vane-chart-success",
  "--chart-danger": "--vane-chart-danger",
  "--chart-warning": "--vane-chart-warning",
  "--chart-info": "--vane-chart-info",
  "--chart-muted": "--vane-chart-muted",
};

/** The arguments of `fn(...)` when the value is that call, split at its top-level commas. */
function argsOf(value: string, fn: string): string[] | null {
  if (!value.startsWith(`${fn}(`) || !value.endsWith(")")) return null;
  const inner = value.slice(fn.length + 1, -1);
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === "(") depth++;
    else if (inner[i] === ")") depth--;
    else if (inner[i] === "," && depth === 0) {
      out.push(inner.slice(start, i).trim());
      start = i + 1;
    }
  }
  return [...out, inner.slice(start).trim()];
}

/**
 * The values the palette declares, light and dark, read from the stylesheet the fixtures load (the
 * published one is built from it): the light step is the plain value on the chart roots, the dark
 * step the second half of the light-dark() pair in the rule for the data-theme elements that set
 * color-scheme (a colour with no pair there keeps its light step), each without the seed it gives
 * way to. Read from the stylesheet so that a change of palette needs no change here: these checks
 * ask that every place draws what the palette declares, whatever it declares.
 */
export function declaredPalette(css: string): Record<string, [light: string, dark: string]> {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const declarations = (rule: RegExp, what: string) => {
    const m = rule.exec(text);
    if (!m) throw new Error(`charts.css has no ${what}`);
    return Object.fromEntries(Array.from(m[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g), ([, name, value]) => [name, value.trim()]));
  };
  // var(--vane-chart-seed-x, V) is V where no seed is set
  const unseeded = (value: string) => {
    const args = argsOf(value, "var");
    return args && args[0].startsWith("--vane-chart-seed-") ? args.slice(1).join(", ") : value;
  };
  const plain = declarations(/^\.vane-chart,\s*\.vane-chart-spark,\s*\.vane-chart-gauge\s*\{([^}]*)\}/m, "rule on the chart roots");
  const pairs = declarations(/^:where\(\[data-theme="dark"\][^{]*\{([^}]*)\}/m, "rule for the data-theme elements");
  return Object.fromEntries(
    Object.entries(DECLARED_IN).map(([token, name]) => {
      if (!plain[name]) throw new Error(`charts.css declares no ${name} on the chart roots`);
      const light = unseeded(plain[name]);
      const pair = pairs[name] ? unseeded(pairs[name]) : light;
      return [token, [light, argsOf(pair, "light-dark")?.[1] ?? pair]];
    }),
  );
}

/** The values the palette declares, light and dark. */
export const PALETTE = declaredPalette(readFileSync(new URL("../src/charts.css", import.meta.url), "utf8"));
