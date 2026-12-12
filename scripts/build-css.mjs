// Writes dist/charts.css: src/charts.css, minified. esbuild keeps light-dark(), color-mix() and
// the container queries as written (no target lowering), so the file works in the same browsers
// as the @vaneui/ui stylesheets.
import fs from "node:fs";
import path from "node:path";
import { transform } from "esbuild";

const root = path.resolve(import.meta.dirname, "..");
const source = fs.readFileSync(path.join(root, "src", "charts.css"), "utf8");
const { code } = await transform(source, { loader: "css", minify: true });
fs.mkdirSync(path.join(root, "dist"), { recursive: true });
fs.writeFileSync(path.join(root, "dist", "charts.css"), code);
console.log(`build-css: dist/charts.css, ${code.length} bytes`);
