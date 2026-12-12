import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The playground renders the charts from src, so a change shows without a build.
export default defineConfig({
  plugins: [react()],
  root: import.meta.dirname,
  resolve: {
    alias: { "@vaneui/charts": path.resolve(import.meta.dirname, "../src/index.ts") },
  },
});
