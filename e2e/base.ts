import { test as base, expect, type Locator, type Page } from "@playwright/test";

/** The page each project renders the fixtures on (see playwright.config.ts). */
export const test = base.extend<{ harnessPage: string; open: (query?: string) => Promise<void> }>({
  harnessPage: ["/index.html", { option: true }],
  open: async ({ page, harnessPage }, use) => {
    await use(async (query = "") => {
      await page.goto(`${harnessPage}${query}`);
      await expect(page.locator(".vane-chart").first()).toBeVisible();
    });
  },
});

export { expect };

/** A chart by its fixture id. */
export const chart = (page: Page, id: string): Locator => page.getByTestId(id);

/** A computed style property of the first element the locator matches. */
export const css = (locator: Locator, property: string): Promise<string> =>
  locator.first().evaluate((el, prop) => getComputedStyle(el).getPropertyValue(prop), property);

/** The bounding box, failing the test when the element is not rendered. */
export async function box(locator: Locator) {
  const b = await locator.boundingBox();
  if (!b) throw new Error("element has no box");
  return b;
}
