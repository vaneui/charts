/**
 * @jest-environment node
 */
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BarChart, Heatmap, LineChart } from "../index";

// The server lays the category labels out and the browser hydrates that markup, so both must give
// every label the same room. The room comes from the width of the label's letters, and any part of
// that estimate that asks the JavaScript engine about a character (a Unicode property in a regular
// expression, `normalize`, `toLowerCase`, `Intl.Segmenter`) answers from the engine's own Unicode
// tables, which differ between the server's Node and each browser: U+A7CB has a lower case form in
// Unicode 16 and none in 15.1, and U+10D69 and U+11F5A are combining marks in Unicode 16 and
// unassigned before it. With a fixed table of code points the room is the same everywhere. Here
// the labels are laid out with the engine's tables and with stand-ins that know no letter past
// ASCII: the markup must be the same, and no regular expression of the package may read a Unicode
// property (`\p{...}`) or fold case beyond ASCII (`iu`) while it renders.

const LABEL_SETS: Record<string, string[]> = {
  "letters with accents, precomposed and combined": ["Été", "Ça va", "Ångström", "Øre", "ÉCOLE", "ŁÓDŹ", "Straße", "Cafe\u0301", "Noe\u0308l"],
  "Greek and Cyrillic in both cases": ["Ωμέγα", "ΆΛΦΑ", "Ιούλ", "Жук", "ШАХТЫ", "мёд", "Їжак", "ЩЕБЕНЬ"],
  "letters and marks newer than some browsers' tables": ["\ua7cb\ua7cb", "a\u{10d69}b", "a\u{11f5a}b", "Ꞁ\ua7cbx", "\ua7ccz"],
  "vowel signs and marks of Indic and Thai scripts": ["का", "कि", "क\u0902", "জানু", "\u0e01\u0e34\u0e19", "கா"],
  "CJK, Hangul, symbols and emoji": ["日曜日", "한글", "→ up", "😀 ok", "★\ufe0f", "👩\u200d💻"],
};

const charts = (names: string[]): [string, ReactElement][] => {
  const rows = names.map((name, i) => ({ name, value: 10 + i }));
  const columns = names.map((name, i) => ({ key: `c${i}`, label: name }));
  const cells: Record<string, string | number>[] = [{ row: "A", ...Object.fromEntries(columns.map((c, i) => [c.key, i + 1])) }];
  return [
    ["BarChart", <BarChart key="bar" data={rows} x="name" />],
    ["LineChart", <LineChart key="line" data={rows} x="name" />],
    ["Heatmap", <Heatmap key="heatmap" data={cells} y="row" columns={columns} />],
  ];
};

/** Each category label of the markup: its text, its slot's point and rooms, and every attribute of the label but its class. */
function labelsOf(markup: string): string[] {
  return Array.from(
    markup.matchAll(/(?:<span class="vane-chart-xslot" style="([^"]*)">)?<span ([^>]*\bvane-chart-xlabel\b[^>]*)>([^<]*)/g),
    ([, slot, attributes, text]) => `${text}: ${slot ?? ""} ${attributes.replace(/class="[^"]*" ?/, "")}`,
  );
}

/** Changes `String.prototype[name]` while `run` runs. */
type StringMethod = "normalize" | "toLowerCase" | "toUpperCase" | "toLocaleLowerCase" | "toLocaleUpperCase";

