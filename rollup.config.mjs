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

// One entry per `exports` subpath. Every module keeps its own file (preserveModules), so a page
// that imports one chart loads only that chart and the shared parts it uses.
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

/*
 * A runtime import of React itself, in the ESM or the CJS output. Hooks and forwardRef come from
 * there, so a module that has one runs only on the client. `react/jsx-runtime` does not count: JSX
 * alone also renders in a React Server Component.
 */
const RUNTIME_REACT_IMPORT = /\bfrom\s*['"]react['"]|\bimport\s*['"]react['"]|\brequire\(\s*['"]react['"]\s*\)/;

/**
 * Adds "use client" to the modules that import React at runtime: the charts, which hold the hover
 * and keyboard state. A Server Component can import them and still sends the full chart markup,
 * because client components render on the server too. Rollup drops the directives written in the
 * sources (a module-level directive does not survive bundling), so this puts them back per module.
 */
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
