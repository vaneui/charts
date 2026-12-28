import type { Page } from "@playwright/test";
import { expect, rgbOf, test } from "./base";
import { lower } from "./lowering";
import { PALETTE } from "./palette";
import { FIXTURE_PAGES, search } from "./sections";

// The palette is declared as light-dark() pairs. An app whose bundler compiles light-dark() for
// browsers without it (Next.js by default, and lowered.html here) gets each pair as
// `var(--lightningcss-light, A) var(--lightningcss-dark, B)`, except the seed pairs inside
// `@supports (color: light-dark(...))`, which it leaves as written (the browsers it compiles for
// skip that block); and only the rules that set color-scheme set those two variables: @vaneui/ui
// sets it on data-theme elements alone. Where no rule sets them (a page with no data-theme, a light
// <html>) the pair is "A B", no colour, and every mark that reads it drew nothing. Each place a page
// can put a chart is checked here, in the page itself, in a shadow root and with a data-theme on the
// chart itself: the palette has the values it declares for the scheme there, every mark has a colour,
// and on the compiled page every mark has the colour the same page draws with light-dark() as written.

/** The compiled page (see lowering.ts and fixtures/vite.config.ts). */
const LOWERED = "/lowered.html";
/** The page with the same stylesheets as written, whose colours the compiled page must draw. */
const REFERENCE: Record<string, string> = { [LOWERED]: "/tailwind.html" };

/** The tokens a seed replaces, left out of the palette check where seeds are set. */
const SEEDED = new Set(["--chart-1", "--chart-success", "--chart-danger", "--chart-warning", "--chart-info"]);
/** Dark and light seeds, so the lightness a chart gives each one differs between the schemes. */
const SEEDS = { accent: "#7c3aed", success: "#14532d", danger: "#fbcfe8", warning: "#fde047", info: "#0891b2" };
/**
 * Seeds all far lighter than the light step's cap (OKLCH lightness 0.6): pale violet, green, red,
 * yellow and cyan, each at 0.8 or more. The light step changes every one of them, so a light step
 * written with another cap shows on each seed, where a seed darker than the cap (the accent and
 * success above) is drawn as given under any cap.
 */
