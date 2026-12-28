import { readFileSync } from "node:fs";
import { join } from "node:path";

// The rules of src/charts.css and the CSS math in their values, read so a test can lay out what the
// stylesheet lays out without a browser (jsdom has no layout). Only what the tests need: style rules
// and the at-rules around them, and math of lengths in px and percent and plain numbers (`calc()`,
// `min()`, `max()`, `clamp()`, `var()`, `+ - * /`). Anything else throws, so a stylesheet that
// starts to use it fails the tests that read it instead of being read wrong.

/** The text of src/charts.css. */
export const CHARTS_CSS = readFileSync(join(__dirname, "../charts.css"), "utf8");

export interface CssDeclaration {
  property: string;
  /** Its value, trimmed, without `!important` */
  value: string;
  important: boolean;
}

export interface CssRule {
  /** Its selectors, each trimmed, with every run of white space as one space */
  selectors: string[];
  declarations: CssDeclaration[];
  /** The preludes of the rules it sits in (`@container ...`, `@media ...`), outermost first */
  within: string[];
  /** Its place among the rules, in the order they are written */
  order: number;
}

/** Splits `text` at `separator` where it stands outside brackets and quotes. */
function splitTop(text: string, separator: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote = "";
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === separator && depth === 0) {
      out.push(text.slice(start, i));
      start = i + 1;
    }
  }
  out.push(text.slice(start));
  return out;
}

/** Every style rule of a stylesheet, with the at-rules around it, in the order they are written. */
export function cssRules(css: string): CssRule[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules: (CssRule & { open: number })[] = [];
  /** The index of the `}` that closes the block opened at `open`. */
  const closeOf = (open: number) => {
    let depth = 0;
    let quote = "";
    for (let i = open; i < text.length; i++) {
      const c = text[i];
      if (quote) {
        if (c === "\\") i++;
        else if (c === quote) quote = "";
      } else if (c === '"' || c === "'") quote = c;
      else if (c === "{") depth++;
      else if (c === "}" && --depth === 0) return i;
    }
    throw new Error(`charts.css: the block at character ${open} is never closed`);
  };
  const walk = (from: number, to: number, within: string[], open = -1) => {
    // the declarations of this block (outside the blocks inside it), and the blocks inside it
    let own = "";
    let start = from;
    let quote = "";
    for (let i = from; i < to; i++) {
      const c = text[i];
      if (quote) {
        if (c === "\\") i++;
        else if (c === quote) quote = "";
        continue;
      }
      if (c === '"' || c === "'") quote = c;
      else if (c === ";") {
        own += text.slice(start, i + 1);
        start = i + 1;
      } else if (c === "{") {
        const close = closeOf(i);
        const prelude = text.slice(start, i).trim().replace(/\s+/g, " ");
        walk(i + 1, close, [...within, prelude], i);
        start = close + 1;
        i = close;
      }
    }
    own += text.slice(start, to);
    if (!within.length) return;
    const prelude = within[within.length - 1];
    if (prelude.startsWith("@")) return;
    const declarations: CssDeclaration[] = [];
    for (const part of splitTop(own, ";")) {
      const colon = part.indexOf(":");
      if (!part.trim()) continue;
      if (colon < 0) throw new Error(`charts.css: "${part.trim()}" in ${prelude} is no declaration`);
      const raw = part.slice(colon + 1).trim();
      const important = /!\s*important$/i.test(raw);
      declarations.push({ property: part.slice(0, colon).trim(), value: raw.replace(/!\s*important$/i, "").trim(), important });
    }
    rules.push({ selectors: splitTop(prelude, ",").map((s) => s.trim().replace(/\s+/g, " ")), declarations, within: within.slice(0, -1), order: 0, open });
  };
  walk(0, text.length, []);
  // a rule is read when its block ends, after the rules nested in it: put them in the order their blocks open
  return rules.sort((a, b) => a.open - b.open).map(({ open: _, ...rule }, order) => ({ ...rule, order }));
}

