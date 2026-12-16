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

/** The colours of a page area, one [r, g, b] per pixel, read from a screenshot of it. */
export async function pixels(page: Page, clip: { x: number; y: number; width: number; height: number }): Promise<number[][]> {
  return decodePng(page, await page.screenshot({ clip }));
}

/**
 * The colours of an element, from a screenshot of the element itself, with the image's width. Use it
 * for an element further down the page: after a scroll, WebKit reads a clipped page screenshot from
 * another area than the one the element's box names.
 */
export async function elementPixels(locator: Locator): Promise<{ width: number; data: number[][] }> {
  const png = await locator.screenshot();
  const width = png.readUInt32BE(16);
  return { width, data: await decodePng(locator.page(), png) };
}

async function decodePng(page: Page, png: Buffer): Promise<number[][]> {
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, img.width, img.height).data;
    const out: number[][] = [];
    for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]]);
    return out;
  }, png.toString("base64"));
}

/** A CSS colour as [r, g, b], resolved by the browser. */
export const rgbOf = (page: Page, color: string): Promise<number[]> =>
  page.evaluate((c) => {
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)];
  }, color);
