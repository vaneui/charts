/**
 * @jest-environment node
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

// The README promises that a short category name is shown whole or left out, never cut. The room
// is worked out on the server from the letters, so the promise holds for the fonts the estimate
// covers (src/tests/label-width.test.ts, e2e/whole-labels.spec.ts) and the README names them, and
// says what a reader sees in a font wider than those.
const readme = readFileSync(join(__dirname, "../../README.md"), "utf8");
const paragraphs = readme.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " "));

describe("the README on category labels", () => {
  const promises = paragraphs.filter((p) => /\blabels?\b/i.test(p) && /\bwhole\b/i.test(p) && /\bcut\b/i.test(p));

  it("makes the promise that a short name is shown whole or left out", () => {
    expect(promises.length).toBeGreaterThan(0);
  });

  it("names the fonts the promise holds for: Inter, DejaVu Sans and Liberation Sans (Arial's metrics)", () => {
    const named = promises.filter((p) => ["Inter", "DejaVu Sans", "Liberation Sans", "Arial"].every((font) => p.includes(font)));
    expect(named).toHaveLength(1);
  });

  it("says what happens in a wider font: a label may end in an ellipsis", () => {
    const sentences = promises.flatMap((p) => p.split(/(?<=[.!?])\s+/));
    expect(sentences.filter((s) => /\bwider\b/i.test(s) && /\bfonts?\b/i.test(s) && /\bellipsis\b/i.test(s))).not.toEqual([]);
  });
});
