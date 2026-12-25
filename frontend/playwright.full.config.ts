import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";
import { OFFLINE } from "./tests/offline";

// A complete second copy of everything: database, API, mail catcher, files and website.
Object.assign(process.env, {
  COMPOSE_PROJECT_NAME: "ansiom-full",
  TEST_API_PORT: "8172",
  TEST_MAIL_PORT: "8127",
  TEST_ORIGIN: "http://localhost:3170",
  TEST_REVALIDATE_URL: "http://host.docker.internal:3170/api/revalidate",
  TEST_MEDIA_URL: "http://localhost:8172/media",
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
    baseURL: "http://localhost:3170",
    channel: "chrome",
    proxy: OFFLINE,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: { args: ["--host-resolver-rules=MAP host.docker.internal 127.0.0.1"] },
  },
});
