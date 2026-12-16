# Changelog

All notable changes to `@vaneui/charts` are recorded here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package
follows semantic versioning: a new prop or chart is a minor release, a change to a prop name, a
default or the rendered markup is a minor while the version is below 1.0 and a major after it.

## Unreleased

## 0.3.0

`2026-12-16`

### Added

- `sizeFormat` on `ScatterChart`: how the `size` values of a bubble chart are written, as
  `Intl.NumberFormat` options or a function, like `format` and `xFormat`.
- `ScatterChart`'s `x`, `y` and `size` take `{ key, label }` as well as a key, like a series, to
  name the values in the tooltip, the screen reader text, the data table headings and the chart's
  accessible name. Before, the names were always the keys in words, so a `mrr` key read "Mrr".
  The new `ScatterChartKey` type describes them.
- The `--chart-muted` token: the gray that dimmed bars and monochrome steps mix with, 3:1 on the
  card in light and dark. Set it on a chart or a wrapper to change it.

### Fixed

- The hover card stays inside the chart at any width, from the pointer, a tap or the arrow keys.
  It opens towards the side of the point with more room and moves in from the plot's edge when the
  room runs out; before, it opened to the right of any point left of 55% and ran up to 36px past
  the screen on a phone, so the values were cut off and the page scrolled sideways while it showed.
  In a chart narrower than 420px the card of a scatter point, heatmap cell, horizontal bar or donut
  part sits above or below the point instead of over it, and a donut's card opens beside the ring
  instead of on top of it.
- A reference line's label no longer hides the marks under it. It sat above the bars and lines in
  an opaque box of the card colour, so an "Average" label at the end of the line cut a band out of
  the bars and line ends under it. It now has no box: a thin halo in the card colour keeps the
  text readable and the marks show between the letters. In forced colours, where browsers draw no
  text shadows, it keeps its box.
- In forced colours (Windows high contrast) the series stay apart. Every mark took the system
  text colour, so the lines of a multi-series chart, the parts of a stacked bar, the segments of a
  donut and the groups of a scatter chart were the same ink, and so were their keys in the legend
  and the hover card; a segmented bar kept its colours while its keys turned to ink. Each series
  now keeps a pattern by its place in the chart: a dash pattern for lines (a `dashed` series keeps
  its dashes), a hatch for bars, segmented-bar parts and donut segments, and a shape for scatter
  points (circle, square, diamond, filled, hollow or hatched). The keys draw the same pattern.
- A bubble chart writes its sizes as plain numbers. The tooltip, the screen reader text and the
  data table wrote them with the y axis's `format`, so a seat count read "Seats $25" next to a
  revenue axis. `sizeFormat` sets their format.
- A scatter chart's x axis thins its value labels on a narrow chart: every 2nd hides below 400px
  and all but every 4th below 240px, like the category labels of the other charts. Before, every
  label stayed at any width, so on a phone "80%" and "100%" ran into each other.
- A shaded range's label stays inside its band. It was written on one line from the band's start,
  so in a narrow band ("Pricing test" over two months on a phone) it ran past the band over the
  months after it. It now wraps to the band's width, and in a band narrower than 72px it runs up
  the band.
- The bars `highlight` dims and the steps of `monochrome` keep 3:1 against the card, with their
  legend keys. They were tints of the colour over transparent, which faded towards the card: the
  dimmed bars of a bar chart or sparkline were 1.5 to 1.6:1, and the lightest monochrome part 1.7
  to 1.9:1, in light and dark. Both now mix the colour with a new `--chart-muted` token, a gray at
  3:1 on the card. Monochrome runs from the colour towards the text colour (darker in light,
  lighter in dark) down to that muted step, so its first series is no longer the plain appearance
  colour.

## 0.2.0

`2026-12-14`

### Added

- `SegmentedBar`: one total split into parts along a single bar, each part as long as its share,
  with a list of the parts and their values and shares under it (`inlineLegend` puts names and
  shares on one wrapping line, `noLegend` drops the list and shows the values on hover). It takes
  `{ label, value, color }` items like `DonutChart`, the size, appearance and shape props,
  `monochrome`, `format`, `locale`, `noTooltip`, `renderTooltip`, `onValueClick`, `strings` and
  `animate`, explores by pointer and arrow keys, and carries a hidden data table. Import it from
  `@vaneui/charts` or `@vaneui/charts/segmented-bar`.

