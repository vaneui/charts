# CLAUDE.md — @vaneui/charts

## What this is

`@vaneui/charts` is a small React chart package in the `@vaneui/ui` style: `LineChart`, `AreaChart`, `BarChart`, `ComboChart`, `ScatterChart`, `DonutChart`, `SegmentedBar`, `FunnelChart`, `Heatmap`, `Gauge`, `StatusTracker`, `Sparkline` and `BarList`, configured with the same boolean props as the components (`<BarChart lg success pill stacked>`). It has no chart engine and no runtime dependencies: peers are `@vaneui/ui` (^1.10) and React 18 or 19. See [vaneui/vaneui's CLAUDE.md](https://github.com/vaneui/vaneui/blob/main/CLAUDE.md) for the props API, tokens and component defaults it builds on.

## Commands

Node 24 (`.nvmrc`).

```bash
npm test               # tsc --noEmit + jest (jsdom)
npm run build          # rollup (ESM .mjs + CJS .cjs, preserveModules), types (.d.mts + .d.cts), the stylesheet, scripts/check-dist.mjs
npm run check:package  # publint --strict + attw on the packed tarball; run after a build
npm run test:e2e       # Playwright: builds e2e/fixtures and serves them on :4174
npm run size           # min + gzip per entry (react and @vaneui/ui external)
npm run playground     # vite dev server with a dashboard of every chart
node scripts/glyph-widths.mjs  # rewrite src/glyphs.ts from the e2e fixtures' fonts (needs the Playwright Chromium)
```

Run `npm test`, `npm run build`, `npm run check:package` and `npm run test:e2e` before reporting work complete. `@playwright/test` and `playwright-core` are pinned to the same exact version (`@axe-core/playwright` brings its own `playwright-core` otherwise, and the `Page` types stop matching); bump them together.

The e2e run is Chromium only unless `E2E_ALL_BROWSERS` is set (CI sets it and adds WebKit and Firefox; the cloud cannot download those browsers). `e2e/visual.spec.ts` compares each fixture with a Chromium screenshot in `e2e/visual.spec.ts-snapshots/`; the fixtures load a bundled font so the pictures match on any Linux machine. Update them with `npx playwright test e2e/visual.spec.ts --update-snapshots` only after looking at the new pictures. `?hydrate` on the fixtures page renders the server markup first and hydrates it (`e2e/hydration.spec.ts` fails on any hydration warning). CI runs the unit and Chromium tests again on React 18 (`react-18` job in `test.yml`).

## Structure

```
src/
├── core.ts        # props lists (SIZES, APPEARANCES, SHAPES, CURVES), GEOMETRY per size, colours, formats, linear/log scales, time axis, paths, CHART_PROP_KEYS
├── frame.tsx      # Key, Legend (toggle buttons), Tooltip, DataTable, Frame (y labels | plot, x labels or an xAxis slot), GridLines, ReferenceLines, ReferenceRanges
├── explore.ts     # useExplore: pointer, touch and keyboard values (a 2D grid with `columns`), live region, hint; useHidden for legend toggles ("use client")
├── cartesian.tsx  # shared props and setup of the x/y charts (series, dates, labels, table, legend)
├── glyphs.ts      # how wide each character is drawn in Inter, DejaVu Sans and Liberation Sans, for the x axis labels (`textEm`); written by `node scripts/glyph-widths.mjs`, never edited by hand
├── lineArea.tsx   # LineChart and AreaChart renderer
├── bar.tsx        # BarChart and useBars, which ComboChart builds on
├── line.tsx, area.tsx, combo.tsx, scatter.tsx, donut.tsx, segmented-bar.tsx, funnel.tsx, heatmap.tsx, gauge.tsx, status-tracker.tsx, sparkline.tsx, bar-list.tsx   # one entry per chart
├── index.ts       # barrel
├── charts.css     # tokens (--chart-1..8, status, grid) and all chart layout; built to dist/charts.css
└── tests/         # jest: core, cartesian, simple charts, explore, props leaks, server render, package shape
e2e/               # Playwright specs (render, charts, a11y, hydration, light-dark, visual screenshots) + fixtures pages (prebuilt and Tailwind builds of @vaneui/ui, and the Tailwind build with the published stylesheet compiled without light-dark())
playground/        # vite dashboard
```

## Rules

- **VaneUI props, not Tailwind classes.** Use `Text`, `Row`, `Col`, `Card` with their boolean props. The chart's own elements carry only `vane-chart-*` classes styled in `src/charts.css`: a consumer's Tailwind build never scans this package, so a utility class here would not exist in their CSS (the e2e `tailwind` project checks this).
- **Every colour is a token** (`--chart-*` or a `@vaneui/ui` `--color-*`). Declare chart tokens on `.vane-chart, .vane-chart-spark, .vane-chart-gauge` (every chart root), never on `:root`. A colour with a light and a dark step is a plain light value there and a `light-dark()` pair only in the rule for the `data-theme` elements that set `color-scheme` (dark, system, light below the root): an app's bundler that compiles `light-dark()` for older browsers turns a pair anywhere else into no colour (`e2e/light-dark.spec.ts`, the `lowered` project). The palette is checked in `e2e/render.spec.ts`: every slot and status colour at 3:1 on the card, and the first four slots and every two neighbours apart with typical vision and simulated protanopia, deuteranopia and tritanopia (`e2e/color-vision.ts`), in light and dark; a palette change runs those tests and keeps `e2e/light-dark.spec.ts` green, which reads the palette from `src/charts.css`.
- **No measuring.** Geometry is percentages on a 0..100 SVG box plus HTML positioned in percent, so the server markup is final and nothing reads layout in script except the pointer position in `explore.ts`.
- **Comments are one line:** a comment has at most 120 characters and says only why, when the code cannot. Make the code clear first: a better name, a small function. No history, no measurements, no retelling of the code; those go in the commit message. A JSDoc has one line for its text and one per tag. `npm run check:comments` (part of `npm test`) fails on a longer one.
- **"use client".** The rollup plugin adds `"use client"` to every module that imports `react` at runtime: the chart entries, `lineArea` and `explore`. `index`, `core`, `frame` and `cartesian` import no `react` (only the JSX runtime) and stay server modules; keep hooks out of them. `scripts/check-dist.mjs` checks both lists in `dist`. `format` as `Intl.NumberFormat` options works from a Server Component; a function does not cross to the client.
- **Props never leak to the DOM.** Every chart prop is in `CHART_PROP_KEYS` or consumed explicitly; `props.test.tsx` fails on a leak. A new prop goes in the matching interface in `core.ts` or the chart file, with JSDoc, in the README props table and in the CHANGELOG.
- **Accessibility stays complete:** the hidden data table on every chart, a name and hint on the interactive plot, keyboard moves with a live region, `noTooltip` → `role="img"`, forced-colors and reduced-motion styles.
- **Done means phone, dark and edge.** A new chart or prop gets a fixture in `e2e/fixtures/fixtures.tsx`, and with it: `e2e/phone.spec.ts` draws every fixture as wide as a 320 and a 375px phone and checks that nothing runs out of its box, no label leaves the chart or covers another, and the page does not scroll sideways; `a11y.spec.ts` runs axe (text contrast included) in light and dark on the card; a new colour token goes in the palette test in `render.spec.ts` (3:1 on the card); anything that floats (the hover card) is checked at both ends of a narrow plot. A check asserts what a reader needs (inside the box, 3:1), never today's output: a test that pins the current value passes on the bug. A known gap is pinned at its measured value with the reason (the `cardsGap` of a shadow root in a dark page, in `e2e/light-dark.spec.ts`).
- **Beyond phone, dark and edge.** A chart or a change also gets, where it applies: a case in `e2e/rtl.spec.ts` (every check on `?dir=ltr` and `?dir=rtl`: the pointer picks the mark under it, the right arrow moves right, scales put their ends where the marks are; plots, tracks and scales run left to right on every page while legends, bar lists and a donut's parts follow the page; a new track sets `direction: ltr` and a new label in one `unicode-bidi: plaintext`); `e2e/print.spec.ts` (every element with a background in a chart root has `print-color-adjust: exact`); a `Stress` fixture with 30 and 200 categories and 25 to 30 character names, which `phone.spec.ts` checks at 320, 375px and the cards' own widths (no overlap, a cut label keeps its first three letters, the plot keeps half the chart); `var(--br-scale, 1)` on any new radius (through `corner()` in `core.ts`, covered by `src/tests/corners.test.tsx` and the "corners" test in `render.spec.ts`); cases in `src/tests/edges.test.tsx` for a change to scales, ticks, formats or keys (millionths, counts from zero, a log scale at or below zero, every series hidden, the ends of a grid; a test that renders data fails on any `console.error`); and 3:1 for a new colour on the card with each seed in `SEEDS` and on each of the eight filled Cards in light and dark. A colour a mark reads from `@vaneui/ui` goes through the chart's own token (`--vane-chart-ink`, `--vane-chart-focus`), which a filled surface replaces. Axis labels go through `fitLabels` / `categoryLabels` (`src/cartesian.tsx`), checked from the markup in `src/tests/labels.test.tsx`.
- **Fix the family.** Before closing a bug, name the mistake (a label that never thins, a tint mixed over transparent, a token checked only in light) and look for it in every chart: `core.ts`, `frame.tsx` and `charts.css` are shared, so the same mistake usually sits in the siblings. Fix them or add the fixture that shows they are fine, in the same change.
- Record every change a consumer can notice in `CHANGELOG.md` under `Unreleased`.

## Three roles: tests, code, review

A change to `src/` is written by three agents (`.claude/agents/`), each in a fresh context with only
the tools its job needs, because one agent that writes the code, its tests and its checklist shares
its own blind spots with all three:

1. **`test-writer`** writes the tests first, from the ask and `.claude/checklist.md`, and shows that
   each fails on the current code. It edits test files only (`src/tests`, `*.test.*`, `e2e/`).
2. **`implementer`** makes those tests pass. It cannot edit a test; a test it thinks is wrong goes
   back to the test writer.
3. **`reviewer`** reads the diff against `.claude/checklist.md` in a fresh context, runs the checks
   and returns a verdict. It is read-only. A merge to `main` waits for its `pass`; so does `prod`.

`.claude/hooks/role-guard.mjs` holds each role to its files. As a `PreToolUse` hook in each agent's
frontmatter it refuses the plain ways to write outside the role's files (the edit tools, redirects,
`cp`, `mv`, `rm`, `sed -i`, `tar`, `rsync`, editors; a folder as a whole only when every file in it
is the role's; a glob by the files it matches now; a path or a command named only when the command
runs, and the files `xargs` adds), git commands that change history, `gh` and `curl` calls that
change GitHub (also through `npx`, `npm exec`, `find -exec` and the other wrappers), package installs
(`npm ci` and a bare `npm install` too), more writing commands (`sort -o`, `sponge`, compressors,
archivers, `awk -i inplace`) and `--fix` runs. The test configuration belongs to the test writer, and no role edits the gate itself
(everything under `.claude` but the rules, `.mcp.json`, `.github/`, the release check, `.npmrc`,
any `.gitattributes`), nor `node_modules`. Start a role at the repository root: its
hook runs `node .claude/hooks/role-guard.mjs` from there and refuses every call when it cannot run.

A script can still write anywhere, so the main session checks each role's work with one copy of the
guard, taken from `HEAD` before the first role, which no role can change, and commits that role's
work on its own right after:

```bash
git fsck --no-dangling --no-progress  # must print nothing: a rewritten object changes what git show returns
guard="$(mktemp -d)/role-guard.mjs"
git --no-replace-objects show HEAD:.claude/hooks/role-guard.mjs > "$guard"
[ "$(git hash-object "$guard")" = "$(git rev-parse HEAD:.claude/hooks/role-guard.mjs)" ] && sha256sum "$guard"
node "$guard" snapshot                # before each role, with nothing uncommitted; prints a digest
node "$guard" verify code <digest>    # after it (tests, code or review)
```

The copy sits in the temporary directory, where roles may write, so `sha256sum "$guard"` must print
the first sum again before every `snapshot` and `verify`. `snapshot` refuses a tree with uncommitted
changes or an object store that fails `git fsck`, and empties the caches the checks read
(`*.tsbuildinfo`, `.eslintcache`, `.cache`, the caches in `node_modules`, and Jest's and tsx's caches
in the temporary directory), so the next role and the reviewer run the checks without
anything a role left there.

`verify` first compares, without running any program, what git runs or reads (the git program the
snapshot found on `PATH`, and everything under `.git` but objects, refs and logs: config, hooks,
info, a merge or rebase left in progress), the files outside the repository that git, npm, the shell
and Claude Code read (git's and npm's global settings and the files they include, shell startup
files, Claude settings, agents, skills, commands, hooks and `CLAUDE.md` files in the home folder and above
the repository, the programs on `PATH`), the work tree and the root `node_modules`. Only when none of
those changed does it run git, by that program's absolute path with fsmonitor and hooks off, for the
index, every ref (replace refs too), `git fsck` and the git status of the checkouts next to this one.
It hashes every file of the work tree, tracked, untracked and ignored alike, a `node_modules` below
the root too, so neither git's stat cache, an index flag nor a `.gitignore` hides a change from it,
and it lists a new file that git ignores. It compares the root `node_modules` package by package
from the size, change time and mode of each file, and the `scripts` of `package.json`. It leaves out
`.git`, log files and the caches. In what the checks write (`GENERATED` in the guard, the coverage and
test reports) it hashes only the files a check loads from anywhere: a test or a mock there fails, and
the rest are listed. It lists apart, for the main session to read: a file the build rewrites
(`BUILD_OUTPUTS`, kept only when the change is meant), the files that steer the checks and the roles
(`CLAUDE.md`, `package.json`, `package-lock.json`, `.claude/rules/`) and a change in the git status
of the checkouts next to this one. It does not see other files outside the repository, a process a
role left running or a push. The roles run with the session's credentials,
so this is a guard against a role straying from its job, not a sandbox. The main session hands the
work from one role to the next and does not write the code or the tests itself.
`node --test .claude/hooks/role-guard.test.mjs` tests the guard. Changes to tests, docs or tooling alone skip the implementer.

**Before prod**, the reviewer reads everything the version ships (`<previous tag>..HEAD`) and its
verdict is saved word for word as `.claude/reviews/<version>.md`. `npm run check:review` (a step of
`npm-publish-stable.yml`) refuses to publish without that record, without `Verdict: pass`, when its
`Range:` does not run from the previous release (the highest stable version below this one on npm,
and its tag) to the reviewed commit, or when anything but the release files (the CHANGELOG, the README, the review records
and the `version` fields) changed after the commit it names. The record holds exactly one `Commit:`
line with the full 40-character id, one `Verdict:` line and one `Range:` line. The workflow runs the
check in a job of its own before anything of the release commit runs (no install, test or build),
with Node and git alone, and only when the check is the same file in the reviewed commit; publishing
waits for that job. A release commit that rewrites the workflow itself still runs its own workflow:
a branch ruleset on `prod` on GitHub is what stops that. Merges to `main` are made locally, so their
gate is the main session's rule: no merge before the reviewer's `pass` on the branch, with the
verdict in the pull request. An alpha published from
`main` is not gated.

## Release policy

- `git push origin main` runs the checks and publishes an alpha while the `package.json` version is not on npm. `git push origin main:prod` publishes the stable release, tags it and creates the GitHub release. It needs the reviewer's record of that version (`.claude/reviews/<version>.md`).
- The first version of the package is published by hand (Trusted Publishing cannot create a package); until it exists on npm, the alpha workflow skips the publish. After that, add the Trusted Publisher entry on npmjs.com.
- **Only a patch bump may be released without asking.** A minor or major needs the maintainer's yes, and the maintainer picks the number.

## Third-party UI frameworks

Do not name third-party UI frameworks, chart libraries or component libraries anywhere in this repository, and do not link to them. Describe the technical behavior generically instead.

## Nothing private in GitHub content

Nothing private goes into anything pushed to or posted on GitHub: code comments, committed files, commit messages, branch names, PR titles and descriptions, PR / issue / review comments, and releases and release notes.

- No personal data: no real names, email addresses or phone numbers of the user or anyone else. GitHub `@handles` are fine.
- PR attribution keeps only the `claude-projects-attribution` marker line. Drop the `_Requested by **<name>**_` line and its project thread link.
- No claude.ai session, thread, project or artifact links; no links into private repos, dashboards or docs.
- No local paths: no absolute drive or home-directory paths, temp or scratchpad dirs, or Claude project-file paths. Use repo-relative paths, or `../<repo>` for a sibling checkout.
- Commit messages carry no `Claude-Session:` trailer.

## Attribution

- Never write "Generated with Claude Code" or "Generated by Claude Code" in PR descriptions, comments, commit messages, release notes or files.
