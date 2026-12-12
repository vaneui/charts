# Changelog

All notable changes to `@vaneui/charts` are recorded here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package
follows semantic versioning: a new prop or chart is a minor release, a change to a prop name, a
default or the rendered markup is a minor while the version is below 1.0 and a major after it.

## Unreleased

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
- A stylesheet (`@vaneui/charts/css`), ESM and CommonJS builds, types for both, and an entry per
  chart (`@vaneui/charts/line`, `/area`, `/bar`, `/donut`, `/sparkline`, `/bar-list`).
