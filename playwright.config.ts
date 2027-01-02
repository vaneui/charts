import { defineConfig, devices } from "@playwright/test";

/** `tailwind` proves the charts need no @source line; `lowered` is compiled for browsers without light-dark(). */
const allBrowsers = !!process.env.E2E_ALL_BROWSERS;

export default defineConfig<{ harnessPage: string }>({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // The tests that open every fixture page take over 30s in WebKit on a slow runner.
  timeout: process.env.CI ? 60_000 : 30_000,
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
