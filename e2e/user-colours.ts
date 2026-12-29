// An app's own `--chart-muted`, shared by the fixtures and the spec so both use the same values.

/** Far apart in OKLab and inside sRGB, so a mark drawn from the value moves when it changes. */
export const USER_MUTED = ["rgb(200, 30, 100)", "rgb(20, 150, 110)"] as const;

/** The className the class rule is written for. */
export const USER_MUTED_CLASS = "app-muted";

/** The surfaces the charts are drawn on: an outline Card and a filled Card of each appearance. */
export const USER_SURFACES = ["outline", "primary", "secondary", "tertiary", "accent", "success", "danger", "warning", "info"] as const;

/** Each chart that mixes a colour with `--chart-muted`, by the last part of its fixture id. */
export const USER_MUTED_CHARTS = ["highlight", "bars", "split", "donut", "spark"] as const;

/** The fixture id (`data-testid`) of a chart in the `user-muted-<way>` card. */
export const userMutedId = (way: "style" | "class", surface: string, chart: string) => `um-${way}-${surface}-${chart}`;
