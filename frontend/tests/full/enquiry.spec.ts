import { expect, test } from "@playwright/test";
import en from "../../messages/en.json" with { type: "json" };
import { API, compose, open, signedIn, sql } from "../admin/backend";
import { fillEnquiry, restartApi } from "./helpers";

const MACHINE = "/machines/stone-cnc/double-head-stone-engraving-cnc";
const stored = (name: string) => Number(sql(`select count(*) from enquiries where name = '${name}'`));

test("an enquiry from a machine page reaches the database, the panel and both inboxes, and survives a restart", async ({ page }) => {
  const message = `Need a quote.\n${"Long text with ₹, “quotes”, हिंदी & <b>tags</b>. ".repeat(80)}`.slice(0, 4990).trim();
  await page.goto(`${MACHINE}?utm_source=google&utm_campaign=marble`);
  await fillEnquiry(page, { name: "Suresh O'Neil <b>", phone: "+44 20 7946 0958", email: "suresh@example.com", city: "Kishangarh", message });
  await page.getByRole("button", { name: en.form.submit }).click();
  await expect(page.getByRole("heading", { name: en.form.doneTitle })).toBeVisible();
  const reference = /AT-\d{4}-\d{5}/.exec(await page.locator("main").innerText())![0];
  const row = sql(`select phone_e164 || '|' || city || '|' || utm_source || '|' || utm_campaign || '|' || source_page || '|' || status || '|' || length(message) from enquiries where reference = '${reference}'`);
  expect(row).toBe(`+442079460958|Kishangarh|google|marble|${MACHINE}|NEW|${message.length}`);

  // Both emails arrive in the mail catcher.
  const mails = async () => {
    const answer = await fetch(`http://localhost:${process.env.TEST_MAIL_PORT}/api/v1/search?query=${encodeURIComponent(`subject:"${reference}"`)}`);
    return ((await answer.json()) as { messages: { To: { Address: string }[] }[] }).messages.map((m) => m.To[0]!.Address).sort();
  };
  await expect.poll(mails, { timeout: 40_000 }).toEqual(["contact@ansiomtech.com", "suresh@example.com"]);

  await restartApi();
  await open(page, `/admin/enquiries?q=${reference}`, "SALES");
  await page.getByRole("link", { name: "Suresh O'Neil <b>", exact: true }).click();
  await expect(page.getByText("Kishangarh")).toBeVisible();
  await expect(page.getByText("<b>tags</b>").first()).toBeVisible();
  await page.getByLabel("Status").selectOption("QUOTED");
  await expect.poll(() => sql(`select status from enquiries where reference = '${reference}'`)).toBe("QUOTED");
});

test("spaces, wrong phones and wrong emails are refused before anything is stored", async ({ page }) => {
  const before = Number(sql("select count(*) from enquiries"));
  await page.goto("/quote");
  await fillEnquiry(page, { name: "   ", phone: "12345", email: "not-an-email", message: "x" });
  await page.getByRole("button", { name: en.form.submit }).click();
  for (const text of [en.form.nameMissing, en.form.phoneWrong, en.form.emailWrong]) await expect(page.getByText(text)).toBeVisible();
  // The API refuses the same things when somebody goes around the page.
  for (const wrong of [{ name: "   " }, { phone: "12" }, { phone: "" }, { email: "x@" }, { consent: false }, { message: "m".repeat(5001) }, { name: "n".repeat(121) }]) {
    const answer = await page.request.post(`${API}/enquiries`, { data: { name: "A", phone: "+919876543210", consent: true, ...wrong } });
    expect(answer.status(), JSON.stringify(wrong).slice(0, 60)).toBe(400);
    expect((await answer.json()).code).toBe("VALIDATION_FAILED");
  }
  expect(Number(sql("select count(*) from enquiries"))).toBe(before);
});

