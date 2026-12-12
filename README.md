# @vaneui/charts

Simple, minimal React charts in the [`@vaneui/ui`](https://vaneui.com) style: the same boolean props (`<BarChart lg success pill>`), the same tokens, light and dark mode, and no chart engine. Six charts cover most dashboards: `LineChart`, `AreaChart`, `BarChart`, `DonutChart`, `Sparkline` and `BarList`.

`@vaneui/ui` is a peer dependency: the charts use its `Card`, `Row`, `Col` and `Text` and read its colour tokens.

**[VaneUI docs](https://vaneui.com/docs)** · **[Installation](https://vaneui.com/docs/getting-started/installation)** · **[vaneui.com](https://vaneui.com)**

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
```

Each chart fills the width of its container and takes its height from the size, so put it in a `Card` or a grid cell. Every chart renders its full markup on the server, so the page shows the chart before any script runs. The charts are client components (`"use client"`), which a Server Component renders like any other. Pass `format` as `Intl.NumberFormat` options from a Server Component: a function cannot cross to the client.

### Data

- `LineChart`, `AreaChart` and `BarChart` take rows (`data`), the key of the label on the x axis (`x`) and the series to draw (`series`). By default every key with a number in the first row is a series, in order. A series is a key or `{ key, label, color, dashed }`. A missing value (`null`) leaves a gap in a line.
- `DonutChart` and `BarList` take `{ label, value }` items (`color` on a donut part).
- `Sparkline` takes a list of numbers.

### Props

All charts take a size, an appearance and the `aria-label`, `format` and `locale` props.

| Prop | Charts | What it does |
| --- | --- | --- |
| `xs` `sm` `md` `lg` `xl` | all | Plot height, line width, bar width, label size; `md` by default |
| `primary` `accent` `secondary` `tertiary` `success` `danger` `warning` `info` | all | The colour of a chart with one series; `accent` by default. Two or more series take the palette |
| `curveSmooth` `curveLinear` `curveStep` | line, area, sparkline | The line between the points; `curveSmooth` by default (it never overshoots the data) |
| `rounded` `pill` `sharp` | bar, sparkline, bar list | The data end of the bars; `rounded` by default |
| `stacked` | area, bar | Series on top of each other, so the top is the total; bar losses go below zero |
| `horizontal` | bar | Bars that run left to right |
| `highlight` | bar, sparkline | The index of the bar the story is about; the others take a lighter tint |
| `dots` | line | A dot on every point |
| `area` `bars` | sparkline | A fill under the line, or bars instead of a line |
| `noGradient` | area | A flat fill |
| `noGrid` `noXAxis` `noYAxis` | line, area, bar | Hide the grid or an axis |
| `legend` `noLegend` | line, area, bar, donut | The legend shows for two series or more; `legend` forces it, `noLegend` hides it |
| `noTooltip` | line, area, bar, donut | No hover values; the chart is then a static image with its data table |
| `monochrome` | line, area, bar, donut | Tints of the appearance instead of the palette |
| `format` | all | `Intl.NumberFormat` options, or a function from number to text |
| `locale` | all | The locale of the numbers; `en-US` by default, so server and client agree |
| `height` | all but donut | Plot height in px instead of the size's |
| `referenceLines` | line, area, bar | Dashed lines at a value: `[{ y: 160, label: "Target" }]` |
| `min` `max` | line, area, bar, sparkline | The ends of the value axis. The axis still reaches every value, so data is never cut off; a bar chart keeps zero |
| `onValueClick` | line, area, bar, donut, bar list | Makes the values pickable by click, tap, Enter or Space (see below) |
| `strings` | all | The words the chart writes itself, for translation (see below) |

### Clicks

`onValueClick` gets the value under the pointer, or the active one when Enter or Space is pressed:

```tsx
<BarChart
  data={signups}
  x="week"
  onValueClick={({ index, row, label, series }) => router.push(`/signups/${row.week}`)}
/>
```

`index` is the row's position in `data`, `row` the row itself and `label` its text on the axis. `series` is the key of the bar that was clicked in a bar chart, and missing elsewhere (a line or area click picks the whole point). A donut part and a bar list row give the item: on a bar list each row becomes a button. The keyboard hint gains "Enter selects the value." A chart with `noTooltip` has no active value and takes no clicks.

### Text and translation

A chart writes a few words of its own: the keyboard hint, "No data", the donut's table headings and the sparkline's name. `strings` replaces any of them:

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
| `part` `value` `share` | `Part`, `Value`, `Share`: the donut's table headings |
| `values` | `{count} values, from {first} to {last}`: the sparkline's name without an `aria-label` |

The generated chart names join the series names in English ("This year and Last year by month"), so pass `aria-label` in other languages. Numbers follow `locale`.

### Colours

The series palette is eight CSS variables, `--chart-1` to `--chart-8`, declared on the charts with a light and a dark step each. The order was checked for colour-blind separation in both modes. Slot 1 follows `--seed-accent`, so an app that seeds its accent colour gets it as the first series colour. Set a series colour with an appearance name (`color: "danger"`), a slot (`color: 3`) or any CSS colour.

Dark mode follows `@vaneui/ui`: `data-theme="dark"` on `<html>` or a wrapper switches every chart.

## Accessibility

- Every chart carries a visually hidden table of its data, with a caption, for screen readers.
- An interactive chart is one tab stop (`role="application"`) with a name and a hint. The arrow keys move between the points, Home and End jump to the ends, Escape hides the values, and a live region reads each point.
- Hover and keyboard show one card with every series at that point. A tap on a touch screen shows it until the chart loses focus.
- With `onValueClick`, Enter and Space pick the active value, and a bar list's rows are buttons.
- In Windows high contrast (`forced-colors`) the marks take the system text colour, and with reduced motion nothing animates.
- Identity is never colour alone: two series or more get a legend, and a dashed series draws as a dashed line.

## Development

```bash
npm install
npm test            # type-check + unit tests
npm run build       # ESM + CJS, dual types, the stylesheet, dist checks
npm run test:e2e    # browser tests on the prebuilt and the Tailwind build of @vaneui/ui, and screenshots
npm run playground  # a dashboard of every chart
```

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

[MIT](./LICENSE)
