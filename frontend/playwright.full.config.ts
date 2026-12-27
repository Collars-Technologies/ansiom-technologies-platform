import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";
import { OFFLINE } from "./tests/offline";

// A complete second copy of everything: database, API, mail catcher, files and website. Two checkouts
// of the project can run at the same time when one of them sets TEST_SLOT=1.
const slot = Number(process.env.TEST_SLOT ?? 0) * 20;
const web = 3170 + slot;
const api = 8172 + slot;
Object.assign(process.env, {
  COMPOSE_PROJECT_NAME: `ansiom-full${slot || ""}`,
  TEST_API_PORT: String(api),
  TEST_MAIL_PORT: String(8127 + slot),
  TEST_ORIGIN: `http://localhost:${web}`,
  TEST_REVALIDATE_URL: `http://host.docker.internal:${web}/api/revalidate`,
  TEST_MEDIA_URL: `http://localhost:${api}/media`,
});
process.env.TEST_SECRET ??= randomBytes(18).toString("hex");
process.env.TEST_JWT ??= randomBytes(48).toString("base64");

/** Follows data through the whole system, and switches parts of it off. One test at a time. */
export default defineConfig({
  outputDir: "test-results/full",
  testDir: "tests/full",
  globalSetup: "./tests/full/setup.ts",
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: process.env.TEST_ORIGIN,
    channel: "chrome",
    proxy: OFFLINE,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: { args: ["--host-resolver-rules=MAP host.docker.internal 127.0.0.1"] },
  },
});
