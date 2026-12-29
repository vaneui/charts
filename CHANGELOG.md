# Changelog

All notable changes to `@vaneui/charts` are recorded here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package
follows semantic versioning: a new prop or chart is a minor release, a change to a prop name, a
default or the rendered markup is a minor while the version is below 1.0 and a major after it.

## Unreleased

### Changed

- Every comment in the shipped code, types and stylesheet is one line of at most 120 characters, so the
  editor describes each prop in one line.

## 0.5.0

`2026-12-29`

### Changed

- Every series colour and status colour now reaches 3:1 on the card in light and dark, as marks
  that carry data need. On a light card the orange, teal and amber series (slots 2, 3 and 4) and
  the warning colour were too faint (2.89, 2.42, 2.13 and 2.13:1): they are now a darker orange
  (`#f54900`, 3.60:1), a darker teal (`#009689`, 3.67:1), a dark amber (`#bb4d00`, 5.03:1) and a
  darker amber for warning (`oklch(66.6% 0.179 58.318)`, 3.20:1), so the degraded blocks of a
  `StatusTracker` and a `warning` chart on a light card are darker too. In dark, series 3 and 4
  are lighter (`#00bba7` and `#fe9a00`), so the first four series read apart for colour-blind
  readers: series 2 and 4 were 1.5 apart under deuteranopia, where they read as one colour, and
  series 1 and 3 4.9 apart under tritanopia. Each of the first four series and every two
  neighbours are now at least 5 apart (in OKLab, times 100) with typical vision, protanopia,
  deuteranopia and tritanopia, in light and dark. Slots 1 and 5 to 8, and the warning colour in
  dark, keep their colours. The darker light slots 2, 3 and 4 make some slots that are neither
  among the first four nor neighbours, which meet only in a chart of five or more series, read
  alike on a light card: slots 4 and 8 under protanopia and deuteranopia, and slots 2 and 8 and
  slots 3 and 6 under tritanopia. Light slots 3 and 5 no longer read alike under deuteranopia
  (slot 3 is `#009689`, where it was `#00bba7`), and light slots 1 and 7 under protanopia and
  deuteranopia, 6 and 8 under deuteranopia and 2 and 5 under tritanopia read alike before too. In
  dark, the lighter slots 3 and 4 make dark slots 3 and 5 read alike under deuteranopia (slot 3 is
  `#00bba7`, where it was `#009689`), and dark slots 3 and 6 under tritanopia and 4 and 8 under
  deuteranopia no longer do (dark slots 1 and 7, 2 and 8 and 6 and 8 under deuteranopia, 2 and 5
  and 2 and 8 under tritanopia and 2 and 8 under protanopia read alike before too). The README
  names them, in light and in dark.