const LIGHT_SEEDS = { accent: "#c4b5fd", success: "#86efac", danger: "#fca5a5", warning: "#fde047", info: "#67e8f9" };
/** The seed each seeded token follows. */
const SEED_OF: Record<string, keyof typeof SEEDS> = {
  "--chart-1": "accent",
  "--chart-success": "success",
  "--chart-danger": "danger",
  "--chart-warning": "warning",
  "--chart-info": "info",
};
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
  /**
   * the fixture cards in a shadow root that adopts the page's stylesheets (on the compiled page the
   * compiled ones), as in an app that renders its charts in a web component, on a host with this
   * data-theme ("none": a host with no data-theme)
   */
  shadow?: "light" | "dark" | "system" | "none";
  /**
   * data-theme on every chart root itself (.vane-chart, .vane-chart-spark, .vane-chart-gauge) and on
   * nothing around it, as `<LineChart data-theme="dark">` renders: a chart passes the attributes it
   * does not read to its root, as it does the fixtures' data-testid
   */
  chart?: "light" | "dark" | "system";
  /**
   * for a shadow place: the place in the page itself whose @vaneui/ui cards the cards in the shadow
   * tree draw as; for a chart place: the place with the same data-theme around the charts instead (on
   * <html>, or on the cards where the page has a data-theme of its own), whose charts these draw as
   */
  like?: string;
  /** for a shadow place: the background the cards there paint instead of the one in `like`, a known gap of @vaneui/ui */
  cardsGap?: string;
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
  // A stylesheet in a shadow root sees the page around the host only through :host(), so a chart in a
  // shadow tree draws in the scheme of its host's data-theme, as the @vaneui/ui cards in it do (checked
  // below with the cards).
  { name: 'a shadow root on a data-theme="dark" host, in a page with no data-theme', shadow: "dark", like: 'data-theme="dark" on <html>', scheme: "dark" },
  { name: 'a shadow root on a data-theme="light" host, in a dark page', root: "dark", shadow: "light", like: 'a data-theme="light" island in a dark page', scheme: "light" },
  { name: 'a shadow root on a data-theme="system" host, in a page with no data-theme, on a system that prefers dark', shadow: "system", prefers: "dark", like: 'data-theme="system" on <html>, on a system that prefers dark', scheme: "dark" },
  // With no data-theme on the host, the @vaneui/ui tokens in the shadow tree are the light ones it
  // declares on :host, whatever the page around it, and the charts there draw the light palette too.
  // All but one: --color-bg-raised, which @vaneui/ui declares in its dark rule alone and unsets only
  // on a light data-theme, comes through the host from the dark page, so the cards there paint the
  // dark raised step (neutral-900) under the light scheme's text. A known gap of @vaneui/ui, pinned at
  // its measured value. The charts there draw a light page's palette, ink and grid, all but
  // --chart-surface: it reads --color-bg-raised, so it follows the card's dark background, and the
  // rings it draws around dots and points and the halo behind reference line labels match the card
  // (checked below).
  { name: "a shadow root on a host with no data-theme, in a dark page", root: "dark", shadow: "none", like: "a page with no data-theme", cardsGap: "background 23, 23, 23, 255", scheme: "light" },
  { name: 'seeds on :root of a data-theme="dark" page, in a shadow root on a data-theme="light" host', root: "dark", shadow: "light", seed: "root", like: 'seeds on :root of a data-theme="dark" page, in a data-theme="light" island', scheme: "light" },
  // A data-theme on a chart itself (`<LineChart data-theme="dark">`) is the app asking for that chart
  // in that scheme. @vaneui/ui gives every element with a data-theme its scheme and tokens, the chart
  // root too, and nothing around it: the cards there carry no data-theme and draw as in the same place
  // without it, while each chart draws as with that data-theme around it (the place named by `like`):
  // its palette, its ink, grid and surface, and its seeds (checked below with the cards). The rules that
  // match a chart inside a data-theme do not match these: without one for the chart root itself, the
  // charts on a page with no data-theme draw the light palette under the dark ink, and a light page's
  // seeds where a chart in a dark page draws the dark ones.
  { name: 'data-theme="dark" on the charts of a page with no data-theme', chart: "dark", like: 'data-theme="dark" on <html>', scheme: "dark" },
  { name: 'data-theme="system" on the charts of a page with no data-theme, on a system that prefers dark', chart: "system", prefers: "dark", like: 'data-theme="system" on <html>, on a system that prefers dark', scheme: "dark" },
  { name: 'data-theme="light" on the charts of a dark page', root: "dark", chart: "light", like: 'a data-theme="light" island in a dark page', scheme: "light" },
  { name: 'seeds on :root of a page with no data-theme, on data-theme="dark" charts', chart: "dark", seed: "root", like: 'seeds on :root of a data-theme="dark" page', scheme: "dark" },
];

/** The light page whose seeded tokens every other light place with seeds must match. */
const SEED_REFERENCE = PLACES.find((p) => p.seed && !p.root && !p.island && !p.app && !p.prefers && !p.shadow && !p.chart)!;

/**
 * @vaneui/ui 1.15 sets color-scheme on data-theme="system" (and on a :host with it), and 1.14 a
 * light one on a dark page in print. The installed @vaneui/ui may predate them; then the place gets
 * the rule those versions declare, compiled like the rest of the page, so the charts meet what an
 * app on a current @vaneui/ui has.
 */
const STAND_INS = {
  system: ':root[data-theme="system"], [data-theme="system"] { color-scheme: light dark; }',
  host: ':host([data-theme="system"]) { color-scheme: light dark; }',
  print: '@media print { :root[data-theme="dark"], [data-theme="dark"], :root[data-theme="system"], [data-theme="system"] { color-scheme: light; } }',
};

/**
 * Moves the fixtures into a shadow root, as an app that renders its charts in a web component does.
 * The shadow root adopts each of the page's stylesheets as the page has it (on the compiled page,
 * compiled), and the host takes the data-theme. Returns the charts left in the page and in the
 * shadow tree.
 */
