import type { Page } from "@playwright/test";
import { expect, test } from "./base";
import { lower } from "./lowering";

// The palette is declared as light-dark() pairs. An app whose bundler compiles light-dark() for
// browsers without it (Next.js by default, and lowered.html here) gets every pair as
// `var(--lightningcss-light, A) var(--lightningcss-dark, B)`, and only the rules that set
// color-scheme set those two variables: @vaneui/ui sets it on data-theme elements alone. Where no rule
// sets them (a page with no data-theme, a light <html>) the pair is "A B", no colour, and every mark
// that reads it drew nothing. Each place a page can put a chart is checked here: the palette has the
// values it declares for the scheme there, every mark has a colour, and on the compiled page every
// mark has the colour the same page draws with light-dark() as written.

/** The compiled page (see lowering.ts and fixtures/vite.config.ts). */
const LOWERED = "/lowered.html";
/** The page with the same stylesheets as written, whose colours the compiled page must draw. */
const REFERENCE: Record<string, string> = { [LOWERED]: "/tailwind.html" };

/** The values the palette declares, light and dark. */
const PALETTE: Record<string, [light: string, dark: string]> = {
  "--chart-1": ["#155dfc", "#2b7fff"],
  "--chart-2": ["#ff6900", "#f54900"],
  "--chart-3": ["#00bba7", "#009689"],
  "--chart-4": ["#fe9a00", "#e17100"],
  "--chart-5": ["#f6339a", "#f6339a"],
  "--chart-6": ["#00a63e", "#00a63e"],
  "--chart-7": ["#7f22fe", "#8e51ff"],
  "--chart-8": ["#e7000b", "#fb2c36"],
  "--chart-success": ["oklch(59.6% 0.145 163.225)", "oklch(69.6% 0.17 162.48)"],
  "--chart-danger": ["oklch(57.7% 0.245 27.325)", "oklch(63.7% 0.237 25.331)"],
  "--chart-warning": ["oklch(76.9% 0.188 70.08)", "oklch(76.9% 0.188 70.08)"],
  "--chart-info": ["oklch(60.9% 0.126 221.723)", "oklch(71.5% 0.143 215.221)"],
  "--chart-muted": ["oklch(66% 0 0)", "oklch(52% 0 0)"],
};
/** The tokens a seed replaces, left out of the palette check where seeds are set. */
const SEEDED = new Set(["--chart-1", "--chart-success", "--chart-danger", "--chart-warning", "--chart-info"]);
/** Dark and light seeds, so the lightness a chart gives each one differs between the schemes. */
const SEEDS = { accent: "#7c3aed", success: "#14532d", danger: "#fbcfe8", warning: "#fde047", info: "#0891b2" };
/** A chart root of each kind (.vane-chart, .vane-chart-spark, .vane-chart-gauge), whose tokens are read. */
const ROOTS = ["line", "spark", "gauge"];

/** Every mark kind that reads the palette, and the property it is painted with. */
const MARKS: [kind: string, selector: string, property: "background" | "stroke" | "stop-color"][] = [
  ["bars", ".vane-chart-bar", "background"],
  ["dimmed bars (highlight)", ".vane-chart-bar[data-dim]", "background"],
  ["segmented bar parts", ".vane-chart-split-part", "background"],
  ["bar list bars", ".vane-chart-list-bar", "background"],
  ["sparkline bars", ".vane-chart-spark-bar", "background"],
  ["heatmap cells", ".vane-chart-cell", "background"],
  ["heatmap scales", ".vane-chart-scale-bar", "background"],
  ["status tracker blocks", ".vane-chart-block", "background"],
  ["points", ".vane-chart-point", "background"],
  ["dots", ".vane-chart-dot", "background"],
  ["legend keys", ".vane-chart-key", "background"],
  ["shaded ranges", ".vane-chart-range", "background"],
  ["lines", ".vane-chart-line", "stroke"],
  ["donut parts", ".vane-chart-segment", "stroke"],
  ["gauge values", ".vane-chart-gauge-value", "stroke"],
  ["area fills", "linearGradient stop", "stop-color"],
];

