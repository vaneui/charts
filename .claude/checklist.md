# Change checklist

What a change to a chart is checked against, by the test writer before the code exists and by the
reviewer before it merges. Each line is a place where a chart bug reached users because no test
looked there. A line that does not apply is skipped with the reason.

- **Fixture.** A new chart or prop has a fixture in `e2e/fixtures/fixtures.tsx`, which every e2e
  spec below reads.
- **Phone.** 320 and 375px and the cards' own widths: nothing runs out of its box, no label leaves
  the chart or covers another, the page does not scroll sideways (`phone.spec.ts`). 30 and 200
  categories with 25 to 30 character names (a `Stress` fixture): a cut label keeps its first three
  letters and the plot keeps half the chart.
- **Contrast.** Text 4.5:1 in light and dark on the card (`a11y.spec.ts`); a new colour token 3:1 on
  the card (`render.spec.ts`), with each seed in `SEEDS` and on each of the eight filled Cards in
  light and dark. A colour a mark reads from `@vaneui/ui` goes through the chart's own token.
- **Right to left.** Every check on `?dir=ltr` and `?dir=rtl` (`rtl.spec.ts`): the pointer picks the
  mark under it, the right arrow moves right, plots and scales run left to right, legends and bar
  lists follow the page.
- **Print.** Every element with a background in a chart root prints (`print-color-adjust: exact`,
  `print.spec.ts`).
- **Forced colors and reduced motion.** Marks, focus and the selected item still show; nothing
  animates.
- **Keyboard and screen readers.** The plot has a name and hint, the arrow keys move with a live
  region, the hidden data table holds every value, `noTooltip` makes it `role="img"`.
- **Edges.** The hover card at both ends of a narrow plot; scales, ticks and formats at millionths,
  counts from zero, a log scale at or below zero, every series hidden (`edges.test.tsx`, failing on
  any `console.error`).
- **Corners.** A new radius goes through `corner()` and `var(--br-scale, 1)` (`corners.test.tsx`).
- **Server markup.** No hydration warning (`?hydrate`, `hydration.spec.ts`); hooks stay out of the
  server modules (`scripts/check-dist.mjs`).
- **Props.** A new prop is in `CHART_PROP_KEYS` or consumed (`props.test.tsx`), has JSDoc, a README
  row and a CHANGELOG entry.
- **Screenshots.** `visual.spec.ts` snapshots change only after someone looked at the new pictures.
- **Comments.** One line of 120 characters at most, saying why, and only where the code cannot
  (`npm run check:comments`). No history and no retelling of the code or the test name.