- The labels under a plot follow its width at any width, where they changed in two steps (below
  480px and 220px) and a plot wider than 480px named no more than one 480px wide. The server works
  out the narrowest plot that holds each set of labels evenly spaced from the first, and the
  stylesheet shows the set with the most labels the plot's width holds: of 30 daily bars named
  `Dec 1` to `Dec 30`, a plot 1400px wide names each and one 700px wide every other one, where
  both named every 4th. A time axis's first or last date, too near an end of the plot to be centred
  on its point, now starts or ends at the plot's edge, where in 0.4.1 it started or ended at its own
  point: of 14 points every 30 seconds from 12:04:30 AM on an `md` chart, `12:05 AM` at 7.7% of the
  plot started at its point on every plot up to 480px wide, and is now centred on it down to about
  370px and starts at the plot's start below that. From 12:04 AM, `12:10 AM` at 92.3% of the plot
  ended at its point on plots over 220px and up to 480px wide, and now ends at the plot's end below
  about 370px. The markup of these labels changed: the categories of a line, area, bar or
  combo chart, the columns of a heatmap and the dates of a time axis. It holds up to 40 labels, and
  each `vane-chart-xlabel` now sits in a `vane-chart-xslot` span, which carries its point
  (`--vane-chart-pos`, a number in percent of the axis) and how its room changes from each set to
  the next sparser one (`--vane-chart-d1` up to `--vane-chart-d16`). The stylesheet works out its
  room on the slot (`--vane-chart-room`), and `--vane-chart-reach` and `--vane-chart-cap` on the
  first and the last label; the label itself has no `style`. The axis (`vane-chart-x`) carries the
  narrowest plot each set but the sparsest shows on (`--vane-chart-w1` up to `--vane-chart-w15`).
  `data-edge` now marks the label of the first category `start` and of the last one `end` (of a
  time axis, the first and the last date), and an only one by the end of the axis nearer its point
  (`start` up to the middle, `end` past it), also where it stays centred on its point; where the
  markup leaves out the last category or date, no label has `end`. Before, each
  label sat straight in the axis with its place and room in its own `style` (`--vane-chart-at` and
  `--vane-chart-room`, and below 480px and 220px `--vane-chart-at-2`, `--vane-chart-room-2`,
  `--vane-chart-at-4` and `--vane-chart-room-4`), `data-thin` (`2` or `4`) hid it below 480px or
  220px, `data-edge` (`start` or `end`) marked a label that started or ended at its place under a
  wide plot instead of being centred on it, and `data-edge-2` and `data-edge-4` (`start`, `centre`
  or `end`) gave its alignment below 480px and 220px. The value labels of a scatter chart and of
  horizontal bars keep their markup: `--vane-chart-at`, `data-edge` at the ends of the axis and, on
  a scatter chart, `data-thin` and `data-value`. An axis of more
  than 40 categories names every k-th category from the first, for the smallest k that names 40 or
  fewer, and leaves out the last one when it would be the 41st (of 41 days every one but the last,
  of 81 every 2nd but the last, of 200 every 5th), the same on every render. A plot shows all of
  those when they fit, and otherwise the most labels it holds among their every 2nd, 3rd and so on
  from the first, each with and without its last label (of 200 days every 5th, 10th, 15th and so
  on). A label's room is worked out from the widths its letters have in Inter, DejaVu Sans and
  Liberation Sans (Arial's metrics), the widest of the three, so in those fonts a name of 10
  characters or fewer is shown whole or left out, never cut. In a font wider than those, a short
  label may end in an ellipsis. Most Latin, Greek and Cyrillic letters, digits and punctuation
  count at their widths in each of the three. Any other character counts as 1em (a Chinese, Hebrew
  or Armenian letter) or 1.25em and more (an emoji, an arrow or another symbol), or as the widest
  the three draw it where that is wider (a Greek capital with a breathing mark, an Arabic letter
  at the end of a word: a letter of a script whose letters join counts at its widest form), and
  one that draws nothing (a combining accent, a joiner) as nothing, the same on the server and in
  the browser.
- The entries whose charts fit category labels under the plot carry the tables of letter widths the
  labels get their room from and the code that plans the labels with them, 5.1 to 5.3KB more each,
  minified and gzipped with react and `@vaneui/ui` left out (`npm run size`): the main entry grew
  from 19.1 to 24.4KB, `./line` and `./area` from 10.1 to 15.3KB, `./bar` from 10.2 to 15.4KB,
  `./combo` from 10.3 to 15.5KB and `./heatmap` from 6.0 to 11.1KB. `./funnel` and `./scatter`
  carry neither; they grew through the frame the x/y charts share, whose axis markup changed:
  `./funnel` grew from 4.7 to 4.8KB (81 bytes) and `./scatter` by 72 bytes, which leaves it at
  6.8KB. The stylesheet (`./css`) grew from 5.0 to 5.4KB, with the rules of these labels and the
  colours a filled surface gives the chart tokens (under Fixed). `./donut`, `./bar-list`,
  `./gauge`, `./segmented-bar`, `./sparkline` and `./status-tracker` keep their size.

### Fixed

- The one label of an x axis that names one thing has the whole plot for its room, over its mark,
  where near an edge of the plot it was cut short. A time axis whose span holds one round time
  names that time alone, often away from the middle of the plot: six and a half minutes of data
  every 30 seconds from 12:05:30 AM names `12:10 AM` at 69% of the plot, five minutes of it on an
  `xs` chart at 90%, and ten days from November 3 on an `xs` chart name `Nov 9` at 67%. In 0.4.1
  such a label was centred on its point and cut to twice its distance to the nearer edge of the
  plot, less 4px: `12:10 AM` at 90% of an `xs` chart ended in an ellipsis on every plot narrower
  than about 305px, a phone's among them. Near the start of a plot below 480px or 220px it started
  at its point instead, with the rest of the plot for its room, where centring on its point left
  it less room than its letters were counted to need: five minutes of data every 30 seconds from
  12:04:30 AM on an `xs` chart name `12:05 AM` at 10%, which started at its point on every plot
  below 480px. The label is now centred on its point where it fits there, and otherwise starts or
  ends at the plot's edge nearer its point, over it (`12:10 AM` at 90% ends at the plot's end on
  plots narrower than about 285px), and it ends in an ellipsis only when it is wider than the
  plot. A label in the middle of the plot, such as the one category or date of a chart of one row,
  was centred there with the whole plot less 4px for its room, and now has the whole plot.