type Place = {
  name: string;
  /** data-theme on <html> */
  root?: "light" | "dark" | "system";
  /** data-theme on every fixture card, an island around each chart: a @vaneui/ui scheme, or a theme of the app's own */
  island?: "light" | "dark" | "system" | "ocean";
  /** prefers-color-scheme (light when not given) */
  prefers?: "light" | "dark";
  print?: boolean;
  /** where the seeds are set */
  seed?: "root" | "wrapper";
  /** the app's own CSS, after the stylesheets (compiled with them on the compiled page) */
  app?: string;
  /** the scheme the charts draw in there */
  scheme: "light" | "dark";
};

const PLACES: Place[] = [
  { name: "a page with no data-theme", scheme: "light" },
  { name: "a page with no data-theme, on a system that prefers dark", prefers: "dark", scheme: "light" },
  { name: 'data-theme="light" on <html>', root: "light", scheme: "light" },
  { name: 'data-theme="dark" on <html>', root: "dark", scheme: "dark" },
  { name: 'data-theme="system" on <html>, on a system that prefers light', root: "system", prefers: "light", scheme: "light" },
  { name: 'data-theme="system" on <html>, on a system that prefers dark', root: "system", prefers: "dark", scheme: "dark" },
  { name: 'a data-theme="light" island in a dark page', root: "dark", island: "light", scheme: "light" },
  { name: 'a data-theme="dark" island in a data-theme="light" page', root: "light", island: "dark", scheme: "dark" },
  { name: 'a data-theme="dark" island in a page with no data-theme', island: "dark", scheme: "dark" },
  { name: 'a data-theme="system" island in a data-theme="light" page, on a system that prefers dark', root: "light", island: "system", prefers: "dark", scheme: "dark" },
  // The app's own CSS sets color-scheme where @vaneui/ui sets none: @vaneui/ui declares its dark
  // colours on its own data-theme values alone, so the cards there stay light, and the charts on them
  // draw the light palette too (checked below with the cards).
  { name: "a page with no data-theme whose own CSS sets color-scheme: light dark, on a system that prefers dark", app: ":root { color-scheme: light dark; }", prefers: "dark", scheme: "light" },
  { name: "a page with no data-theme whose own CSS sets color-scheme: dark", app: ":root { color-scheme: dark; }", scheme: "light" },
  { name: 'data-theme="light" on <html> whose own CSS sets color-scheme: light dark, on a system that prefers dark', root: "light", app: ":root { color-scheme: light dark; }", prefers: "dark", scheme: "light" },
  { name: 'a data-theme="ocean" island the app gives color-scheme: dark', island: "ocean", app: '[data-theme="ocean"] { color-scheme: dark; }', scheme: "light" },
  { name: "seeds on :root of a page with no data-theme", seed: "root", scheme: "light" },
  { name: 'seeds on a wrapper in a data-theme="light" page', root: "light", seed: "wrapper", scheme: "light" },
  { name: 'seeds on :root of a data-theme="dark" page', root: "dark", seed: "root", scheme: "dark" },
  // The light places below reach the light step of the seed pair, which is written apart from the plain
  // light step a page with no data-theme reads: they must draw the seeds as that page does (see below).
  { name: 'seeds on :root of a data-theme="dark" page, in a data-theme="light" island', root: "dark", island: "light", seed: "root", scheme: "light" },
  { name: 'seeds on :root of a data-theme="system" page, on a system that prefers light', root: "system", prefers: "light", seed: "root", scheme: "light" },
  { name: "seeds on :root of a page whose own CSS sets color-scheme: light dark, on a system that prefers dark", app: ":root { color-scheme: light dark; }", prefers: "dark", seed: "root", scheme: "light" },
  { name: 'a data-theme="dark" page in print', root: "dark", print: true, scheme: "light" },
];

/** The light page whose seeded tokens every other light place with seeds must match. */
const SEED_REFERENCE = PLACES.find((p) => p.seed && !p.root && !p.island && !p.app && !p.prefers)!;

/**
 * @vaneui/ui 1.15 sets color-scheme on data-theme="system", and 1.14 a light one on a dark page in
 * print. The installed @vaneui/ui may predate them; then the place gets the rule those versions
 * declare, compiled like the rest of the page, so the charts meet what an app on a current
 * @vaneui/ui has.
 */
const STAND_INS = {
  system: ':root[data-theme="system"], [data-theme="system"] { color-scheme: light dark; }',
  print: '@media print { :root[data-theme="dark"], [data-theme="dark"], :root[data-theme="system"], [data-theme="system"] { color-scheme: light; } }',
};

