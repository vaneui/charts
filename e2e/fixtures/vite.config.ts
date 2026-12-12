import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The e2e harness: two pages that render the same fixtures, one on the prebuilt @vaneui/ui
// stylesheet and one on a Tailwind consumer build, each with the charts stylesheet.
export default defineConfig({
  plugins: [react()],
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
      },
    },
  },
  preview: { port: 4174, strictPort: true },
});
