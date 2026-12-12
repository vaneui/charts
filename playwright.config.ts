import { defineConfig } from "@playwright/test";

/**
 * Two projects over the same fixtures:
 * - prebuilt: @vaneui/ui's prebuilt stylesheet (`@vaneui/ui/css`), the full suite
 * - tailwind: a consumer's own Tailwind build of @vaneui/ui, which proves the charts need no
 *   `@source` line; the rendering specs only
 */
export default defineConfig<{ harnessPage: string }>({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: "http://localhost:4174", channel: "chromium" },
  projects: [
    { name: "prebuilt", use: { harnessPage: "/index.html" } },
    { name: "tailwind", use: { harnessPage: "/tailwind.html" }, testMatch: /render\.spec\.ts$/ },
  ],
  webServer: {
    command: "npm run e2e:serve",
    url: "http://localhost:4174/index.html",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