### Changed

- The package's `author` field names VaneUI with the contact address
  [hello@vaneui.com](mailto:hello@vaneui.com) and https://vaneui.com, so npm and package tools show
  where to write, and the README links it next to the docs. The `author` field was empty before.

## 0.1.1

`2026-12-12`

### Fixed

- The changelog in the package lists the 0.1.0 changes under their version; it showed them as
  unreleased. No code changed.

## 0.1.0

`2026-12-12`

### Added

- `LineChart`, `AreaChart` (`stacked`, `noGradient`), `BarChart` (`stacked` with losses below
  zero, `horizontal`, `highlight`), `DonutChart` (a centre slot and a list of the parts),
  `Sparkline` (`area`, `bars`) and `BarList`.
- The `@vaneui/ui` boolean props: sizes `xs` to `xl`, the eight appearances, `rounded`, `pill`
  and `sharp` for bars, and `curveSmooth`, `curveLinear` and `curveStep` for lines.
- Toggles: `noGrid`, `noXAxis`, `noYAxis`, `legend`, `noLegend`, `noTooltip`, `dots`,
  `monochrome`. Values: `format` (`Intl.NumberFormat` options or a function), `locale`, `height`,
  `referenceLines`, `aria-label`.
- An eight-colour series palette (`--chart-1` to `--chart-8`) with light and dark steps; slot 1
  follows `--seed-accent`.
- Hover, touch and keyboard values in one card, a live region for keyboard moves, a hidden data
  table on every chart, high contrast and reduced motion styles.
- `onValueClick` on `LineChart`, `AreaChart`, `BarChart`, `DonutChart` and `BarList`: a click,
  a tap, Enter or Space gives the value (`index`, `row`, `label`, and the bar's `series`); a bar
  list's rows become buttons.
- `strings` on every chart, to translate the words a chart writes itself (the keyboard hint,
  "No data", the donut's table headings, the sparkline's name).
- `min` and `max` on `LineChart`, `AreaChart`, `BarChart` and `Sparkline`: the value axis reaches
  them and still covers every value.
- `ComboChart`: bars and lines on one value axis (`bars`, `lines`).
- `ScatterChart`: points by two numbers, a bubble chart with `size`, colour groups with `group`,
  point names with `label`, and `xFormat` for the x values.
- `FunnelChart`: each step's share of the first above its bar, the previous step as a faint bar
  behind it, and the conversion from the step before in the tooltip and table.
- `Heatmap`: rows of cells shaded by value, `columns` for their order and names, a colour scale,
  and arrow keys that move in both directions.
- `Gauge`: a half-circle meter (`role="meter"`) with `min`, `max`, a centre slot and `noLabels`.
- `StatusTracker`: one block per period in the status colours (`success`, `warning`, `danger`,
  `neutral` for no data), with an optional `note` per period.
- A time axis: `Date` values in `x` (ISO strings and millisecond numbers with `timeAxis`), ticks
  on round times, and `timeZone` (UTC by default).
- `logScale` on `LineChart`, `AreaChart` and `ScatterChart`.
- `referenceRanges`: shaded bands between two values or two x values, with a label.
- `legendToggle`: legend names become buttons that hide or show a series.
- `renderTooltip`: your own content in the hover card; the card, its place and the keyboard stay.
- `animate`: the marks grow or draw in on first show, in CSS only, and not with reduced motion.
- New `strings` keys for the new charts: `series`, `step`, `conversion`, `period`, `status`,
  `success`, `warning`, `danger`, `neutral`.
- A stylesheet (`@vaneui/charts/css`), ESM and CommonJS builds, types for both, and an entry per
  chart (`@vaneui/charts/line`, `/area`, `/bar`, `/combo`, `/scatter`, `/donut`, `/funnel`,
  `/heatmap`, `/gauge`, `/status-tracker`, `/sparkline`, `/bar-list`).
