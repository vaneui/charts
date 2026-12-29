import resolve from "@rollup/plugin-node-resolve";
import commonjs from "@rollup/plugin-commonjs";
import esbuild from "rollup-plugin-esbuild";
import MagicString from "magic-string";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pkg = require("./package.json");

// Peers stay external, subpaths included (`react/jsx-runtime`, `@vaneui/ui/...`).
const deps = [...Object.keys(pkg.dependencies || {}), ...Object.keys(pkg.peerDependencies || {})];
const external = new RegExp(`^(${deps.map((d) => d.replace("/", "\\/")).join("|")})(/|$)`);

// Every module keeps its own file, so a page loads only the chart it imports.
const input = {
  index: "src/index.ts",
  line: "src/line.tsx",
  area: "src/area.tsx",
  bar: "src/bar.tsx",
  donut: "src/donut.tsx",
  sparkline: "src/sparkline.tsx",
  "bar-list": "src/bar-list.tsx",
  combo: "src/combo.tsx",
  scatter: "src/scatter.tsx",
  funnel: "src/funnel.tsx",
  heatmap: "src/heatmap.tsx",
  gauge: "src/gauge.tsx",
  "status-tracker": "src/status-tracker.tsx",
  "segmented-bar": "src/segmented-bar.tsx",
};

/* `react/jsx-runtime` does not count: JSX alone also renders in a Server Component. */
const RUNTIME_REACT_IMPORT = /\bfrom\s*['"]react['"]|\bimport\s*['"]react['"]|\brequire\(\s*['"]react['"]\s*\)/;

/** Rollup drops the directives written in the sources, so this puts them back per module. */
function useClientPlugin() {
  return {
    name: "use-client",
    renderChunk(code) {
      if (!RUNTIME_REACT_IMPORT.test(code)) return null;
      const s = new MagicString(code);
      s.prepend('"use client";\n');
      return { code: s.toString(), map: s.generateMap({ hires: true }) };
    },
  };
}

export default {
  input,
  external,
  output: [
    {
      format: "esm",
      dir: "dist/esm",
      entryFileNames: "[name].mjs",
      preserveModules: true,
      preserveModulesRoot: "src",
      sourcemap: true,
    },
    {
      format: "cjs",
      dir: "dist/cjs",
      entryFileNames: "[name].cjs",
      exports: "named",
      preserveModules: true,
      preserveModulesRoot: "src",
      sourcemap: true,
    },
  ],
  plugins: [
    resolve(),
    commonjs(),
    esbuild({ target: "es2020", jsx: "automatic", sourceMap: true, tsconfig: "./tsconfig.json" }),
    useClientPlugin(),
  ],
  onwarn(warning, warn) {
    if (warning.code === "MODULE_LEVEL_DIRECTIVE") return;
    warn(warning);
  },
};
