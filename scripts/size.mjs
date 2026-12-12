// Prints what each entry costs a page: the entry and everything it imports from this package,
// minified and gzipped, with react and @vaneui/ui left out (an app already has them). Run after
// `npm run build`.
import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";

const root = path.resolve(import.meta.dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const kb = (bytes) => `${(bytes / 1024).toFixed(1)}KB`;

for (const [subpath, entry] of Object.entries(pkg.exports)) {
  const file = path.join(root, subpath === "./css" ? entry.default : entry.import.default);
  let code;
  if (subpath === "./css") code = fs.readFileSync(file);
  else {
    const result = await build({
      entryPoints: [file],
      bundle: true,
      minify: true,
      write: false,
      format: "esm",
      external: ["react", "react/*", "react-dom", "@vaneui/ui", "@vaneui/ui/*"],
      logLevel: "silent",
    });
    code = result.outputFiles[0].contents;
  }
  console.log(`${subpath.padEnd(12)} ${kb(code.length).padStart(8)} min  ${kb(gzipSync(code).length).padStart(7)} gzip`);
}