test("a double click, a slow network and a lost answer never store the enquiry twice", async ({ page }) => {
  await page.goto("/quote");
  await fillEnquiry(page, { name: "Double Click" });
  await page.route("**/api/v1/enquiries", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  });
  await page.getByRole("button", { name: en.form.submit }).dblclick();
  await expect(page.getByRole("button", { name: en.form.sending })).toBeVisible();
  await expect(page.getByRole("heading", { name: en.form.doneTitle })).toBeVisible();
  expect(stored("Double Click")).toBe(1);

  // The server stores it, but the answer gets lost. The visitor sends again.
  await page.unrouteAll();
  await page.goto("/quote");
  await fillEnquiry(page, { name: "Lost Answer" });
  let lost = false;
  await page.route("**/api/v1/enquiries", async (route) => {
    if (route.request().method() === "POST" && !lost) {
      lost = true;
      await route.fetch();
      return route.abort();
    }
    return route.continue();
  });
  await page.getByRole("button", { name: en.form.submit }).click();
  await expect(page.getByRole("alert").filter({ hasText: en.form.failed })).toBeVisible();
  await page.getByRole("button", { name: en.form.submit }).click();
  await expect(page.getByRole("heading", { name: en.form.doneTitle })).toBeVisible();
  expect(stored("Lost Answer")).toBe(1);
});

test("a tap before the page has started sends nothing and puts nothing into the address bar", async ({ page }) => {
  // A slow phone: the page is visible, its code has not arrived.
  for (const [path, field] of [["/quote", "name"], ["/admin/login", "email"]] as const) {
    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    await page.goto(path);
    await page.locator(`form [name="${field}"]`).fill("early@example.com");
    await expect(page.locator(`form:has([name="${field}"]) button[type="submit"]`)).toBeDisabled();
    await page.locator(`form [name="${field}"]`).press("Enter");
    await page.waitForTimeout(500);
    expect(page.url()).toMatch(new RegExp(`${path}$`));
    await page.unrouteAll();
  }
});

test("while the server is away the form keeps the text, and sends it once the server is back", async ({ page }) => {
  await page.goto("/quote");
  await fillEnquiry(page, { name: "Patient Buyer", city: "Udaipur" });
  compose("stop", "-t", "2", "api");
  try {
    await page.getByRole("button", { name: en.form.submit }).click();
    await expect(page.getByRole("alert").filter({ hasText: en.form.failed })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("heading", { name: en.form.doneTitle })).toHaveCount(0);
    await expect(page.getByLabel(/^City/)).toHaveValue("Udaipur");
    await expect(page.getByRole("button", { name: en.form.sendWhatsapp })).toBeVisible();
  } finally {
    await restartApi();
  }
  await page.getByRole("button", { name: en.form.submit }).click();
  await expect(page.getByRole("heading", { name: en.form.doneTitle })).toBeVisible();
  expect(stored("Patient Buyer")).toBe(1);
});

test("a server that needs 45 seconds to wake up still gets the enquiry", async ({ page }) => {
  await page.goto("/quote");
  const wake = page.waitForRequest(/\/api\/v1\/settings$/);
  await fillEnquiry(page, { name: "Cold Start" });
  await wake; // already while typing
  await page.route("**/api/v1/enquiries", async (route) => {
    if (route.request().method() === "POST") await new Promise((resolve) => setTimeout(resolve, 45_000));
    await route.continue();
  });
  await page.getByRole("button", { name: en.form.submit }).click();
  await expect(page.getByText(en.form.slow)).toBeVisible();
  await expect(page.getByRole("heading", { name: en.form.doneTitle })).toBeVisible({ timeout: 60_000 });
  expect(stored("Cold Start")).toBe(1);
});

test("the dashboard counts what is stored", async () => {
  const admin = await signedIn("SUPER_ADMIN");
  type Board = { totals: { month: number }; byStatus: { count: number }[]; daily: { count: number }[] };
  const { totals, byStatus, daily } = await admin<Board>("/admin/dashboard/enquiries");
  const real = Number(sql("select count(*) from enquiries where deleted_at is null and not is_spam"));
  const sum = (list: { count: number }[]) => list.reduce((all, one) => all + one.count, 0);
  expect([totals.month, sum(byStatus), sum(daily)]).toEqual([real, real, real]);
});