/** The style rules of src/charts.css. */
export const CHARTS_RULES = cssRules(CHARTS_CSS);

// CSS math

export type MathNode =
  | { kind: "number"; value: number; unit: "" | "px" | "%" }
  | { kind: "operation"; op: "+" | "-" | "*" | "/"; a: MathNode; b: MathNode }
  | { kind: "function"; name: "calc" | "min" | "max" | "clamp"; args: MathNode[] }
  | { kind: "var"; name: string; fallback?: MathNode };

type Token = { kind: "number"; value: number; unit: string } | { kind: "ident"; value: string } | { kind: "function"; value: string } | { kind: "delim"; value: string };

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const rest = src.slice(i);
    const space = /^\s+/.exec(rest);
    if (space) {
      i += space[0].length;
      continue;
    }
    // a sign belongs to the number right after it, as CSS reads it: `a - b` needs the spaces
    const number = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?(%|[a-z]+)?/i.exec(rest);
    if (number) {
      tokens.push({ kind: "number", value: parseFloat(number[0]), unit: (number[1] ?? "").toLowerCase() });
      i += number[0].length;
      continue;
    }
    const ident = /^-?-?[a-z_][\w-]*/i.exec(rest);
    if (ident) {
      const fn = src[i + ident[0].length] === "(";
      tokens.push({ kind: fn ? "function" : "ident", value: ident[0] });
      i += ident[0].length + (fn ? 1 : 0);
      continue;
    }
    if ("()+-*/,".includes(src[i])) {
      tokens.push({ kind: "delim", value: src[i] });
      i++;
      continue;
    }
    throw new Error(`CSS math: cannot read "${rest.slice(0, 20)}" in "${src}"`);
  }
  return tokens;
}

/** Reads CSS math: a number, a length, or a math function, as written in a declaration's value. */
export function parseMath(src: string): MathNode {
  const tokens = tokenize(src);
  let at = 0;
  const fail = (why: string): never => {
    throw new Error(`CSS math: ${why} in "${src}"`);
  };
  const peek = () => tokens[at];
  const delim = (value: string) => {
    const t = tokens[at];
    if (t?.kind === "delim" && t.value === value) {
      at++;
      return true;
    }
    return false;
  };
  const expect = (value: string) => delim(value) || fail(`"${value}" expected`);
  const sum = (): MathNode => {
    let node = product();
    for (;;) {
      if (delim("+")) node = { kind: "operation", op: "+", a: node, b: product() };
      else if (delim("-")) node = { kind: "operation", op: "-", a: node, b: product() };
      else return node;
    }
  };
  const product = (): MathNode => {
    let node = term();
    for (;;) {
      if (delim("*")) node = { kind: "operation", op: "*", a: node, b: term() };
      else if (delim("/")) node = { kind: "operation", op: "/", a: node, b: term() };
      else return node;
    }
  };
  const term = (): MathNode => {
    const t = peek();
    if (!t) return fail("a value expected at the end");
    at++;
    if (t.kind === "number") {
      if (t.unit !== "" && t.unit !== "px" && t.unit !== "%") fail(`the unit "${t.unit}" is not read`);
      return { kind: "number", value: t.value, unit: t.unit as "" | "px" | "%" };
    }
    if (t.kind === "delim" && t.value === "(") {
      const inner = sum();
      expect(")");
      return inner;
    }
    if (t.kind === "function") {
      const name = t.value.toLowerCase();
      if (name === "var") {
        const id = tokens[at++];
        if (id?.kind !== "ident" || !id.value.startsWith("--")) fail("a custom property expected in var()");
        const fallback = delim(",") ? sum() : undefined;
        expect(")");
        return { kind: "var", name: (id as { value: string }).value, fallback };
      }
      if (name !== "calc" && name !== "min" && name !== "max" && name !== "clamp") return fail(`the function ${name}() is not read`);
      const args = [sum()];
      while (delim(",")) args.push(sum());
      expect(")");
      if (name === "calc" && args.length !== 1) fail("calc() takes one value");
      if (name === "clamp" && args.length !== 3) fail("clamp() takes three values");
      return { kind: "function", name, args };
    }
    return fail(`"${t.value}" is not a value`);
  };
  const node = sum();
  if (at < tokens.length) fail(`"${(tokens[at] as { value: unknown }).value}" after the value`);
  return node;
}

