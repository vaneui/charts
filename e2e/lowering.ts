import { transform } from "lightningcss";

/**
 * The browsers Next.js compiles CSS for by default (`chrome 111, edge 111, firefox 111, safari 16.4`),
 * in lightningcss's form (major << 16 | minor << 8). None of them has light-dark(), so lightningcss
 * rewrites each pair to `var(--lightningcss-light, A) var(--lightningcss-dark, B)` and sets those two
 * variables only where a rule declares color-scheme. A pair inside `@supports (color: light-dark(...))`
 * (the seed pairs of charts.css) it leaves as written: those browsers skip that block, and a browser
 * that reads it has light-dark(). Tailwind's own lightningcss pass leaves
 * light-dark() as written; the app's bundler is what rewrites it (vaneui.com: Tailwind, then Next.js).
 *
 * lightningcss is a devDependency, pinned to the version Tailwind's build (`@tailwindcss/node`) pins.
 */
export const NEXT_TARGETS = { chrome: 111 << 16, edge: 111 << 16, firefox: 111 << 16, safari: (16 << 16) | (4 << 8) };

/** CSS as an app's bundler hands it to the browser when it compiles for those browsers. */
export function lower(css: string, filename = "input.css"): string {
  return transform({ filename, code: Buffer.from(css), targets: NEXT_TARGETS, errorRecovery: true }).code.toString();
}