/** Opens a harness page and puts the charts in the place. */
async function load(page: Page, path: string, place: Place) {
  await page.emulateMedia({ media: "screen", colorScheme: place.prefers ?? "light", reducedMotion: "reduce" });
  await page.goto(path);
  await expect(page.locator(".vane-chart").first()).toBeVisible();
  await page.evaluate(
    ({ root, island, seed, seeds }) => {
      if (root) document.documentElement.dataset.theme = root;
      if (island) for (const card of Array.from(document.querySelectorAll<HTMLElement>("[data-fixture]"))) card.dataset.theme = island;
      const target = seed === "root" ? document.documentElement : seed === "wrapper" ? document.getElementById("root") : null;
      if (target) for (const [name, value] of Object.entries(seeds)) target.style.setProperty(`--seed-${name}`, value);
    },
    { root: place.root ?? null, island: place.island ?? null, seed: place.seed ?? null, seeds: SEEDS },
  );
  const scheme = (selector: string) => page.evaluate((s) => getComputedStyle(document.querySelector(s)!).colorScheme, selector);
  const standIns: string[] = [];
  const system = place.root === "system" ? "html" : place.island === "system" ? "[data-fixture]" : null;
  if (system && (await scheme(system)) !== "light dark") standIns.push(STAND_INS.system);
  if (place.print) {
    await page.emulateMedia({ media: "print" });
    if ((await scheme("html")) !== "light") standIns.push(STAND_INS.print);
  }
  // the app's own rules come with its stylesheet, through the same compiler on the compiled page
  for (const css of [...standIns, ...(place.app ? [place.app] : [])]) await page.addStyleTag({ content: path === LOWERED ? lower(css) : css });
}

/**
 * Reads the compiled page the way a browser without light-dark() reads it: rules under an @supports
 * that asks for light-dark() do not apply, a property written with light-dark() is dropped, and a
 * custom property that holds one is no colour.
 */