- An axis label that fits its room is no longer cut short. The column of labels beside the plot
  (the values, and the row names of horizontal bars and a heatmap) holds the widest label, not the
  one with the most letters: `Wed` was cut to `W…` beside `Mon`, `500K` beside `1.5M`, and `Max`,
  `Will` and `Mo` beside `Jill`. Its hidden `vane-chart-sizer` now holds a copy of every label, one
  to a line, where it held the one with the most letters. The labels under the plot get room by the
  width of their letters rather than their count, so wide ones (tabular digits, capitals) no longer
  end in an ellipsis where narrow ones of as many letters would fit: 14 years on a 560px card and
  `WEDNESDAY` on a 600px one were cut by a pixel or two. A name of 10 characters or fewer is shown
  whole or left out at that width.
- A colour an app gives `--chart-muted` on the chart itself is drawn on a filled surface as off
  one. The 0.4.1 README said to set `--chart-muted` on a chart or on a wrapper around it. On a
  wrapper it changed nothing, since every chart declares it on its own root. On a chart in a filled
  Card, Section or table cell, a rule for a `className` given to the chart changed nothing either,
  whatever the order of the stylesheets: the chart stylesheet set the token for a filled surface in
  a `@scope` rule, which wins over a rule of the same specificity outside any, so the bars
  `highlight` dims, the steps of `monochrome` and their keys kept the muted colour the chart mixes
  from the fill and its text colour. Only a value in the chart's `style` was drawn there. The same
  held for the series colours (`--chart-1` to `--chart-8`), the status colours (`--chart-success`,
  `--chart-danger`, `--chart-warning`, `--chart-info`), `--chart-grid` and `--chart-surface`. The
  rule for a filled surface now sets colours of the chart's own, which the tokens read on the chart
  root, so a value in the chart's `style` or in a rule for a `className` given to the chart, after
  the chart stylesheet, is drawn on a fill as off one. A chart given no value of the app's draws
  the colours it drew before. The README now says to set `--chart-muted` on the chart itself.

## 0.4.1

`2026-12-26`

### Fixed

- Charts keep their colours when an app's bundler compiles `light-dark()` for browsers without it
  (lightningcss with older targets, as Next.js does by default). Such a build rewrites each light
  and dark pair of the palette into two variables that only a rule setting `color-scheme` sets,
  and `@vaneui/ui` sets it on `data-theme` elements alone. So on a page with no `data-theme`, or
  with `data-theme="light"` on `<html>`, every pair was no colour and the marks that read one drew
  nothing: bars, lines, areas, points, dots, donut and segmented bar parts, bar list bars, spark
  lines and bars, heatmap cells and scales, gauge values, shaded ranges, legend keys, the dimmed
  bars of `highlight` and the success and danger blocks of a `StatusTracker`. Slots 5 and 6
  and the warning colour, the same in light and dark, still drew, so a `DonutChart` showed only
  its pink and green parts. Dark pages and dark `data-theme` islands drew right. The chart roots
  now declare the light colours as plain values, and the light and dark pairs apply only on a
  chart inside or on a dark or system `data-theme` and a light one below the root, where
  `color-scheme` is set, the seed colours included. A browser without `light-dark()` (Safari
  before 17.5, Chrome before 123, Firefox before 120), which drew most of the palette as no colour
  on those light pages, now draws the light colours there too. A page whose own CSS sets
  `color-scheme` where `@vaneui/ui` sets none, such as `:root { color-scheme: light dark }` on a
  system that prefers dark, or a theme of the app's own (`data-theme="ocean"`) given
  `color-scheme: dark`, drew the dark chart colours on the light `@vaneui/ui` cards, and a chart
  in a shadow root whose host has no `data-theme`, inside a dark `data-theme` (the page or a
  wrapper), followed the dark `color-scheme` it inherits; the charts there now draw the light
  colours, as the cards do, and in the shadow root as its `@vaneui/ui` text does (its cards keep
  the dark raised background there, which `@vaneui/ui` lets through the host, and the default
  light colours keep 3:1 on it).

