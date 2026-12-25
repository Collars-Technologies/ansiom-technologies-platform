import { defineConfig, devices } from "@playwright/test";
import { OFFLINE, OFFLINE_NODE, OUR_WEBSITE } from "./tests/offline";

/** Needs the API on port 8080 and a finished "npm run build". Uses the Chrome on this computer. */
export default defineConfig({
  outputDir: "test-results/e2e",
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 4,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3010",
    channel: "chrome",
    proxy: OFFLINE,
    trace: "retain-on-failure",
    launchOptions: { args: [`--host-resolver-rules=${OUR_WEBSITE}`] },
  },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 } } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 800 } } },
  ],
  webServer: { command: "npm run start", env: { NODE_OPTIONS: OFFLINE_NODE }, url: "http://127.0.0.1:3010", reuseExistingServer: true },
});