async function withoutLightDark(page: Page) {
  await page.evaluate(() => {
    const walk = (owner: CSSStyleSheet | CSSGroupingRule) => {
      for (let i = owner.cssRules.length - 1; i >= 0; i--) {
        const rule = owner.cssRules[i];
        if (rule instanceof CSSSupportsRule && rule.conditionText.includes("light-dark(")) {
          owner.deleteRule(i);
          continue;
        }
        if (rule instanceof CSSStyleRule) {
          const style = rule.style;
          for (let j = style.length - 1; j >= 0; j--) {
            const name = style[j];
            const value = style.getPropertyValue(name);
            if (!value.includes("light-dark(")) continue;
            if (name.startsWith("--")) style.setProperty(name, value.replace(/light-dark\(/g, "no-light-dark("), style.getPropertyPriority(name));
            else style.removeProperty(name);
          }
        }
        // grouping rules (@media, @layer, @scope, @supports) and nested style rules
        if ("cssRules" in rule) walk(rule as CSSGroupingRule);
      }
    };
    for (const sheet of Array.from(document.styleSheets)) walk(sheet);
  });
}

/** A colour as drawn over white and over black ([r, g, b, r, g, b]), or null for no colour. */
type Drawn = number[] | null;
type Mark = { kind: string; colors: Drawn[]; written: string[] };
type Token = { at: string; got: Drawn; want: Drawn; written: string };

/**
 * What the page draws: every mark of every chart, by chart, kind and place among them, with the
 * colours it is painted with; and the palette tokens in a chart root of each kind, with the values
 * the palette declares for the scheme.
 */
async function read(page: Page, scheme: "light" | "dark"): Promise<{ marks: Record<string, Mark>; tokens: Token[] }> {
  return page.evaluate(
    ({ kinds, roots, expected }) => {
      const canvas = document.createElement("canvas");
      canvas.width = 2;
      canvas.height = 1;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      const drawn = (color: string): number[] | null => {
        ctx.fillStyle = "#010203";
        ctx.fillStyle = color;
        if (ctx.fillStyle === "#010203") return null;
        const value = ctx.fillStyle;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 1, 1);
        ctx.fillStyle = "#000000";
        ctx.fillRect(1, 0, 1, 1);
        ctx.fillStyle = value;
        ctx.fillRect(0, 0, 2, 1);
        const d = ctx.getImageData(0, 0, 2, 1).data;
        return [d[0], d[1], d[2], d[4], d[5], d[6]];
      };
      // the colours of a gradient, outermost functions only
      const colorsIn = (value: string) => {
        const out: string[] = [];
        const re = /(?:rgba?|hsla?|hwb|oklab|oklch|lab|lch|color-mix|color)\(/g;
        for (let m = re.exec(value); m; m = re.exec(value)) {
          let depth = 0;
          let end = m.index + m[0].length - 1;
          for (; end < value.length; end++) {
            if (value[end] === "(") depth++;
            else if (value[end] === ")" && --depth === 0) break;
          }
          out.push(value.slice(m.index, end + 1));
          re.lastIndex = end + 1;
        }
        return out;
      };

      const marks: Record<string, { kind: string; colors: (number[] | null)[]; written: string[] }> = {};
      for (const [kind, selector, property] of kinds) {
        const seen: Record<string, number> = {};
        for (const el of Array.from(document.querySelectorAll(selector))) {
          const root = el.closest(".vane-chart, .vane-chart-spark, .vane-chart-gauge");
          if (!root || el.closest("table, .vane-chart-tip")) continue;
          const chart = root.closest("[data-testid]")?.getAttribute("data-testid") ?? "?";
          const n = (seen[chart] = (seen[chart] ?? -1) + 1);
          const s = getComputedStyle(el);
          const written = property === "background" ? [s.backgroundColor, ...colorsIn(s.backgroundImage)] : [s.getPropertyValue(property)];
          marks[`${chart} ${kind} ${n}`] = { kind, colors: written.map(drawn), written };
        }
      }

      // a probe per token in each root, all in place before the first read
      const probes = roots.flatMap((id) =>
        Object.keys(expected).map((name) => {
          const probe = document.createElement("span");
          probe.style.color = `var(${name})`;
          document.querySelector(`[data-testid="${id}"]`)!.append(probe);
          return { at: `${id} ${name}`, name, probe };
        }),
      );
      const tokens = probes.map(({ at, name, probe }) => {
        const written = getComputedStyle(probe).color;
        return { at, got: drawn(written), want: drawn(expected[name]), written };
      });
      for (const { probe } of probes) probe.remove();
      return { marks, tokens };
    },
    { kinds: MARKS, roots: ROOTS, expected: Object.fromEntries(Object.entries(PALETTE).map(([name, pair]) => [name, pair[scheme === "light" ? 0 : 1]])) },
  );
}

const near = (a: Drawn, b: Drawn, tolerance: number) => (a == null || b == null ? a === b : a.every((v, i) => Math.abs(v - b[i]) <= tolerance));

/** The tokens off the palette, one line each; the seeded ones are left out where seeds are set. */
const offPalette = (tokens: Token[], place: Place) =>
  tokens
    .filter((t) => !(place.seed && SEEDED.has(t.at.split(" ")[1])) && !near(t.got, t.want, 2))
    .map((t) => `${t.at}: ${t.written}, not rgb(${t.want?.slice(0, 3)})`);

/** Painted: some colour of it shows over white or over black; a gradient stop at its default black does not count. */
const painted = (m: Mark) => m.colors.some((c) => c != null && c.some((v, i) => (i < 3 ? v < 255 : v > 0)) && !(m.kind === "area fills" && c.every((v) => v === 0)));

/** The kinds of mark not found, and the marks with no colour (a count and the first few). */
function unpainted(marks: Record<string, Mark>) {
  const kinds = new Set(Object.values(marks).map((m) => m.kind));
  const bare = Object.entries(marks)
    .filter(([, m]) => !painted(m))
    .map(([at, m]) => `${at}: ${m.written.join(", ")}`);
  return { missingKinds: MARKS.map(([kind]) => kind).filter((kind) => !kinds.has(kind)), unpainted: bare.length, first: bare.slice(0, 12) };
}
const ALL_PAINTED = { missingKinds: [], unpainted: 0, first: [] };

for (const place of PLACES) {
  test.describe(place.name, () => {
    test(`the palette has its declared ${place.scheme} values`, async ({ page, harnessPage }) => {
      await load(page, harnessPage, place);
      expect(offPalette((await read(page, place.scheme)).tokens, place)).toEqual([]);
    });

    test("every mark of every chart has a colour", async ({ page, harnessPage }) => {
      await load(page, harnessPage, place);
      const { marks } = await read(page, place.scheme);
      expect(Object.keys(marks).length).toBeGreaterThan(500);
      expect(unpainted(marks)).toEqual(ALL_PAINTED);
    });

    test("every mark has the colour light-dark() as written draws", async ({ page, harnessPage }) => {
      test.skip(!REFERENCE[harnessPage], "only a compiled page has a page as written to match");
      await load(page, REFERENCE[harnessPage], place);
      const want = (await read(page, place.scheme)).marks;
      await load(page, harnessPage, place);
      const got = (await read(page, place.scheme)).marks;
      expect(Object.keys(got).sort()).toEqual(Object.keys(want).sort());
      const off = Object.entries(want)
        .filter(([at, w]) => w.colors.length !== got[at].colors.length || w.colors.some((c, i) => !near(c, got[at].colors[i], 3)))
        .map(([at, w]) => `${at}: ${got[at].written.join(", ")}, not ${w.written.join(", ")}`);
      expect({ off: off.length, of: Object.keys(want).length, first: off.slice(0, 12) }).toEqual({ off: 0, of: Object.keys(want).length, first: [] });
    });

    test("a browser without light-dark() draws the palette from the compiled stylesheet", async ({ page, harnessPage }) => {
      test.skip(harnessPage !== LOWERED, "only the compiled stylesheet is meant for a browser without light-dark()");
      await load(page, harnessPage, place);
      await withoutLightDark(page);
      const { marks, tokens } = await read(page, place.scheme);
      expect(offPalette(tokens, place)).toEqual([]);
      expect(unpainted(marks)).toEqual(ALL_PAINTED);
    });

    // Where the app sets the color-scheme, the scheme the charts must draw in is the one the
    // @vaneui/ui cards around them draw in: a chart that followed the app's color-scheme drew the dark
    // palette on a white card. Should @vaneui/ui start to follow it, this fails and the place changes.
    if (place.app) {
      test(`the cards around the charts are ${place.scheme}, as on a page with no data-theme`, async ({ page, harnessPage }) => {
        expect(place.scheme).toBe("light");
        await load(page, harnessPage, { name: "a page with no data-theme", seed: place.seed, scheme: "light" });
        const want = await cards(page);
        await load(page, harnessPage, place);
        expect(await cards(page)).toEqual(want);
      });
    }
  });
}

/** The background and text colour of every fixture card, by fixture, as drawn (r, g, b, a): the compiled page may write one colour another way. */
const cards = (page: Page) =>
  page.evaluate(() => {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgba = (color: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data].join(", ");
    };
    return Object.fromEntries(
      Array.from(document.querySelectorAll<HTMLElement>("[data-fixture]")).map((card) => {
        const s = getComputedStyle(card);
        return [card.dataset.fixture, `background ${rgba(s.backgroundColor)}, text ${rgba(s.color)}`];
      }),
    );
  });

