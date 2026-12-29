import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { lower } from "../lowering";

/** Compiles `lowered.css` as an app's bundler does for browsers without light-dark(), after its imports. */
function loweredCss(): Plugin {
  return {
    name: "e2e-lowered-css",
    transform(code, id) {
      if (!/[\\/]lowered\.css$/.test(id.split("?")[0])) return;
      const css = lower(code, id);
      if (!css.includes("--lightningcss-light")) throw new Error("lowered.css: lightningcss did not rewrite light-dark()");
      return { code: css, map: null };
    },
  };
}

// The same fixtures on the prebuilt stylesheet, on a Tailwind build, and on one compiled without light-dark().
export default defineConfig({
  plugins: [react(), loweredCss()],
  root: import.meta.dirname,
  resolve: {
    alias: { "@vaneui/charts": path.resolve(import.meta.dirname, "../../src/index.ts") },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    minify: false,
    rollupOptions: {
      input: {
        index: path.resolve(import.meta.dirname, "index.html"),
        tailwind: path.resolve(import.meta.dirname, "tailwind.html"),
        lowered: path.resolve(import.meta.dirname, "lowered.html"),
      },
    },
  },
  preview: { port: 4174, strictPort: true },
});