const intoShadowRoot = (page: Page, theme: NonNullable<Place["shadow"]>) =>
  page.evaluate(async (theme) => {
    const root = document.getElementById("root")!;
    const host = document.createElement("div");
    host.setAttribute("data-shadow-host", "");
    if (theme !== "none") host.dataset.theme = theme;
    const shadow = host.attachShadow({ mode: "open" });
    shadow.adoptedStyleSheets = await Promise.all(
      Array.from(document.styleSheets, async (s) => {
        const sheet = new CSSStyleSheet({ baseURL: s.href ?? document.baseURI });
        await sheet.replace(s.href ? await (await fetch(s.href)).text() : (s.ownerNode?.textContent ?? ""));
        return sheet;
      }),
    );
    root.replaceWith(host);
    shadow.append(root);
    return { page: document.querySelectorAll(".vane-chart").length, shadow: shadow.querySelectorAll(".vane-chart").length };
  }, theme);

/** The app's own CSS, added to the page and, as a page's stylesheet, to the shadow root that adopts them. */
const addCss = async (page: Page, css: string) => {
  await page.addStyleTag({ content: css });
  await page.evaluate((text) => {
    const shadow = document.querySelector("[data-shadow-host]")?.shadowRoot;
    if (!shadow) return;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, sheet];
  }, css);
};

/**
 * Opens a harness page with the fixtures `query` draws (e2e/sections.ts) and puts the charts in the
 * place, with the seeds given where it sets them. Returns how many chart roots took a data-theme of
 * their own, and how many of those carry no data-testid.
 */
async function loadPage(page: Page, path: string, place: Place, seeds: Record<string, string>, query: string) {
  await page.emulateMedia({ media: "screen", colorScheme: place.prefers ?? "light", reducedMotion: "reduce" });
  await page.goto(`${path}${search(query)}`);
  await expect(page.locator(".vane-chart").first()).toBeVisible();
  if (place.shadow) {
    const charts = await intoShadowRoot(page, place.shadow);
    expect(charts.page).toBe(0);
    expect(charts.shadow).toBeGreaterThan(10);
  }
  const themed = await page.evaluate(
    ({ root, island, chart, seed, seeds }) => {
      const scope = document.querySelector("[data-shadow-host]")?.shadowRoot ?? document;
      if (root) document.documentElement.dataset.theme = root;
      if (island) for (const card of Array.from(scope.querySelectorAll<HTMLElement>("[data-fixture]"))) card.dataset.theme = island;
      // on the chart roots, where a chart puts the data-testid it is given: a data-theme prop goes the same way
      const roots = chart ? Array.from(scope.querySelectorAll<HTMLElement>(".vane-chart, .vane-chart-spark, .vane-chart-gauge")) : [];
      for (const el of roots) el.dataset.theme = chart!;
      const target = seed === "root" ? document.documentElement : seed === "wrapper" ? scope.getElementById("root") : null;
      if (target) for (const [name, value] of Object.entries(seeds)) target.style.setProperty(`--seed-${name}`, value);
      return { roots: roots.length, withoutTestId: roots.filter((el) => !el.closest("table, .vane-chart-tip") && !el.hasAttribute("data-testid")).length };
    },
    { root: place.root ?? null, island: place.island ?? null, chart: place.chart ?? null, seed: place.seed ?? null, seeds },
  );
  const scheme = (selector: string) =>
    page.evaluate((s) => {
      const scope = document.querySelector("[data-shadow-host]")?.shadowRoot ?? document;
      return getComputedStyle(scope.querySelector(s) ?? document.querySelector(s)!).colorScheme;
    }, selector);
  const standIns: string[] = [];
  const system = place.root === "system" ? "html" : place.island === "system" ? "[data-fixture]" : place.chart === "system" ? ".vane-chart" : null;
  if (system && (await scheme(system)) !== "light dark") standIns.push(STAND_INS.system);
  if (place.shadow === "system" && (await scheme("[data-shadow-host]")) !== "light dark") standIns.push(STAND_INS.host);
  if (place.print) {
    await page.emulateMedia({ media: "print" });
    if ((await scheme("html")) !== "light") standIns.push(STAND_INS.print);
  }
  // the app's own rules come with its stylesheet, through the same compiler on the compiled page
  for (const css of [...standIns, ...(place.app ? [place.app] : [])]) await addCss(page, path === LOWERED ? lower(css) : css);
  return themed;
}

/** With a data-theme on the charts, it is on every chart root of the pages loaded, and on many. */
function expectThemed(place: Place, themed: { roots: number; withoutTestId: number }[]) {
  if (!place.chart) return;
  expect(themed.reduce((sum, t) => sum + t.roots, 0)).toBeGreaterThan(40);
  expect(themed.reduce((sum, t) => sum + t.withoutTestId, 0)).toBe(0);
}

