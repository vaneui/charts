// A colour of the app's own given to a chart, as the README tells an app to give `--chart-muted`:
// on the chart itself, in its `style` or in a rule for a `className` it gives the chart, after the
// chart stylesheet. The fixtures (`UserMuted` in fixtures/fixtures.tsx) and render.spec.ts share
// these, so the colours the spec asks for are the ones the charts were given.

/**
 * Two values an app might give `--chart-muted`, far apart in OKLab and in the sRGB gamut, so a
 * mark drawn from the value moves when it changes from one to the other. The fixtures give the first
 * through `style`; the spec gives the second, and both through a class rule.
 */
export const USER_MUTED = ["rgb(200, 30, 100)", "rgb(20, 150, 110)"] as const;

/** The className the class rule is written for. */
export const USER_MUTED_CLASS = "app-muted";

/** The surfaces the charts are drawn on: an outline Card and a filled Card of each appearance. */
export const USER_SURFACES = ["outline", "primary", "secondary", "tertiary", "accent", "success", "danger", "warning", "info"] as const;

/** Each chart that mixes a colour with `--chart-muted`, by the last part of its fixture id. */
export const USER_MUTED_CHARTS = ["highlight", "bars", "split", "donut", "spark"] as const;

/** The fixture id (`data-testid`) of a chart in the `user-muted-<way>` card. */
export const userMutedId = (way: "style" | "class", surface: string, chart: string) => `um-${way}-${surface}-${chart}`;
