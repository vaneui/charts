import { defineConfig, devices } from "@playwright/test";

/**
 * Projects over the same fixtures:
 * - prebuilt: @vaneui/ui's prebuilt stylesheet (`@vaneui/ui/css`), every spec, screenshots included
 * - tailwind: a consumer's own Tailwind build of @vaneui/ui, which proves the charts need no
 *   `@source` line; the rendering specs only (render, charts, light-dark)
 * - lowered: that Tailwind build and the published charts stylesheet compiled the way an app's
 *   bundler compiles them for browsers without light-dark() (Next.js's default targets,
 *   e2e/lowering.ts); the colour checks of every place a page can put a chart (light-dark)
 * - webkit, firefox: with E2E_ALL_BROWSERS set (CI), every spec but the screenshots, which are
 *   taken in Chromium only, and the compiled page's colour checks (lowered-webkit, lowered-firefox)
 */
const allBrowsers = !!process.env.E2E_ALL_BROWSERS;

export default defineConfig<{ harnessPage: string }>({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: "http://localhost:4174" },
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.005, threshold: 0.2, animations: "disabled", caret: "hide" },
  },
  projects: [
    { name: "prebuilt", use: { ...devices["Desktop Chrome"], channel: "chromium", harnessPage: "/index.html" } },
    { name: "tailwind", use: { ...devices["Desktop Chrome"], channel: "chromium", harnessPage: "/tailwind.html" }, testMatch: /(render|charts|light-dark)\.spec\.ts$/ },
    { name: "lowered", use: { ...devices["Desktop Chrome"], channel: "chromium", harnessPage: "/lowered.html" }, testMatch: /light-dark\.spec\.ts$/ },
    ...(allBrowsers
      ? [
          { name: "webkit", use: { ...devices["Desktop Safari"], harnessPage: "/index.html" }, testIgnore: /visual\.spec\.ts$/ },
          { name: "firefox", use: { ...devices["Desktop Firefox"], harnessPage: "/index.html" }, testIgnore: /visual\.spec\.ts$/ },
          { name: "lowered-webkit", use: { ...devices["Desktop Safari"], harnessPage: "/lowered.html" }, testMatch: /light-dark\.spec\.ts$/ },
          { name: "lowered-firefox", use: { ...devices["Desktop Firefox"], harnessPage: "/lowered.html" }, testMatch: /light-dark\.spec\.ts$/ },
        ]
      : []),
  ],
  webServer: {
    command: "npm run e2e:serve",
    url: "http://localhost:4174/index.html",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