## 0.4.0

`2026-12-19`

### Changed

- A `ScatterChart` thins its x value labels by the width of its plot instead of the whole chart,
  like the category labels of the other charts: every 2nd hides below a 360px plot and all but
  every 4th below a 220px one. Before, they thinned below a 400px and a 240px chart, as 0.3.0
  said, so y axis labels that narrow the plot did not count, and a chart with `noYAxis` between
  361 and 400px wide hid every 2nd label that it now shows.

### Fixed

- A printed chart keeps its data. Bars, heatmap cells, status blocks, segments, bar list bars,
  scatter points, spark bars, the point dots (`dots` on `LineChart`, `AreaChart` and
  `ComboChart`, and the end dot of a line `Sparkline`), shaded ranges and legend keys are drawn as
  backgrounds, which a browser leaves out of a printout unless the page asks for exact colours.
  So `BarChart`, `FunnelChart`, `Heatmap`, `ScatterChart`, `SegmentedBar`, `StatusTracker` and
  `BarList` printed their axes and labels with no marks, a `Sparkline` of `bars` printed nothing,
  and a `ComboChart` printed its lines without its bars or dots. The marks drawn in SVG (the lines
  and areas of `LineChart` and `AreaChart`, the ring of `DonutChart`, the arc of `Gauge`, the line
  of a `Sparkline`) printed, and those charts lost only what they draw as backgrounds: their
  dots, legend keys and shaded ranges. The chart roots (`LineChart`, `AreaChart`, `BarChart`,
  `ComboChart`, `ScatterChart`, `DonutChart`, `SegmentedBar`, `FunnelChart`, `Heatmap`,
  `StatusTracker`, `BarList`, `Sparkline`, `Gauge`) now set `print-color-adjust: exact`.
