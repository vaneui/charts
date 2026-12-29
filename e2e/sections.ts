/**
 * The fixture cards that sweep the x axis labels: label sets whose widest is not their longest,
 * names close to their room, other scripts, every width a name fits, more than 40 categories, and
 * 30 and 200 long names. Between them they hold about as many elements as every other card together
 * and most of the axis labels, each a container of its own, so a page that drew them took twice as
 * long to work out its styles. Specs do that often: a probe put in a card, or a row a tooltip adds or
 * takes away, works out the styles of the whole page again (a :has() rule of @vaneui/ui reaches every
 * element around the card). The fixtures page draws them only when `?sections=` names them (see
 * `mount` in fixtures/fixtures.tsx), and the specs that read them open that page.
 */
export const LABEL_SWEEPS = ["label-widths", "label-fit", "label-many", "label-scripts", "label-tight", "stress-long"];

/**
 * Cards drawn only on a page that names them, for the one spec that reads them: copies of charts
 * the other cards hold, each given a colour of the app's own (`UserMuted` in fixtures/fixtures.tsx,
 * read by render.spec.ts). They add no chart or prop of their own, so the specs that walk every card
 * (`FIXTURE_PAGES`) leave them out.
 */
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

/**
 * The pages that draw every fixture between them, for the specs that walk them all: the default
 * page, with every card but the label sweeps, and the page of the label sweeps. The cards drawn on
 * request (`ON_REQUEST`) are on neither.
 */
export const FIXTURE_PAGES: FixturePage[] = [
  { name: "the fixtures page", query: "", sweeps: false },
  { name: "the label sweeps page", query: sections(...LABEL_SWEEPS), sweeps: true },
];