/** CSS math made into a function: of what 100% is (`basis`, in px), and of the custom properties it reads from where it is used (`values`, a number or a length in px each). */
export interface CompiledMath {
  /** Whether it comes to a length (in px), or to a plain number */
  length: boolean;
  run(basis: number, values: Readonly<Record<string, number>>): number;
}

/**
 * Makes CSS math into a function. `given` names the custom properties it may read from outside, a
 * number or a length each; `declared` holds the custom properties declared where it is used, whose
 * own math is worked out there too (as `var()` does). Math CSS would reject (a length times a
 * length, a number added to a length) throws, and so does a custom property with no value.
 */
export function compileMath(src: string, given: Readonly<Record<string, "number" | "length">>, declared: ReadonlyMap<string, string> = new Map()): CompiledMath {
  const gen = (node: MathNode, depth: number): { code: string; length: boolean } => {
    if (depth > 50) throw new Error(`CSS math: custom properties that read each other in "${src}"`);
    switch (node.kind) {
      case "number":
        return node.unit === "%" ? { code: `(${node.value} * basis / 100)`, length: true } : { code: `(${node.value})`, length: node.unit === "px" };
      case "var": {
        const own = declared.get(node.name);
        if (own !== undefined) return gen(parseMath(own), depth + 1);
        const kind = given[node.name];
        if (kind) return { code: `values[${JSON.stringify(node.name)}]`, length: kind === "length" };
        if (node.fallback) return gen(node.fallback, depth + 1);
        throw new Error(`CSS math: ${node.name} has no value in "${src}"`);
      }
      case "operation": {
        const a = gen(node.a, depth);
        const b = gen(node.b, depth);
        if ((node.op === "+" || node.op === "-") && a.length !== b.length) throw new Error(`CSS math: a number added to a length in "${src}"`);
        if (node.op === "*" && a.length && b.length) throw new Error(`CSS math: a length times a length in "${src}"`);
        if (node.op === "/" && b.length) throw new Error(`CSS math: a value divided by a length in "${src}"`);
        return { code: `(${a.code} ${node.op} ${b.code})`, length: node.op === "*" ? a.length || b.length : a.length };
      }
      case "function": {
        const args = node.args.map((arg) => gen(arg, depth));
        if (args.some((arg) => arg.length !== args[0].length)) throw new Error(`CSS math: ${node.name}() of numbers and lengths in "${src}"`);
        const code = args.map((arg) => arg.code);
        const length = args[0].length;
        if (node.name === "calc") return args[0];
        if (node.name === "clamp") return { code: `Math.max(${code[0]}, Math.min(${code[1]}, ${code[2]}))`, length };
        return { code: `Math.${node.name}(${code.join(", ")})`, length };
      }
    }
  };
  const { code, length } = gen(parseMath(src), 0);
  return { length, run: new Function("basis", "values", `return ${code};`) as CompiledMath["run"] };
}

/** Like `compileMath`, for a length: math that comes to a length, or a plain 0. */
export function compileLength(src: string, given: Readonly<Record<string, "number" | "length">>, declared?: ReadonlyMap<string, string>): CompiledMath["run"] {
  const math = compileMath(src, given, declared);
  if (!math.length && math.run(100, new Proxy({}, { get: () => 1 })) !== 0) throw new Error(`CSS math: "${src}" is a number where a length is read`);
  return math.run;
}
