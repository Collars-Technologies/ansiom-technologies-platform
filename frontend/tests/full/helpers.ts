import { expect, type Page } from "@playwright/test";
import { API, compose } from "../admin/backend";

export const SITE = process.env.TEST_ORIGIN!;

let count = 0;
export const slugFor = (name: string) => `${name}-${Date.now().toString(36)}${count++}`;

/** The page as a visitor or Google gets it, without running any script. */
export const visit = async (path: string) => {
  const response = await fetch(SITE + path, { redirect: "manual" });
  return { status: response.status, html: await response.text(), to: response.headers.get("location") };
};

/** Waits until the public website shows (or no longer shows) a text. */
export const shows = (path: string, text: string, yes = true) =>
  expect.poll(async () => (await visit(path)).html.includes(text), { message: `${path} ${yes ? "shows" : "hides"} "${text}"`, timeout: 20_000 }).toBe(yes);
export const answers = (path: string, status: number) => expect.poll(async () => (await visit(path)).status, { message: path, timeout: 20_000 }).toBe(status);

export async function apiIsUp() {
  await expect.poll(() => fetch(API.replace("/api/v1", "/actuator/health")).then((r) => r.status, () => 0), { timeout: 90_000, intervals: [1000] }).toBe(200);
}
export async function restartApi() {
  compose("restart", "api");
  await apiIsUp();
}

export async function fillEnquiry(page: Page, values: { name: string; phone?: string; message?: string; email?: string; city?: string }) {
  await page.getByLabel("Your name").fill(values.name);
  await page.getByLabel(/Phone/).first().fill(values.phone ?? "98765 43210");
  if (values.city) await page.getByLabel(/^City/).fill(values.city);
  if (values.message || values.email) {
    await page.locator("form details summary").click();
    if (values.email) await page.locator("#enquiry-email").fill(values.email);
    if (values.message) await page.locator("#enquiry-message").fill(values.message);
  }
  await page.locator("#enquiry-consent").check();
}
