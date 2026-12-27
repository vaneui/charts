# Contributing to @vaneui/charts

## Setup

Node 24 (`.nvmrc`). Then:

```bash
npm install
npx playwright install chromium   # once, for the browser tests
npm run playground                # a dashboard of every chart at http://localhost:5173
```

## How a chart is built

- A chart is an SVG drawn on a 0 to 100 box (`preserveAspectRatio="none"`, strokes with
  `vector-effect: non-scaling-stroke`), with bars, dots, labels and the tooltip in HTML positioned
  in percent. Nothing is measured in script, so the server markup is the final layout, and the
  chart resizes with its container. Container queries thin the category labels.
- `src/core.ts` holds the props lists, the geometry per size, colours, number formats, the linear,
  log and time scales and the line paths. `src/frame.tsx` holds the parts every chart shares:
  legend, tooltip, the hidden data table, the frame of the x/y charts and the reference lines and
  ranges. `src/explore.ts` is the hover, touch and keyboard layer: give it the positions of the
  values along the plot, or a `locate` function for charts that are not a row of positions (a
  donut, a heatmap's grid, scatter points).
- A new chart is one file in `src/` with its own entry: add it to `rollup.config.mjs`, the
  `CLIENT` list in `scripts/check-dist.mjs`, the `exports` map in `package.json`, `src/index.ts`,
  the props test and the server render test, a fixture in `e2e/fixtures/fixtures.tsx` with its id
  in `e2e/visual.spec.ts`, and a card in the playground.
- `animate` adds CSS animations only (`data-animate` and `data-grow` select them in
  `src/charts.css`), all inside `prefers-reduced-motion: no-preference`.
- The props follow `@vaneui/ui`: a category of boolean props (`xs`...`xl`, the appearances, the
  shapes, the curves) resolves with `pick`, first truthy key in the list order, and no chart prop
  reaches the DOM (`src/tests/props.test.tsx`).
- Text uses `@vaneui/ui`'s `Text`, surfaces its `Card`, layout its `Row` and `Col`. The chart's own
  elements carry only `vane-chart-*` classes, styled in `src/charts.css`; never add a Tailwind
  class to them, because a consumer's Tailwind build does not scan this package.
- Every colour is a token: a `--chart-*` variable or a `@vaneui/ui` `--color-*` token, so dark mode,
  seeds and high contrast reach the charts without code. A colour with a light and a dark step is
  a plain light value on the chart roots, and a `light-dark()` pair only in the rule for the
  `data-theme` elements that set `color-scheme`: a bundler that compiles `light-dark()` for older
  browsers turns a pair anywhere else into no colour (`e2e/light-dark.spec.ts`, on a third
  fixtures page, `lowered.html`, that compiles the published stylesheet that way).

## Checks

```bash
npm test               # type-check + unit tests
npm run build          # bundles, types, stylesheet, then scripts/check-dist.mjs
npm run check:package  # publint + attw on the packed tarball (after a build)
npm run test:e2e       # browser tests: prebuilt and Tailwind builds of @vaneui/ui, the stylesheet compiled without light-dark(), screenshots
npm run size           # gzip size per entry
```

Run all of them before a pull request. A change to the palette is checked by the colour tests in
`e2e/render.spec.ts`: every slot and status colour at 3:1 on the card, and the first four slots and
every two neighbours apart with typical vision and simulated protanopia, deuteranopia and
tritanopia (`e2e/color-vision.ts`), in light and dark.

Locally the browser tests run in Chromium. CI also runs them in WebKit and Firefox
(`E2E_ALL_BROWSERS=1 npm run test:e2e` does the same where those browsers are installed), and
runs the unit and Chromium tests again on React 18.

`e2e/visual.spec.ts` compares every fixture with a screenshot in
`e2e/visual.spec.ts-snapshots/`, taken in Chromium on Linux with the bundled Inter font. After a
change that is meant to look different, look at the new pictures and update them:

```bash
npx playwright test e2e/visual.spec.ts --update-snapshots
```

## Changelog

Record every change a consumer can notice in `CHANGELOG.md` under `Unreleased`.
