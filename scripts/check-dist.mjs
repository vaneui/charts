// The last step of `npm run build`: fails the build when dist would break a consumer.
//
// - Every chart module starts with "use client" (the charts hold the hover and keyboard state), and
//   the shared modules that only compute or lay out (index, core, frame, cartesian) do not.
// - Every `exports` entry loads in plain Node, with `import` (ESM) and `require` (CJS).
// - Every `exports` target exists.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const require = createRequire(import.meta.url);
const errors = [];

const CLIENT = ["line", "area", "bar", "donut", "sparkline", "bar-list", "combo", "scatter", "funnel", "heatmap", "gauge", "status-tracker", "segmented-bar", "lineArea", "explore"];
const SERVER = ["index", "core", "frame", "cartesian"];
for (const [dir, ext] of [["esm", ".mjs"], ["cjs", ".cjs"]]) {
  for (const name of CLIENT) {
    const file = path.join(root, "dist", dir, name + ext);
    if (!fs.existsSync(file)) errors.push(`missing ${path.relative(root, file)}`);
    else if (!fs.readFileSync(file, "utf8").startsWith('"use client";')) errors.push(`${path.relative(root, file)} lacks the "use client" banner`);
  }
  for (const name of SERVER) {
    const file = path.join(root, "dist", dir, name + ext);
    if (fs.existsSync(file) && fs.readFileSync(file, "utf8").includes('"use client"')) errors.push(`${path.relative(root, file)} must not be a client module`);
  }
}

const targets = [];
const walk = (value) => {
  if (typeof value === "string") targets.push(value);
  else if (value && typeof value === "object") Object.values(value).forEach(walk);
};
walk(pkg.exports);
for (const target of targets) if (!fs.existsSync(path.join(root, target))) errors.push(`exports target ${target} does not exist`);

for (const [subpath, entry] of Object.entries(pkg.exports)) {
  if (subpath === "./css") continue;
  try {
    await import(pathToFileURL(path.join(root, entry.import.default)).href);
  } catch (error) {
    errors.push(`import of ${subpath} failed: ${error.message}`);
  }
  try {
    require(path.join(root, entry.require.default));
  } catch (error) {
    errors.push(`require of ${subpath} failed: ${error.message}`);
  }
}

if (errors.length) {
  console.error(`check-dist: ${errors.length} problem(s)\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log(`check-dist: ${Object.keys(pkg.exports).length} entries load, client banners in place`);
