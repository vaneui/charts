/**
 * @jest-environment node
 */
import fs from "node:fs";
import path from "node:path";

const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "package.json"), "utf8"));

describe("package.json", () => {
  it("has an entry per chart with import and require conditions and both type variants", () => {
    for (const subpath of [".", "./line", "./area", "./bar", "./donut", "./sparkline", "./bar-list"]) {
      const entry = pkg.exports[subpath];
      expect(entry.import.types).toMatch(/\.d\.mts$/);
      expect(entry.import.default).toMatch(/\.mjs$/);
      expect(entry.require.types).toMatch(/\.d\.cts$/);
      expect(entry.require.default).toMatch(/\.cjs$/);
    }
  });

  it("keeps the stylesheet entry's types targets and its top-level default", () => {
    // Tailwind resolves the import under `style` alone, so the default stays. TypeScript 6 needs the types.
    const css = pkg.exports["./css"];
    expect(css.default).toBe("./dist/charts.css");
    expect(css.import.types).toMatch(/stylesheet\.d\.mts$/);
    expect(css.require.types).toMatch(/stylesheet\.d\.cts$/);
  });

  it("has no runtime dependencies and keeps the CSS as a side effect", () => {
    expect(pkg.dependencies).toBeUndefined();
    expect(Object.keys(pkg.peerDependencies).sort()).toEqual(["@vaneui/ui", "react", "react-dom"]);
    expect(pkg.sideEffects).toEqual(["**/*.css"]);
  });

  it("has a Rollup entry and an exports entry for every chart module", () => {
    const rollup = fs.readFileSync(path.join(__dirname, "..", "..", "rollup.config.mjs"), "utf8");
    for (const subpath of Object.keys(pkg.exports).filter((s) => s !== "./css" && s !== ".")) {
      expect(rollup).toContain(`"src/${subpath.slice(2)}.tsx"`);
    }
  });
});
