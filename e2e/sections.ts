/** On a page of their own: they hold as many elements as all other cards, and slow every style pass. */
export const LABEL_SWEEPS = ["label-widths", "label-fit", "label-many", "label-scripts", "label-tight", "stress-long"];

/** Drawn only on a page that names them. They add no chart or prop, so `FIXTURE_PAGES` leaves them out. */
export const ON_REQUEST = ["user-muted-style", "user-muted-class"];

/** The query that draws these cards and no others, by their ids (`data-fixture`). */
export const sections = (...ids: string[]) => `sections=${ids.join(",")}`;

/** A query string from its parts, the empty ones left out: `search("theme=dark", "")` is `?theme=dark`. */
export const search = (...parts: string[]) => {
  const query = parts.filter(Boolean).join("&");
  return query ? `?${query}` : "";
};

/** A page of fixtures: what the page draws, by its query. */
export interface FixturePage {
  name: string;
  query: string;
  /** the page of the label sweeps, which holds no other card */
  sweeps: boolean;
}

/** The pages that draw every fixture but the `ON_REQUEST` ones. */
export const FIXTURE_PAGES: FixturePage[] = [
  { name: "the fixtures page", query: "", sweeps: false },
  { name: "the label sweeps page", query: sections(...LABEL_SWEEPS), sweeps: true },
];
