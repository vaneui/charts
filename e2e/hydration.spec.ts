import { chart, expect, test } from "./base";

// The page renders the fixtures to a string first and hydrates over it, as a server-rendered app
// does. React reports any markup that differs between the two as an error.
test("server markup hydrates without a mismatch", async ({ page, open }) => {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await open("?hydrate");
  await expect(page.locator("html[data-server-markup]")).toHaveCount(1);
  // After hydration the charts respond.
  const c = chart(page, "line");
  const plot = c.locator(".vane-chart-plot");
  const b = (await plot.boundingBox())!;
  await page.mouse.move(b.x + 2, b.y + b.height / 2);
  await expect(c.locator(".vane-chart-tooltip")).toContainText("Jan");
  expect(errors).toEqual([]);
});

test("server markup hydrates in dark mode too", async ({ page, open }) => {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await open("?hydrate&theme=dark");
  await expect(chart(page, "donut").locator(".vane-chart-segment")).toHaveCount(3);
  expect(errors).toEqual([]);
});