/** Opens the default fixtures page (every card but the label sweeps) and puts the charts in the place. */
async function load(page: Page, path: string, place: Place, seeds: Record<string, string> = SEEDS) {
  expectThemed(place, [await loadPage(page, path, place, seeds, "")]);
}

/**
 * What `measure` reads in the place on each page of fixtures in turn: the default page and the page
 * of the label sweeps (e2e/sections.ts), which hold every card between them. The checks that walk
 * every chart or card read both and merge what they read; the chart and card names they read by
 * are each on one page only.
 */
async function acrossPages<T>(page: Page, path: string, place: Place, measure: (sweeps: boolean) => Promise<T>, seeds: Record<string, string> = SEEDS): Promise<T[]> {
  const themed = [];
  const read: T[] = [];
  for (const fixtures of FIXTURE_PAGES) {
    themed.push(await loadPage(page, path, place, seeds, fixtures.query));
    read.push(await measure(fixtures.sweeps));
  }
  expectThemed(place, themed);
  return read;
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
    const shadow = document.querySelector("[data-shadow-host]")?.shadowRoot;
    for (const sheet of [...Array.from(document.styleSheets), ...(shadow?.adoptedStyleSheets ?? [])]) walk(sheet);
  });
}

/** A colour as drawn over white and over black ([r, g, b, r, g, b]), or null for no colour. */
type Drawn = number[] | null;
type Mark = { kind: string; colors: Drawn[]; written: string[] };
type Token = { at: string; got: Drawn; want: Drawn; written: string };

/**
 * What the page draws: every mark of every chart, by chart, kind and place among them, with the
 * colours it is painted with; and the palette tokens in a chart root of each kind (`roots`, which are
 * on the default page), with the values the palette declares for the scheme.
 */
