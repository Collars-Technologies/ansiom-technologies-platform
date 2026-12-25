import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";
import { OFFLINE, OFFLINE_NODE, OUR_WEBSITE } from "./tests/offline";

// New secrets for every run. Test workers inherit them from the first process.
process.env.TEST_SECRET ??= randomBytes(18).toString("hex");
process.env.TEST_JWT ??= randomBytes(48).toString("base64");

/** Tests of the admin panel. Needs Docker and a finished "npm run build". */
export default defineConfig({
  outputDir: "test-results/admin",
  testDir: "tests/admin",
  globalSetup: "./tests/admin/setup.ts",
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3010",
    channel: "chrome",
    proxy: OFFLINE,
    trace: "retain-on-failure",
    // The website calls port 8080. In these browsers that is the throwaway server.
    launchOptions: { args: [`--host-resolver-rules=MAP localhost:8080 127.0.0.1:8081, ${OUR_WEBSITE}`] },
  },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 } } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 800 } } },
  ],
  webServer: { command: "npm run start", env: { NODE_OPTIONS: OFFLINE_NODE }, url: "http://127.0.0.1:3010", reuseExistingServer: true },
});