- Charts on a right-to-left page (`dir="rtl"`) point at the right item. `StatusTracker` and
  `SegmentedBar` laid out their blocks and parts from the right while the pointer, the arrow keys
  and the tooltip counted from the left, so hovering Nov 1 named Nov 30 and hovering Europe named
  Asia. `FunnelChart` wrote its step names under the mirrored bars, a horizontal `BarChart` put its
  names on the far side of the plot, `BarList` bars grew from the value instead of the name (and
  animated from that side), `Gauge` wrote its minimum under the full end of the arc, the `Heatmap`
  scale put its low value next to the darkest shade, `Sparkline` bars ran backwards, and the shares
  in a `SegmentedBar` legend sat away from the end of their rows. Plots, tracks and scales now run
  left to right on every page, like their axes; legends, bar lists and a donut's parts follow the
  page. Axis labels, step names and reference labels of every chart take the direction of their
  own text, so a Hebrew or Arabic name ending in a Latin word reads from its first letter on
  either page (before, it was ordered by the page's direction).
- Very small values read right. Values below a millionth got ticks rounded to six decimals, so a
  chart of 0.0000002 to 0.0000005 wrote the ticks "0.000001, 0, 0, 0", stacked its grid lines and
  made React report duplicate keys; and the default format wrote every value below 0.005 as "0" in
  the tooltip, the data table and the axis. Ticks keep 12 significant digits, the default format
  keeps two significant digits below 0.01, and axis labels get the decimals that keep every tick
  apart (compact ones too: 100,100 and 100,200 no longer both read "100K") unless `format` sets
  digits of its own (`LineChart`, `AreaChart`, `BarChart`, `ComboChart`, `ScatterChart`; values in
  every chart's tooltip and table).
- A `LineChart` no longer pads its axis across zero. It wrote a -20 tick under a chart of
  sign-ups that start at 0, and a 10 tick over a chart of losses that end at 0 (0, -12, -30).
  The room under the lowest value and over the highest one now stops at zero, as on a
  `ScatterChart`; `min` and `max` still set the ends.
- On a log scale a reference line at zero or below was drawn along the top of the plot, labelled
  with its value ("Zero 0"). A reference line the axis has no place for is now left out
  (`LineChart`, `ScatterChart`).
- With every series hidden through `legendToggle`, the plot of a `LineChart`, `AreaChart`,
  `BarChart` or `ComboChart` stayed a tab stop that announced an empty point ("Jan: "). It is now
  a picture (`role="img"`) until a series is shown again, as on a `ScatterChart`.
- In a `Heatmap`, Left and Right ran on into the next or previous row. They now stop at the ends of
  the row, Home and End go to the ends of the row, and Control+Home and Control+End to the first
  and last cell (before, Home and End went to the first and last cell).
- Rounded corners follow `--br-scale`, as every `@vaneui/ui` corner does. The `BarList` and
  `SegmentedBar` tracks followed it, but the bars of `BarChart` and `ComboChart`, `FunnelChart`
  steps, `Heatmap` cells, `StatusTracker` blocks and `Sparkline` bars kept fixed 3 to 5px corners,
  and so did the legend keys, the `legendToggle` buttons, the hover band, the heatmap scale and the
  focus ring: at `--br-scale: 0` the charts stayed round inside square cards. A `pill` and a
  `sharp` shape keep their corners.
- Category labels fit the plot. A category axis wrote every label whatever their number or length
  and thinned them only by the chart's width, so 30 days overlapped in pairs, 200 points piled up
  in one smear, and a long first or last name ran past the edge of the card. `LineChart`,
  `AreaChart`, `BarChart`, `ComboChart` and `Heatmap` now name as many categories as fit their
  length, evenly spaced from the first, and fewer under a plot narrower than 480px or 220px (the
  plot's width, so long row names that narrow it count). Each label sits over its own category,
  centred on its bar, column or point, and ends in an ellipsis past the room to its neighbours.
  Only the first and the last category's labels start or end at the plot's edge, when they need the
  room, and the last label shown is left out at a width that leaves it too little room. A time axis
  (`x` of dates) thins its ticks the same way and writes each label at its own time. The tooltip,
  the live region and the data table still name every category.
- Long names beside horizontal bars (`BarChart horizontal`) or heatmap rows took the whole width of
  the chart, leaving a plot of a few pixels with its value labels on top of each other. The name
  column now takes at most 40% of the chart and its names end in an ellipsis; every row is still
  named.
- A seeded colour keeps 3:1 on the card. `--seed-accent` (slot 1) and `--seed-success`,
  `--seed-danger`, `--seed-warning` and `--seed-info` (the status marks) were drawn as given in
  both schemes, so a dark brand seed drew lines at 1.7:1 on a dark card and a pale one at 1.3:1 on
  a light card. Every chart now draws a seed at a lightness that keeps 3:1 on the card in each
  scheme, keeping its hue, and leaves a seed that already has it unchanged (in browsers with
  relative colours; others draw the seed as before).
- Charts on a filled surface keep their marks readable. On a `filled` Card or Section the palette
  sat on a fill it was never checked against: slot 1 on a filled accent card was the fill's own
  colour (1:1), most slots and status colours stayed under 2:1 on every fill, the plot's focus ring
  disappeared on an accent fill, and the active outlines, reference lines and the primary,
  secondary and tertiary appearances drew in the page's text colour. On a filled surface every
  slot and status colour now takes a quarter of its hue over the surface's text colour (3:1 or more
  on every fill in light and dark), the grid, baseline, outlines, reference lines, empty heatmap
  cells and focus ring take the text colour, and the hover card takes the fill so its keys match
  the marks. An outline Card inside the fill draws the full palette again. Applies to every chart
  (`LineChart`, `AreaChart`, `BarChart`, `ComboChart`, `ScatterChart`, `DonutChart`,
  `SegmentedBar`, `FunnelChart`, `Heatmap`, `StatusTracker`, `BarList`, `Sparkline`, `Gauge`).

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