async function read(page: Page, scheme: "light" | "dark", roots: string[] = ROOTS): Promise<{ marks: Record<string, Mark>; tokens: Token[] }> {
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

      // the page, or the shadow tree the fixtures are in
      const scope = document.querySelector("[data-shadow-host]")?.shadowRoot ?? document;
      const marks: Record<string, { kind: string; colors: (number[] | null)[]; written: string[] }> = {};
      for (const [kind, selector, property] of kinds) {
        const seen: Record<string, number> = {};
        for (const el of Array.from(scope.querySelectorAll(selector))) {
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
          scope.querySelector(`[data-testid="${id}"]`)!.append(probe);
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
    { kinds: MARKS, roots, expected: Object.fromEntries(Object.entries(PALETTE).map(([name, pair]) => [name, pair[scheme === "light" ? 0 : 1]])) },
  );
}

const near = (a: Drawn, b: Drawn, tolerance: number) => (a == null || b == null ? a === b : a.every((v, i) => Math.abs(v - b[i]) <= tolerance));

/** The tokens off the palette, one line each; the seeded ones are left out where seeds are set. */
const offPalette = (tokens: Token[], place: Place) =>
  tokens
    .filter((t) => !(place.seed && SEEDED.has(t.at.split(" ")[1])) && (t.want == null || !near(t.got, t.want, 2)))
    .map((t) => (t.want == null ? `${t.at}: the palette declares no colour for it` : `${t.at}: ${t.written}, not rgb(${t.want.slice(0, 3)})`));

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

/** Every mark of every chart, read on each page of fixtures in the place (no tokens). */
const allMarks = async (page: Page, path: string, place: Place) =>
  Object.assign({}, ...(await acrossPages(page, path, place, async () => (await read(page, place.scheme, [])).marks))) as Record<string, Mark>;

/** Every fixture card, read on each page of fixtures in the place. */
const allCards = async (page: Page, path: string, place: Place) =>
  Object.assign({}, ...(await acrossPages(page, path, place, () => cards(page)))) as Record<string, string>;

/** Every chart root and ring, read on each page of fixtures in the place, and the tokens of `read` on the default page. */
async function allSurfaces(page: Page, path: string, place: Place) {
  const read = await acrossPages(page, path, place, async (sweeps) => ({ ...(await surfaces(page)), tokens: sweeps ? [] : (await readTokens(page, place.scheme)) }));
  return {
    roots: Object.assign({}, ...read.map((r) => r.roots)) as Awaited<ReturnType<typeof surfaces>>["roots"],
    rings: read.flatMap((r) => r.rings),
    tokens: read.flatMap((r) => r.tokens),
  };
}
const readTokens = async (page: Page, scheme: "light" | "dark") => (await read(page, scheme)).tokens;
/** The marks on a page of fixtures, and the tokens where the roots they are read in are (the default page). */
const readMarksAndTokens = (page: Page, scheme: "light" | "dark", sweeps: boolean) => read(page, scheme, sweeps ? [] : ROOTS);

for (const place of PLACES) {
  test.describe(place.name, () => {
    test(`the palette has its declared ${place.scheme} values`, async ({ page, harnessPage }) => {
      await load(page, harnessPage, place);
      expect(offPalette((await read(page, place.scheme)).tokens, place)).toEqual([]);
    });

    test("every mark of every chart has a colour", async ({ page, harnessPage }) => {
      const marks = await allMarks(page, harnessPage, place);
      expect(Object.keys(marks).length).toBeGreaterThan(500);
      expect(unpainted(marks)).toEqual(ALL_PAINTED);
    });

    test("every mark has the colour light-dark() as written draws", async ({ page, harnessPage }) => {
      test.skip(!REFERENCE[harnessPage], "only a compiled page has a page as written to match");
      const want = await allMarks(page, REFERENCE[harnessPage], place);
      const got = await allMarks(page, harnessPage, place);
      expect(Object.keys(got).sort()).toEqual(Object.keys(want).sort());
      const off = Object.entries(want)
        .filter(([at, w]) => w.colors.length !== got[at].colors.length || w.colors.some((c, i) => !near(c, got[at].colors[i], 3)))
        .map(([at, w]) => `${at}: ${got[at].written.join(", ")}, not ${w.written.join(", ")}`);
      expect({ off: off.length, of: Object.keys(want).length, first: off.slice(0, 12) }).toEqual({ off: 0, of: Object.keys(want).length, first: [] });
    });

    test("a browser without light-dark() draws the palette from the compiled stylesheet", async ({ page, harnessPage }) => {
      test.skip(harnessPage !== LOWERED, "only the compiled stylesheet is meant for a browser without light-dark()");
      const read = await acrossPages(page, harnessPage, place, async (sweeps) => {
        await withoutLightDark(page);
        return readMarksAndTokens(page, place.scheme, sweeps);
      });
      const marks = Object.assign({}, ...read.map((r) => r.marks)) as Record<string, Mark>;
      const tokens = read.flatMap((r) => r.tokens);
      expect(offPalette(tokens, place)).toEqual([]);
      expect(unpainted(marks)).toEqual(ALL_PAINTED);
    });

    // Where the app sets the color-scheme, the scheme the charts must draw in is the one the
    // @vaneui/ui cards around them draw in: a chart that followed the app's color-scheme drew the dark
    // palette on a white card. Should @vaneui/ui start to follow it, this fails and the place changes.
    if (place.app) {
      test(`the cards around the charts are ${place.scheme}, as on a page with no data-theme`, async ({ page, harnessPage }) => {
        expect(place.scheme).toBe("light");
        const want = await allCards(page, harnessPage, { name: "a page with no data-theme", seed: place.seed, scheme: "light" });
        expect(await allCards(page, harnessPage, place)).toEqual(want);
      });
    }

    // In a shadow tree the @vaneui/ui cards take their scheme from the host (its data-theme, which the
    // page's rules match and :host() in the stylesheets the tree adopts), and the charts must draw in
    // the scheme the cards there draw in: the one of the place in the page itself named by `like`,
    // whose cards draw as these (but for a pinned gap of @vaneui/ui).
    // A chart that followed the color-scheme it inherits drew the dark palette in a shadow tree with no
    // data-theme on its host in a dark page, where the cards draw the light scheme's text.
    if (place.shadow) {
      test("the cards in the shadow tree draw as in the place in the page itself the charts are held to", async ({ page, harnessPage }) => {
        const like = PLACES.find((p) => p.name === place.like && !p.shadow);
        expect(like?.scheme).toBe(place.scheme);
        let want = await allCards(page, harnessPage, like!);
        if (place.cardsGap) want = Object.fromEntries(Object.entries(want).map(([id, drawn]) => [id, drawn.replace(/^background \d+, \d+, \d+, \d+/, place.cardsGap!)]));
        const got = await allCards(page, harnessPage, place);
        expect(Object.keys(got).length).toBeGreaterThan(10);
        expect(got).toEqual(want);
      });
    }

    // Where the cards paint a background a light page's would not (the pinned gap), the charts on them
    // still draw a light page's ink and grid, but --chart-surface, which draws the rings around dots
    // and points and the halo behind reference line labels, is the card's background as drawn: a ring
    // in a light page's surface colour would draw a white circle around every dot and point there.
    if (place.cardsGap) {
      test("the rings and halos of every chart are the card under it, and its ink and grid a light page's", async ({ page, harnessPage }) => {
        const like = PLACES.find((p) => p.name === place.like && !p.shadow)!;
        const light = (await allSurfaces(page, harnessPage, like)).roots;
        const { roots, rings } = await allSurfaces(page, harnessPage, place);
        // the cards here are the gap's, not the light page's
        expect(Object.values(roots).filter((r) => r.under === place.cardsGap!.replace(/^background /, "")).length).toBeGreaterThan(10);
        const off = [
          ...Object.entries(roots)
            .filter(([, r]) => r.surface !== r.under)
            .map(([at, r]) => `${at}: --chart-surface ${r.surface}, on ${r.under}`),
          ...rings.filter((r) => r.colors.length === 0 || r.colors.some((c) => c !== roots[r.root]?.under)).map((r) => `${r.at}: ${r.colors.join(" | ")}, on ${roots[r.root]?.under}`),
        ];
        expect(off).toEqual([]);
        // dots, points and reference line labels are all there
        expect(["dot", "point", "ref-label"].filter((kind) => !rings.some((r) => r.kind === kind))).toEqual([]);
        expect(Object.keys(roots).sort()).toEqual(Object.keys(light).sort());
        const ink = (rs: typeof roots) => Object.fromEntries(Object.entries(rs).map(([at, r]) => [at, `ink ${r.ink}, grid ${r.grid}`]));
        expect(ink(roots)).toEqual(ink(light));
      });
    }

    // With a data-theme on the charts themselves the cards carry none, so the cards check reads the
    // other way round: the data-theme reaches nothing around the charts (the cards draw as in the same
    // place without it), and the charts draw in the scheme it gives their own root, as in the place
    // named by `like`, which has that data-theme around them. The palette is held above to the values
    // it declares; here the ink, grid and surface each chart reads from @vaneui/ui at its root, and the
    // seeds, whose lightness each scheme sets apart: a chart with a dark data-theme that took a light
    // page's seeds would draw a dark one (a navy brand) as given, too dark for its scheme's dark card.
    // The charts straight on a fill (the eight filled Cards of the `filled` fixture) are left out of the
    // ink, grid and surface: @vaneui/ui makes any element with a data-theme an island that starts over
    // (`[data-theme]` sets --text-color and --bg-color again), so a chart with one on a fill reads its
    // scheme's page text and background where the same chart in `like` reads the fill's.
    if (place.chart) {
      test("the cards draw as without the data-theme on the charts, and the charts as with it around them", async ({ page, harnessPage }) => {
        const like = PLACES.find((p) => p.name === place.like && !p.chart && !p.shadow);
        expect(like?.scheme).toBe(place.scheme);
        expect(like?.seed).toBe(place.seed);
        type Roots = Awaited<ReturnType<typeof surfaces>>["roots"];
        const drawnAs = (roots: Roots, onFill: Set<string>) =>
          Object.fromEntries(Object.entries(roots).filter(([at]) => !onFill.has(at)).map(([at, r]) => [at, `ink ${r.ink}, grid ${r.grid}, surface ${r.surface}`]));
        const seeded = (tokens: Token[]) => tokens.filter((t) => SEEDED.has(t.at.split(" ")[1]));
        const { chart, ...without } = place;
        expect(chart).toBeTruthy();
        const cardsWithout = await allCards(page, harnessPage, without);
        const { roots: around, tokens } = await allSurfaces(page, harnessPage, like!);
        const onFill = new Set(Object.entries(around).filter(([, r]) => r.fill).map(([at]) => at));
        expect(onFill.size).toBe(8);
        const want = { charts: drawnAs(around, onFill), seeds: seeded(tokens) };
        const placed = await acrossPages(page, harnessPage, place, async () => ({ cards: await cards(page), roots: (await surfaces(page)).roots }));
        const got = Object.assign({}, ...placed.map((p) => p.cards)) as Record<string, string>;
        expect(Object.keys(got).length).toBeGreaterThan(10);
        expect(got).toEqual(cardsWithout);
        const charts = Object.assign({}, ...placed.map((p) => p.roots)) as Roots;
        expect(Object.keys(charts).sort()).toEqual(Object.keys(around).sort());
        expect(drawnAs(charts, onFill)).toEqual(want.charts);
        if (place.seed) {
          // the seeds there are the dark step: none is drawn as a light page with the same seeds draws it
          await load(page, harnessPage, SEED_REFERENCE);
          const light = seeded((await read(page, "light")).tokens);
          expect(want.seeds.filter((t, i) => near(t.got, light[i].got, 0)).map((t) => `${t.at}: ${t.written}`)).toEqual([]);
          await load(page, harnessPage, place);
          const seeds = seeded((await read(page, place.scheme)).tokens);
          expect(seeds.map((t) => t.at)).toEqual(want.seeds.map((t) => t.at));
          const off: string[] = [];
          seeds.forEach((t, i) => {
            if (!near(t.got, want.seeds[i].got, 0)) off.push(`${t.at}: ${t.written}, not ${want.seeds[i].written}`);
          });
          expect(off).toEqual([]);
        }
      });
    }
  });
}

/**
 * Where each chart is drawn: every chart root, by fixture and place among the roots in it, with the
 * background of the nearest element around it that paints one (its card), whether it sits on a fill
 * (the nearest element around it with a variant is a filled one) and the --chart-surface,
 * --vane-chart-ink and --chart-grid it has; and the colours of the rings around its dots and points
 * (the first box-shadow) and of the halo behind its reference line labels (every text-shadow). As
 * drawn (r, g, b, a), in the page, or in the shadow tree the fixtures are in.
 */
const surfaces = (page: Page) =>
  page.evaluate(() => {
    const scope = document.querySelector("[data-shadow-host]")?.shadowRoot ?? document;
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgba = (color: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "transparent";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data].join(", ");
    };
    // the colours of a shadow list, outermost functions only (a computed colour is always one)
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
    // a data-theme set after the first render starts the cards' colour transitions: read where they end
    for (const animation of scope.getAnimations()) if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
    const charts = Array.from(scope.querySelectorAll(".vane-chart, .vane-chart-spark, .vane-chart-gauge")).filter((root) => !root.closest("table, .vane-chart-tip"));
    const at = new Map<Element, string>();
    const seen: Record<string, number> = {};
    for (const root of charts) {
      const fixture = root.closest("[data-fixture]")?.getAttribute("data-fixture") ?? "?";
      at.set(root, `${fixture} ${root.className.split(" ")[0]} ${(seen[fixture] = (seen[fixture] ?? -1) + 1)}`);
    }
    // the card: the nearest element around the chart that paints a background
    const under = (root: Element) => {
      for (let el = root.parentElement; el; el = el.parentElement) {
        const background = rgba(getComputedStyle(el).backgroundColor);
        if (!background.endsWith(", 0")) return background;
      }
      return "none";
    };
    const rings: { at: string; kind: string; root: string; colors: string[] }[] = [];
    const kinds: [kind: string, selector: string, property: "boxShadow" | "textShadow"][] = [
      ["dot", ".vane-chart-dot", "boxShadow"],
      ["point", ".vane-chart-point", "boxShadow"],
      ["ref-label", ".vane-chart-ref-label", "textShadow"],
    ];
    for (const [kind, selector, property] of kinds) {
      const count: Record<string, number> = {};
      for (const el of Array.from(scope.querySelectorAll(selector))) {
        const root = at.get(el.closest(".vane-chart, .vane-chart-spark, .vane-chart-gauge")!);
        if (!root) continue;
        const colors = colorsIn(getComputedStyle(el)[property]).map(rgba);
        rings.push({ at: `${root} ${kind} ${(count[root] = (count[root] ?? -1) + 1)}`, kind, root, colors: property === "boxShadow" ? colors.slice(0, 1) : colors });
      }
    }
    const cardOf = new Map(charts.map((root) => [root, under(root)]));
    // a probe per token in each root, all in place before the first read
    const probes = charts.map((root) =>
      Object.fromEntries(
        ["--chart-surface", "--vane-chart-ink", "--chart-grid"].map((name) => {
          const span = document.createElement("span");
          span.style.backgroundColor = `var(${name})`;
          root.append(span);
          return [name, span];
        }),
      ),
    );
    const roots: Record<string, { under: string; fill: boolean; surface: string; ink: string; grid: string }> = {};
    charts.forEach((root, i) => {
      const value = (name: string) => rgba(getComputedStyle(probes[i][name]).backgroundColor);
      const fill = root.parentElement?.closest("[data-variant]")?.getAttribute("data-variant") === "filled";
      roots[at.get(root)!] = { under: cardOf.get(root)!, fill, surface: value("--chart-surface"), ink: value("--vane-chart-ink"), grid: value("--chart-grid") };
    });
    for (const spans of probes) for (const span of Object.values(spans)) span.remove();
    return { roots, rings };
  });

