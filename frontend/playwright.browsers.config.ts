import { defineConfig, devices } from "@playwright/test";
import full from "./playwright.full.config";
import { OFFLINE } from "./tests/offline";

/** The public website in every browser family, at every width, on the separate copy with test data. */
export default defineConfig({
  ...full,
  outputDir: "test-results/browsers",
  testDir: "tests",
  fullyParallel: true,
  workers: 4,
  timeout: 90_000,
  reporter: [["list"], ["json", { outputFile: process.env.TEST_RESULTS ?? "test-results/browsers.json" }]],
  use: { baseURL: process.env.TEST_ORIGIN, proxy: OFFLINE, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "firefox", testMatch: "e2e/*.spec.ts", testIgnore: "**/seo.spec.ts", use: devices["Desktop Firefox"] },
    { name: "webkit", testMatch: "e2e/*.spec.ts", testIgnore: "**/seo.spec.ts", use: devices["Desktop Safari"] },
    { name: "iphone", testMatch: "e2e/*.spec.ts", testIgnore: "**/seo.spec.ts", use: devices["iPhone 15"] },
    { name: "android", testMatch: "e2e/*.spec.ts", testIgnore: "**/seo.spec.ts", use: { ...devices["Pixel 7"], channel: "chrome" } },
    { name: "seo", testMatch: "e2e/seo.spec.ts", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "chrome-phone", testMatch: "e2e/{site,viewer}.spec.ts", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 }, channel: "chrome" } },
    { name: "chrome-desktop", testMatch: "e2e/{site,viewer}.spec.ts", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 800 }, channel: "chrome" } },
    { name: "admin-phone", testMatch: "admin/*.spec.ts", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 }, channel: "chrome" } },
    { name: "admin-desktop", testMatch: "admin/*.spec.ts", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 800 }, channel: "chrome" } },
    { name: "widths", testMatch: "widths/*.spec.ts", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
  ],
});