/** Runs `run` with case mappings, normalization and grapheme segmentation that know nothing past ASCII. */
function withoutUnicodeTables<T>(run: () => T): T {
  const ascii = (lower: boolean) =>
    function (this: unknown) {
      const s = String(this);
      let out = "";
      for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        out += lower && c >= 65 && c <= 90 ? String.fromCharCode(c + 32) : !lower && c >= 97 && c <= 122 ? String.fromCharCode(c - 32) : s[i];
      }
      return out;
    };
  const fakes: Record<StringMethod, (this: unknown) => string> = {
    normalize(this: unknown) {
      return String(this);
    },
    toLowerCase: ascii(true),
    toUpperCase: ascii(false),
    toLocaleLowerCase: ascii(true),
    toLocaleUpperCase: ascii(false),
  };
  class CodePointSegmenter {
    segment(input: string) {
      const text = String(input);
      let index = 0;
      const segments = Array.from(text, (segment) => {
        const part = { segment, index, input: text };
        index += segment.length;
        return part;
      });
      return {
        [Symbol.iterator]: () => segments[Symbol.iterator](),
        containing: (at = 0) => segments.find((s) => at >= s.index && at < s.index + s.segment.length),
      };
    }
    resolvedOptions() {
      return { locale: "en", granularity: "grapheme" };
    }
  }
  const saved = new Map(Object.keys(fakes).map((name) => [name as StringMethod, Object.getOwnPropertyDescriptor(String.prototype, name)!]));
  const segmenter = Object.getOwnPropertyDescriptor(Intl, "Segmenter");
  try {
    for (const [name, fake] of Object.entries(fakes)) Object.defineProperty(String.prototype, name, { ...saved.get(name as StringMethod), value: fake });
    Object.defineProperty(Intl, "Segmenter", { configurable: true, writable: true, value: CodePointSegmenter });
    return run();
  } finally {
    for (const [name, descriptor] of saved) Object.defineProperty(String.prototype, name, descriptor);
    if (segmenter) Object.defineProperty(Intl, "Segmenter", segmenter);
  }
}

/** The regular expressions of the package (not of its dependencies) that read Unicode tables while `run` runs: a `\p{...}` property, or case folding past ASCII. */
function unicodeRegexesUsed(run: () => void): string[] {
  const exec = RegExp.prototype.exec;
  const used = new Set<string>();
  let busy = false;
  RegExp.prototype.exec = function (this: RegExp, input: string) {
    if (!busy) {
      busy = true;
      try {
        const { source, flags } = this;
        const reads = source.includes("\\p{") || source.includes("\\P{") || (flags.includes("i") && (flags.includes("u") || flags.includes("v")));
        if (reads) {
          // the first frame below this one that names a file: the code that ran the expression
          const frames = (new Error().stack ?? "").split("\n").slice(2);
          const caller = frames.find((line) => line.includes("/") && !line.includes("node:internal")) ?? "";
          if (!caller.includes("/node_modules/")) used.add(`/${source}/${flags} ${caller.trim().replace(`${process.cwd()}/`, "")}`);
        }
      } finally {
        busy = false;
      }
    }
    return exec.call(this, input);
  };
  try {
    run();
  } finally {
    RegExp.prototype.exec = exec;
  }
  return Array.from(used);
}

describe("category labels without the engine's Unicode tables", () => {
  for (const [what, names] of Object.entries(LABEL_SETS)) {
    describe(what, () => {
      it.each(charts(names))("%s gives every label the same room", (_, element) => {
        const real = renderToStaticMarkup(element);
        const fake = withoutUnicodeTables(() => renderToStaticMarkup(element));
        expect(labelsOf(real).length).toBeGreaterThan(0);
        expect(labelsOf(fake)).toEqual(labelsOf(real));
        expect(fake === real).toBe(true);
      });
    });
  }

  it("reads no Unicode property and folds no case past ASCII in a regular expression while it lays labels out", () => {
    const used = unicodeRegexesUsed(() => {
      for (const names of Object.values(LABEL_SETS)) for (const [, element] of charts(names)) renderToStaticMarkup(element);
    });
    expect(used).toEqual([]);
  });

  it("puts the engine's own methods back afterwards", () => {
    withoutUnicodeTables(() => expect("É".toLowerCase()).toBe("É"));
    expect("É".toLowerCase()).toBe("é");
    expect("e\u0301".normalize("NFC")).toBe("é");
    expect(unicodeRegexesUsed(() => /\p{L}/u.test("a"))).toEqual([expect.stringContaining("\\p{L}")]);
    expect(/\p{L}/u.exec("a")).not.toBeNull();
  });
});