/**
 * The background and text colour of every fixture card, by fixture, as drawn (r, g, b, a): the
 * compiled page may write one colour another way. In the page, or in the shadow tree the fixtures are in.
 */
const cards = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(() => {
    const scope = document.querySelector("[data-shadow-host]")?.shadowRoot ?? document;
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgba = (color: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data].join(", ");
    };
    return Object.fromEntries(
      Array.from(scope.querySelectorAll<HTMLElement>("[data-fixture]")).map((card) => {
        // a data-theme set after the first render starts the cards' colour transitions: read where they end
        for (const animation of card.getAnimations()) animation.finish();
        const s = getComputedStyle(card);
        return [card.dataset.fixture, `background ${rgba(s.backgroundColor)}, text ${rgba(s.color)}`];
      }),
    );
  });

// A seed's light step is written twice: as a plain colour on the chart roots (a page with no
// data-theme, a light <html>) and as the light side of the seed's light-dark() pair (a light island,
// a light system, a light shadow host). The palette is checked against the values it declares, but a
// seed's colour is derived from the seed, so the light places with seeds are held to the page with no
// data-theme. With seeds darker than the light step's cap the two can differ in the cap and still
// agree, as each draws such a seed as given; seeds lighter than the cap show any difference.
test.describe("a seed's light step", () => {
  const SETS = [
    { what: "dark and light seeds", seeds: SEEDS, allLighter: false },
    { what: "seeds all lighter than the light step's cap", seeds: LIGHT_SEEDS, allLighter: true },
  ];
  for (const { what, seeds, allLighter } of SETS) {
    test(`every light place with ${what} draws each seed as a page with no data-theme does`, async ({ page, harnessPage }) => {
      const seeded = async (place: Place) => {
        await load(page, harnessPage, place, seeds);
        return (await read(page, "light")).tokens.filter((t) => SEEDED.has(t.at.split(" ")[1]));
      };
      const want = await seeded(SEED_REFERENCE);
      // the seeds are there: each seeded token is off the palette it replaces
      expect(want.filter((t) => near(t.got, t.want, 0)).map((t) => `${t.at}: ${t.written}`)).toEqual([]);
      if (allLighter) {
        // the light step changes every seed: none is drawn as given
        const given = Object.fromEntries(await Promise.all(Object.entries(seeds).map(async ([name, value]) => [name, await rgbOf(page, value)] as const)));
        const asGiven = want.filter((t) => near(t.got?.slice(0, 3) ?? null, given[SEED_OF[t.at.split(" ")[1]]], 2));
        expect(asGiven.map((t) => `${t.at}: ${t.written}`)).toEqual([]);
      }
      const places = PLACES.filter((p) => p.seed && p.scheme === "light" && p !== SEED_REFERENCE);
      // a light island, a light system, a color-scheme of the app's own and a light shadow host are among them
      const kinds = [places.some((p) => p.island === "light"), places.some((p) => p.root === "system"), places.some((p) => !!p.app), places.some((p) => p.shadow === "light")];
      expect(kinds).toEqual([true, true, true, true]);
      const off: string[] = [];
      for (const place of places) {
        const got = await seeded(place);
        got.forEach((t, i) => {
          if (t.at !== want[i].at || !near(t.got, want[i].got, 0)) off.push(`${place.name}, ${t.at}: ${t.written}, not ${want[i].written}`);
        });
      }
      expect(off).toEqual([]);
    });
  }
});
