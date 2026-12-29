<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/readme-banner-dark.png">
  <img alt="VaneUI charts: minimal React charts with boolean props. AreaChart, BarChart, DonutChart and StatusTracker code on the left; on the right the cards they render: an area chart of visits, a bar chart of sign-ups with the last week highlighted, a donut of plans and a 30-day uptime tracker." src=".github/assets/readme-banner-light.png">
</picture>

# @vaneui/charts

[![npm version](https://img.shields.io/npm/v/%40vaneui/charts.svg?style=flat)](https://www.npmjs.com/package/@vaneui/charts)
[![tests](https://img.shields.io/github/actions/workflow/status/vaneui/charts/npm-publish.yml?branch=main&label=tests&style=flat)](https://github.com/vaneui/charts/actions/workflows/npm-publish.yml)
[![license](https://img.shields.io/badge/license-MIT-blue.svg?style=flat)](https://github.com/vaneui/charts/blob/main/LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg?style=flat)](https://www.typescriptlang.org/)
[![VaneUI](https://img.shields.io/npm/v/%40vaneui/ui.svg?style=flat&label=%40vaneui%2Fui)](https://www.npmjs.com/package/@vaneui/ui)

Simple, minimal React charts in the [`@vaneui/ui`](https://vaneui.com) style: the same boolean props (`<BarChart lg success pill>`), the same tokens, light and dark mode, and no chart engine. Thirteen charts cover most dashboards: `LineChart`, `AreaChart`, `BarChart`, `ComboChart` (bars and lines), `ScatterChart` (and bubbles), `DonutChart`, `SegmentedBar` (one total split along a bar), `FunnelChart`, `Heatmap`, `Gauge`, `StatusTracker`, `Sparkline` and `BarList`.

`@vaneui/ui` is a peer dependency: the charts use its `Card`, `Row`, `Col` and `Text` and read its colour tokens.

**[VaneUI docs](https://vaneui.com/docs)** · **[Installation](https://vaneui.com/docs/getting-started/installation)** · **[vaneui.com](https://vaneui.com)** · **[hello@vaneui.com](mailto:hello@vaneui.com)**

## Installation

```bash
npm install @vaneui/charts @vaneui/ui
```

Import the charts stylesheet after the `@vaneui/ui` one:

```tsx
import "@vaneui/ui/css";
import "@vaneui/charts/css";
```

With your own Tailwind v4 build of `@vaneui/ui`, keep its four lines and add the charts stylesheet. The charts need no `@source` line: their own rules are plain CSS.

```css
@import "tailwindcss";
@import "@vaneui/ui/tokens";
@import "@vaneui/ui/vars";
@import "@vaneui/charts/css";
@source "../node_modules/@vaneui/ui";
```

## Usage

```tsx
import { Text } from "@vaneui/ui";
import { AreaChart, BarChart, DonutChart, LineChart } from "@vaneui/charts";

const revenue = [
  { month: "Jan", thisYear: 42000, lastYear: 38000 },
  { month: "Feb", thisYear: 44000, lastYear: 40000 },
  { month: "Mar", thisYear: 41000, lastYear: 37000 },
];

<LineChart
  data={revenue}
  x="month"
  series={["thisYear", { key: "lastYear", dashed: true }]}
  format={{ style: "currency", currency: "USD", notation: "compact" }}
/>

<AreaChart data={visits} x="day" success />
<BarChart data={signups} x="week" stacked pill referenceLines={[{ y: 200, label: "Goal" }]} />
<DonutChart data={[{ label: "Europe", value: 48 }, { label: "Asia", value: 16 }]}>
  <Text lg fontSemibold>$128k</Text>
</DonutChart>
<SegmentedBar data={[{ label: "Pro", value: 52100 }, { label: "Starter", value: 18400 }]} format={{ style: "currency", currency: "USD" }} />
<ComboChart data={revenue} x="month" bars={["thisYear"]} lines={[{ key: "lastYear", dashed: true }]} />
<ScatterChart data={cities} x="income" y="rent" group="region" label="city" />
<FunnelChart data={[{ label: "Visited", value: 12400 }, { label: "Signed up", value: 3100 }, { label: "Paid", value: 420 }]} />
<Heatmap data={week} y="day" />
<Gauge value={72} aria-label="Storage used" format={{ style: "unit", unit: "percent" }} />
<StatusTracker data={days} aria-label="API uptime, last 30 days" />
```

Each chart fills the width of its container and takes its height from the size, so put it in a `Card` or a grid cell. Every chart renders its full markup on the server, so the page shows the chart before any script runs. The charts are client components (`"use client"`), which a Server Component renders like any other. Pass `format` as `Intl.NumberFormat` options from a Server Component: a function cannot cross to the client.

### Data

- `LineChart`, `AreaChart` and `BarChart` take rows (`data`), the key of the label on the x axis (`x`) and the series to draw (`series`). By default every key with a number in the first row is a series, in order. A series is a key or `{ key, label, color, dashed }`. A missing value (`null`) leaves a gap in a line. An `x` of `Date` values makes a time axis (see below).
- `ComboChart` takes the same rows, with `bars` and `lines` in place of `series`: by default the last number key is the line and the others are bars. Both share one value axis.
- `ScatterChart` takes one row per point and the keys of its numbers: `x`, `y`, and `size` for a bubble chart (the area follows the value). Each is a key, or `{ key, label }` to give the value the name the tooltip, the data table and the chart's name use (`y={{ key: "mrr", label: "MRR" }}`); by default it is the key in words. `group` colours the points by a key and adds a legend; `label` names each point in its tooltip.
- `Heatmap` takes one row per row of cells, the key of the row label (`y`) and the `columns`, left to right. By default every key with a number in the first row is a column, but JavaScript lists keys that read as numbers (`"0"`, `"10"`) first and in numeric order, so pass `columns` for hours or other number-like keys: `columns={[{ key: "0", label: "0:00" }, ...]}`. A missing value draws an empty cell.
- `DonutChart`, `SegmentedBar`, `FunnelChart` and `BarList` take `{ label, value }` items (`color` on a donut part or a segment). A segmented bar puts the parts along one bar from the left, each as long as its share of the total; a part at or below zero is left out.
- `StatusTracker` takes `{ label, status, note }` items, oldest first: `status` is `success`, `warning`, `danger` or `neutral` (no data), and `note` replaces the state's name in the tooltip ("Outage, 14 minutes").
- `Gauge` takes one `value`, between `min` (0) and `max` (100).
- `Sparkline` takes a list of numbers.

The category labels under a plot fit its width at any width, without measuring anything in the browser. The server works out, for each set of labels evenly spaced from the first (every one, every other one, every 4th and so on, with or without the last), the narrowest plot that holds it, and the stylesheet shows the set with the most labels the plot's width holds: of 30 daily bars named `Dec 1` to `Dec 30`, a plot 1400px wide names each, one 700px wide every other one and one 310px wide every 5th. The markup holds at most 40 labels, so an axis of more categories names every k-th category from the first, for the smallest k that names 40 or fewer, and leaves out the last one when it would be the 41st (of 41 days every one but the last, of 81 every 2nd but the last, of 200 every 5th). A plot shows all of those when they fit, and otherwise the most labels it holds among their every 2nd, 3rd and so on from the first, each with and without its last label (of 200 days every 5th, 10th, 15th and so on). A label's width is worked out from its letters: most Latin, Greek and Cyrillic letters, digits and punctuation count at the widths they have in Inter, DejaVu Sans and Liberation Sans (which has Arial's and Helvetica's metrics), the widest of the three for each label, so `WEDNESDAY` or `2026` gets the room it takes. Any other character counts as 1em (a Chinese, Hebrew or Armenian letter) or 1.25em and more (an emoji, an arrow or another symbol), or as the widest the three fonts draw it where one of them draws it wider than that (a Greek capital with a breathing mark, an Arabic letter at the end of a word), a letter of a script whose letters join at its widest form. Each label sits over its own category, centred on its bar, column or point. In those fonts a name of 10 characters or fewer is shown whole or left out at a width, never cut, and the server and the browser give it the same room. In a font wider than those, a short label may end in an ellipsis instead. A longer label ends in an ellipsis at the room to its neighbours. Only the first and the last category's labels start or end at the plot's edges, when they need the room. The tooltip, the live region and the data table name every category. Horizontal bars and heatmap rows name every row; the column of names (and of values beside any plot) is as wide as its widest label, takes at most 40% of the chart's width and ends a longer name in an ellipsis.

### Props

All charts take a size, an appearance and the `aria-label`, `format` and `locale` props.

| Prop | Charts | What it does |
| --- | --- | --- |
| `xs` `sm` `md` `lg` `xl` | all | Plot height, line width, bar width, label size; `md` by default |
| `primary` `accent` `secondary` `tertiary` `success` `danger` `warning` `info` | all but status tracker | The colour of a chart with one series; `accent` by default. Two or more series take the palette |
| `curveSmooth` `curveLinear` `curveStep` | line, area, combo, sparkline | The line between the points; `curveSmooth` by default (it never overshoots the data) |
| `rounded` `pill` `sharp` | bar, combo, segmented bar, funnel, heatmap, gauge, status tracker, sparkline, bar list | The corners of the bars and cells; `rounded` by default. Rounded corners follow `--br-scale` like every `@vaneui/ui` corner (0 squares them, 2 doubles them); a pill and a sharp corner keep their shape. On a gauge, `sharp` gives the arc square ends |
| `stacked` | area, bar, combo | Series on top of each other, so the top is the total; bar losses go below zero |
| `horizontal` | bar | Bars that run left to right |
| `highlight` | bar, combo, sparkline | The index of the bar the story is about; the others take a muted step of the colour, still 3:1 on the card |
| `dots` | line, area, combo | A dot on every point |
| `area` `bars` | sparkline | A fill under the line, or bars instead of a line |
| `noGradient` | area | A flat fill |
| `logScale` | line, area, scatter | A log scale on the value axis, for data that grows by multiples; values at or below zero are left out |
| `timeAxis` `timeZone` | line, area, bar, combo | Dates on the x axis (see below) |
| `noGrid` | line, area, bar, combo, scatter | Hide the grid |
| `noXAxis` `noYAxis` | line, area, bar, combo, scatter, heatmap; `noXAxis` on funnel and status tracker | Hide an axis's labels |
| `noLabels` | gauge | No min and max under the ends of the arc |
| `legend` `noLegend` | line, area, bar, combo, scatter, donut; `noLegend` on segmented bar and heatmap | The legend shows for two series or more; `legend` forces it, `noLegend` hides it (a heatmap's colour scale, the list of parts under a segmented bar, whose values then show on hover) |
| `inlineLegend` | segmented bar | The parts as one wrapping line of names and shares, without the values |
| `legendToggle` | line, area, bar, combo, scatter | Each legend name is a button that hides or shows its series; the value axis follows |
| `noTooltip` | all but gauge, sparkline and bar list | No hover values; the chart is then a static image with its data table |
| `renderTooltip` | all but gauge, sparkline and bar list | Your own content in the hover card (see below) |
| `monochrome` | line, area, bar, combo, scatter, donut, segmented bar | Steps of the appearance instead of the palette, strongest first, each at 3:1 or more on the card |
| `animate` | all | The marks grow or draw in when the chart first shows. CSS only, and off with reduced motion |
| `format` | all but status tracker | `Intl.NumberFormat` options, or a function from number to text. By default two decimals, and two significant digits below 0.01 (0.00004, not 0). Axis labels get the decimals that keep every tick apart unless the options set digits |
| `xFormat` `sizeFormat` | scatter | How the x values and the `size` values are written, like `format`, which writes the y values. Sizes are plain numbers by default |
| `locale` | all but status tracker | The locale of the numbers; `en-US` by default, so server and client agree |
| `height` | all but donut, segmented bar, gauge and bar list | Plot height in px instead of the size's |
| `referenceLines` | line, area, bar, combo, scatter | Dashed lines at a value: `[{ y: 160, label: "Target" }]`. On a log scale a line at zero or below is left out |
| `referenceRanges` | line, area, bar, combo, scatter | Shaded bands between two values or two x values (see below) |
| `min` `max` | line, area, bar, combo, scatter, heatmap, gauge, sparkline | The ends of the value axis (a heatmap's colour scale, a gauge's arc). The axis still reaches every value, so data is never cut off; a bar chart keeps zero |
| `onValueClick` | all but gauge and sparkline | Makes the values pickable by click, tap, Enter or Space (see below) |
| `strings` | all | The words the chart writes itself, for translation (see below) |

### Time axis

Put `Date` values in the `x` key and a line, area, bar or combo chart reads them as time. The ticks fall on round times (whole hours, days, Mondays, the first of a month, January 1 with its year) and the tooltip writes the full date. Lines and areas keep the real gaps between dates; bars stay one per row. ISO strings (`"2026-03-02"`) and millisecond numbers count as dates with `timeAxis`.

```tsx
const visits = [
  { date: new Date("2026-03-02"), visits: 412 },
  { date: new Date("2026-03-03"), visits: 455 },
  // ...
];

<LineChart data={visits} x="date" />
<BarChart data={rows} x="day" timeAxis timeZone="Europe/Berlin" />
```

Dates are written in UTC unless `timeZone` names another, so the server and the browser write the same labels. Labels follow `locale`.

### Reference ranges

`referenceRanges` shades a band behind the marks: between two values (`y`) for a target zone, or between two x values (`x`) for a weekend, a sale or an incident. A label sits in the band's corner and wraps to its width; in a band narrower than 72px it runs up the band. `color` takes an appearance name, a palette slot or a CSS colour (a neutral tint by default). The value axis reaches the ends of a `y` band.

```tsx
<LineChart
  data={visits}
  x="date"
  referenceRanges={[
    { x: [new Date("2026-03-07"), new Date("2026-03-08")], label: "Weekend" },
    { y: [500, 600], color: "success" },
  ]}
/>
```

### Custom tooltip

`renderTooltip` replaces the content of the hover card. The card, its place, the keyboard moves and the live region stay. The function gets the row, its label and the values shown there, each with its formatted `text` and `color`:

```tsx
<BarChart
  data={visits}
  x="day"
  renderTooltip={({ label, items }) => (
    <Text sm>
      {label}: {items[0]?.text} visits
    </Text>
  )}
/>
```

### Clicks

`onValueClick` gets the value under the pointer, or the active one when Enter or Space is pressed:

```tsx
<BarChart
  data={signups}
  x="week"
  onValueClick={({ index, row, label, series }) => router.push(`/signups/${row.week}`)}
/>
```

`index` is the row's position in `data`, `row` the row itself and `label` its text on the axis. `series` is the key of the bar that was clicked in a bar or combo chart and the column key of a heatmap cell, and missing elsewhere (a line or area click picks the whole point). A donut part, a segment, a funnel step, a status period, a scatter point and a bar list row give their item: on a bar list each row becomes a button. The keyboard hint gains "Enter selects the value." A chart with `noTooltip` has no active value and takes no clicks.

### Text and translation

A chart writes a few words of its own: the keyboard hint, "No data", table headings, the funnel's conversion, the status names and the sparkline's name. `strings` replaces any of them:

```tsx
<LineChart
  data={revenue}
  x="month"
  aria-label="Umsatz nach Monat"
  strings={{
    hint: "Pfeiltasten wechseln den Punkt, Escape blendet die Werte aus.",
    select: "Enter wählt den Wert.",
    noData: "Keine Daten",
  }}
/>
```

| Key | Default |
| --- | --- |
| `hint` | `Arrow keys move between the points, Escape hides the values.` |
| `select` | `Enter selects the value.` (added to the hint with `onValueClick`) |
| `noData` | `No data` |
| `part` `value` `share` | `Part`, `Value`, `Share`: the donut's, the segmented bar's and the funnel's table headings; `value` also names a gauge without an `aria-label` |
| `series` | `Series`: the scatter chart's group heading |
| `step` `conversion` | `Step`, `From the step before`: the funnel's table heading and tooltip row |
| `period` `status` | `Period`, `Status`: the status tracker's table headings |
| `success` `warning` `danger` `neutral` | `Operational`, `Degraded`, `Outage`, `No data`: the status tracker's state names |
| `values` | `{count} values, from {first} to {last}`: the sparkline's name without an `aria-label` |

The generated chart names join the series names in English ("This year and Last year by month"), so pass `aria-label` in other languages. Numbers follow `locale`.

On a right-to-left page (`dir="rtl"`) the plots, tracks and scales still run left to right, like their axes: the first category, period, part or step sits on the left, the right arrow key moves right, a horizontal bar grows from its name on the left, and a gauge and a heatmap scale start on the left. The legend, a bar list (its bars grow from the right, under the names), a donut's parts and the tooltip follow the page. Every axis label, step name and reference label takes the direction of its own text, so a Hebrew or Arabic name reads from its first letter.

### Colours

The series palette is eight CSS variables, `--chart-1` to `--chart-8`, declared on the charts with a light and a dark step each:

| Slot | Light | Dark |
| --- | --- | --- |
| `--chart-1` | `#155dfc` | `#2b7fff` |
| `--chart-2` | `#f54900` | `#f54900` |
| `--chart-3` | `#009689` | `#00bba7` |
| `--chart-4` | `#bb4d00` | `#fe9a00` |
| `--chart-5` | `#f6339a` | `#f6339a` |
| `--chart-6` | `#00a63e` | `#00a63e` |
| `--chart-7` | `#7f22fe` | `#8e51ff` |
| `--chart-8` | `#e7000b` | `#fb2c36` |

Every slot, every status colour (`--chart-success`, `--chart-danger`, `--chart-warning`, `--chart-info`) and `--chart-muted` reaches 3:1 on the card in light and dark. The first four slots, the colours of a chart with up to four series, read apart from each other, and every slot from the next (slot 8 from slot 1, where a donut's ring closes), with typical vision and with protanopia, deuteranopia and tritanopia simulated, in both modes; the colour tests in `e2e/render.spec.ts` check both. Slot 1 follows `--seed-accent`, so an app that seeds its accent colour gets it as the first series colour, and the status colours follow `--seed-success`, `--seed-danger`, `--seed-warning` and `--seed-info`. A seed too light for a light card or too dark for a dark one is drawn lighter or darker, keeping its hue, so a mark keeps 3:1 on the card (in browsers with relative colours; others draw the seed as given). Set a series colour with an appearance name (`color: "danger"`), a slot (`color: 3`) or any CSS colour.

Two slots that are neither among the first four nor neighbours meet only in a chart of five or more series, and some of those read alike for colour-blind readers. On a light card: slots 1 and 7, and slots 4 and 8, under protanopia; slots 1 and 7, slots 4 and 8, and slots 6 and 8 under deuteranopia; slots 2 and 5, slots 2 and 8, and slots 3 and 6 under tritanopia. On a dark card: slots 2 and 8 under protanopia; slots 1 and 7, slots 2 and 8, slots 3 and 5, and slots 6 and 8 under deuteranopia; slots 2 and 5, and slots 2 and 8, under tritanopia. In a chart where two of those meet, give one of the series another colour (`color`), or tell them apart by more than colour (`dashed` lines, labels).

On a filled surface (a `filled` Card or Section of any appearance) the marks sit on the fill: every slot and status colour takes a quarter of its hue over the surface's text colour, which keeps 3:1 on each `@vaneui/ui` fill in light and dark, and the grid, outlines, reference lines and focus ring take the text colour. The hover card takes the fill too, so its keys match the marks. The series are told apart less by colour there, so put a chart of many series on an outline surface; an outline Card inside a fill draws the full palette again.

`monochrome` steps run from the appearance towards the text colour down to a muted step, and `highlight` mutes the other bars. Both mix the colour with `--chart-muted`, a gray at 3:1 on the card in light and dark, so every step, every dimmed bar and their keys keep the 3:1 that marks carrying data need. Every chart declares `--chart-muted` on its own root, so a value on a wrapper does not reach it: set it on the chart itself, in its `style` or in a rule for a `className` you give it, after the chart stylesheet. A value given there is drawn on a filled surface too, in place of the muted colour the chart mixes there from the fill and its text colour.

A heatmap shades one colour from a light tint to the full colour, with the scale under the cells. A status tracker uses the status colours (`success`, `warning`, `danger`) and a gray for no data, and names each state in its tooltip and table, so colour is never the only cue.

Dark mode follows `@vaneui/ui`: `data-theme="dark"` on `<html>` or a wrapper switches every chart. The charts draw their light colours as plain values and switch with `light-dark()` only inside a dark or system `data-theme` (or a light one below the root), where `@vaneui/ui` sets `color-scheme`, so they keep their colours when an app's bundler compiles `light-dark()` for older browsers (Next.js does by default). A chart in a shadow root follows its host's `data-theme` (through `:host`), as the `@vaneui/ui` tokens there do, and on a host with none draws the light colours, as the `@vaneui/ui` text does, also inside a dark `data-theme` (the page or a wrapper), where its cards keep the dark raised background that `@vaneui/ui` lets through the host.

A printed chart keeps its colours: the charts set `print-color-adjust: exact`, because bars, cells, blocks, segments, points and keys are drawn as backgrounds, which a browser otherwise leaves out of a printout.

## Accessibility

- Every chart carries a visually hidden table of its data, with a caption, for screen readers.
- An interactive chart is one tab stop (`role="application"`) with a name and a hint. The arrow keys move between the points, Home and End jump to the ends, Escape hides the values, and a live region reads each point. A heatmap is a grid: up and down move a row, left and right stop at the ends of the row, Home and End go to the ends of the row, and Control+Home and Control+End to the first and last cell. With every series hidden through the legend, the plot is a picture, not a tab stop.
- A gauge is a `meter` with its value, minimum and maximum; give it an `aria-label` that says what it measures.
- A toggling legend is a group of buttons with `aria-pressed`, at least 24px tall.
- Hover and keyboard show one card with every series at that point. A tap on a touch screen shows it until the chart loses focus. The card stays inside the chart at any width.
- With `onValueClick`, Enter and Space pick the active value, and a bar list's rows are buttons.
- In Windows high contrast (`forced-colors`) the marks take the system text colour, and each series keeps a pattern of its own, drawn the same in its key: a dash pattern for lines, a hatch for bars, parts and donut segments, a shape for scatter points. With reduced motion nothing animates, `animate` included.
- Identity is never colour alone: two series or more get a legend, and a dashed series draws as a dashed line.

## Development

```bash
npm install
npm test            # type-check + unit tests
npm run build       # ESM + CJS, dual types, the stylesheet, dist checks
npm run test:e2e    # browser tests on the prebuilt and the Tailwind build of @vaneui/ui, on the stylesheet compiled without light-dark(), and screenshots
npm run playground  # a dashboard of every chart
```

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

[MIT](./LICENSE)
