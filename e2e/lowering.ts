import { transform } from "lightningcss";

/** Next.js's default targets as major << 16. None has light-dark(). lightningcss is pinned to Tailwind's version. */
export const NEXT_TARGETS = { chrome: 111 << 16, edge: 111 << 16, firefox: 111 << 16, safari: (16 << 16) | (4 << 8) };

/** CSS as an app's bundler hands it to the browser when it compiles for those browsers. */
export function lower(css: string, filename = "input.css"): string {
  return transform({ filename, code: Buffer.from(css), targets: NEXT_TARGETS, errorRecovery: true }).code.toString();
}