// A seed's light step is written twice: as a plain colour on the chart roots (a page with no
// data-theme, a light <html>) and as the light side of the seed's light-dark() pair (a light island,
// a light system). The palette is checked against the values it declares, but a seed's colour is
// derived from the seed, so the light places with seeds are held to the page with no data-theme.
test.describe("a seed's light step", () => {
  test("every light place with seeds draws each seed as a page with no data-theme does", async ({ page, harnessPage }) => {
    const seeded = async (place: Place) => {
      await load(page, harnessPage, place);
      return (await read(page, "light")).tokens.filter((t) => SEEDED.has(t.at.split(" ")[1]));
    };
    const want = await seeded(SEED_REFERENCE);
    // the seeds are there: each seeded token is off the palette it replaces
    expect(want.filter((t) => near(t.got, t.want, 0)).map((t) => `${t.at}: ${t.written}`)).toEqual([]);
    const places = PLACES.filter((p) => p.seed && p.scheme === "light" && p !== SEED_REFERENCE);
    // a light island, a light system and a color-scheme of the app's own are among them
    expect([places.some((p) => p.island === "light"), places.some((p) => p.root === "system"), places.some((p) => !!p.app)]).toEqual([true, true, true]);
    const off: string[] = [];
    for (const place of places) {
      const got = await seeded(place);
      got.forEach((t, i) => {
        if (t.at !== want[i].at || !near(t.got, want[i].got, 0)) off.push(`${place.name}, ${t.at}: ${t.written}, not ${want[i].written}`);
      });
    }
    expect(off).toEqual([]);
  });
});
